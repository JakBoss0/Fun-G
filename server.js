const express = require('express');
const http = require('http');
const crypto = require('crypto');
const { Server } = require('socket.io');
const CARDS = require('./cards');

const app = express();
app.use(express.static(__dirname + '/public'));
const server = http.createServer(app);
const io = new Server(server);

const WIN = 10, START = 3, MAX_TRAPS = 3, MAX_PLAYERS = 8;
const WINDOW_MS = Number(process.env.WINDOW_MS || 7000);
const byId = Object.fromEntries(CARDS.map(c => [c.id, c]));
const rooms = new Map();
let uid = 0;

const rand = n => crypto.randomInt(n);
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const newDeck = () => shuffle(CARDS.flatMap(c => Array.from({ length: c.n }, () => ({ uid: ++uid, id: c.id }))));
const log = (r, m) => { r.log.push(m); if (r.log.length > 40) r.log.shift(); };

function draw(r, p, n) {
  for (let i = 0; i < n; i++) {
    if (!r.deck.length) r.deck = shuffle(r.discard.splice(0));
    if (!r.deck.length) return;
    p.hand.push(r.deck.pop());
  }
}
const takeRandom = hand => hand.splice(rand(hand.length), 1)[0];
function discardRandom(r, p, n) { while (n-- > 0 && p.hand.length) r.discard.push(takeRandom(p.hand)); }
function steal(from, to, n) { while (n-- > 0 && from.hand.length) to.hand.push(takeRandom(from.hand)); }

function springTrap(r, actor, event) {
  const n = r.players.length, a = r.players.indexOf(actor);
  for (let k = 1; k < n; k++) {
    const owner = r.players[(a + k) % n];
    const i = owner.traps.findIndex(c => byId[c.id].on === event);
    if (i < 0) continue;
    const [c] = owner.traps.splice(i, 1);
    r.discard.push(c);
    log(r, `💥 ${actor.name} ติดกับดัก "${byId[c.id].name}" ของ ${owner.name}`);
    if (c.id === 't_draw') steal(actor, owner, 2);
    if (c.id === 't_act') discardRandom(r, actor, 2);
    if (c.id === 't_trap') draw(r, owner, 3);
    return;
  }
}

function resolve(r, actor, card, target) {
  const others = r.players.filter(p => p !== actor);
  switch (card.id) {
    case 'draw2': draw(r, actor, 2); break;
    case 'draw3': draw(r, actor, 3); break;
    case 'party': draw(r, actor, 2); others.forEach(p => draw(r, p, 1)); break;
    case 'steal': steal(target, actor, 1); break;
    case 'dump':  discardRandom(r, target, 2); break;
    case 'swap':  [actor.hand, target.hand] = [target.hand, actor.hand]; break;
    case 'duel': {
      let a, b; do { a = rand(6) + 1; b = rand(6) + 1; } while (a === b);
      const w = a > b ? actor : target;
      log(r, `🎲 ${actor.name} ได้ ${a} / ${target.name} ได้ ${b} → ${w.name} จั่ว 3`);
      draw(r, w, 3); break;
    }
    case 'rain': others.forEach(p => discardRandom(r, p, 1)); break;
    case 'left': { const h = r.players.map(p => p.hand); r.players.forEach((p, i) => p.hand = h[(i - 1 + h.length) % h.length]); break; }
    case 'recycle': {
      // ไม่นับการ์ดใบนี้เอง
      const got = r.discard.splice(Math.max(0, r.discard.length - 2));
      actor.hand.push(...got); break;
    }
  }
}

function nextTurn(r) {
  r.turn = (r.turn + 1) % r.players.length;
  const p = r.players[r.turn];
  if (p.hand.length === WIN) { r.winner = p.name; r.state = 'over'; log(r, `🏆 ${p.name} ชนะ!`); }
}

function openWindow(r) {
  clearTimeout(r.timer);
  r.pending.passed = new Set();
  r.pending.ends = Date.now() + WINDOW_MS;
  r.timer = setTimeout(() => { finish(r); send(r); }, WINDOW_MS);
}
function finish(r) {
  const q = r.pending; if (!q) return;
  clearTimeout(r.timer); r.pending = null;
  const { actor, card, target, counters } = q;
  const cancelled = counters.length % 2 === 1;
  if (!cancelled) {
    resolve(r, actor, card, target);
    r.discard.push(card);
  } else {
    const last = counters[counters.length - 1];
    if (last.card.id === 'mine') { last.by.hand.push(card); log(r, `${last.by.name} ได้การ์ด "${byId[card.id].name}" ไป`); }
    else r.discard.push(card);
    log(r, `🚫 "${byId[card.id].name}" ถูกยกเลิก`);
  }
  r.discard.push(...counters.map(c => c.card));
  springTrap(r, actor, 'action');
  nextTurn(r);
}

// ส่งให้แต่ละคนเห็นเฉพาะไพ่ของตัวเอง
function send(r) {
  const view = c => ({ uid: c.uid, ...byId[c.id] });
  for (const me of r.players) {
    if (!me.sid) continue;
    const q = r.pending;
    io.to(me.sid).emit('state', {
      code: r.code, state: r.state, winner: r.winner, log: r.log.slice(-8),
      deck: r.deck.length, win: WIN,
      host: r.players[0] === me,
      you: r.players.indexOf(me), turn: r.turn,
      players: r.players.map(p => ({ name: p.name, cards: p.hand.length, traps: p.traps.length, online: !!p.sid })),
      hand: me.hand.map(view), traps: me.traps.map(view),
      pending: q && {
        actor: q.actor.name, card: byId[q.card.id], target: q.target?.name,
        counters: q.counters.map(c => ({ by: c.by.name, name: byId[c.card.id].name })),
        msLeft: Math.max(0, q.ends - Date.now()),
        yourMove: lastMover(q) !== me && !q.passed.has(me),
      },
    });
  }
}
const lastMover = q => q.counters.length ? q.counters[q.counters.length - 1].by : q.actor;

function startGame(r) {
  clearTimeout(r.timer);
  Object.assign(r, { state: 'play', deck: newDeck(), discard: [], log: [], winner: null, pending: null, turn: rand(r.players.length) });
  r.players.forEach(p => { p.hand = []; p.traps = []; draw(r, p, START); });
  log(r, `เริ่มเกม! ${r.players[r.turn].name} เริ่มก่อน`);
}

io.on('connection', socket => {
  let room = null, me = null;

  socket.on('join', ({ name, code, token } = {}, reply = () => {}) => {
    if (me) return reply({ error: 'คุณอยู่ในห้องแล้ว' });
    name = String(name || '').trim().slice(0, 16);
    code = String(code || '').trim().toUpperCase();
    let r = code ? rooms.get(code) : null;
    if (code && !r) return reply({ error: 'ไม่พบห้องนี้' });
    let p = r && token ? r.players.find(x => x.token === token) : null;
    if (!p) {
      if (!name) return reply({ error: 'ใส่ชื่อก่อน' });
      if (r && r.state !== 'lobby') return reply({ error: 'เกมเริ่มไปแล้ว' });
      if (r && r.players.length >= MAX_PLAYERS) return reply({ error: 'ห้องเต็ม' });
      if (r && r.players.some(x => x.name === name)) return reply({ error: 'ชื่อซ้ำ' });
      if (!r) {
        do code = Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[rand(24)]).join(''); while (rooms.has(code));
        r = { code, players: [], state: 'lobby', log: [], deck: [], discard: [], turn: 0, pending: null };
        rooms.set(code, r);
      }
      p = { name, token: crypto.randomUUID(), hand: [], traps: [] };
      r.players.push(p);
    }
    room = r; me = p; p.sid = socket.id;
    reply({ code: r.code, token: p.token });
    send(r);
  });

  socket.on('start', () => {
    if (!room || room.players[0] !== me || room.state === 'play') return;
    if (room.players.length < 2) return;
    startGame(room); send(room);
  });

  const myTurn = () => room && room.state === 'play' && !room.pending && room.players[room.turn] === me;

  socket.on('draw', () => {
    if (!myTurn()) return;
    draw(room, me, 1); log(room, `${me.name} จั่วการ์ด`);
    springTrap(room, me, 'draw'); nextTurn(room); send(room);
  });

  socket.on('play', ({ uid, target } = {}) => {
    if (!myTurn()) return;
    const i = me.hand.findIndex(c => c.uid === uid); if (i < 0) return;
    const def = byId[me.hand[i].id];
    if (def.type === 'trap') {
      if (me.traps.length >= MAX_TRAPS) return;
      me.traps.push(...me.hand.splice(i, 1));
      log(room, `${me.name} วางกับดักคว่ำไว้`);
      springTrap(room, me, 'trap'); nextTurn(room);
    } else if (def.type === 'action') {
      const t = def.target ? room.players[target] : null;
      if (def.target && (!t || t === me)) return;
      const [card] = me.hand.splice(i, 1);
      log(room, `${me.name} เล่น "${def.name}"${t ? ' ใส่ ' + t.name : ''}`);
      room.pending = { actor: me, card, target: t, counters: [] };
      openWindow(room);
    } else return;
    send(room);
  });

  socket.on('counter', ({ uid } = {}) => {
    const q = room?.pending; if (!q || lastMover(q) === me) return;
    const i = me.hand.findIndex(c => c.uid === uid); if (i < 0) return;
    const id = me.hand[i].id;
    if (byId[id].type !== 'counter' || (id === 'mine' && q.counters.length)) return;
    const [card] = me.hand.splice(i, 1);
    q.counters.push({ by: me, card });
    log(room, `✋ ${me.name} สวนด้วย "${byId[id].name}"`);
    openWindow(room); send(room);
  });

  socket.on('pass', () => {
    const q = room?.pending; if (!q) return;
    q.passed.add(me);
    if (room.players.every(p => p === lastMover(q) || q.passed.has(p) || !p.sid)) finish(room);
    send(room);
  });

  socket.on('skip', () => { // หัวห้องข้ามตาคนที่หลุด
    if (!room || room.state !== 'play' || room.pending) return;
    if (room.players[0] !== me && room.players[0].sid) return;
    if (room.players[room.turn].sid) return;
    nextTurn(room); send(room);
  });

  socket.on('disconnect', () => {
    if (!me || me.sid !== socket.id) return;
    me.sid = null; send(room);
    const r = room;
    setTimeout(() => { if (r.players.every(p => !p.sid)) { clearTimeout(r.timer); rooms.delete(r.code); } }, 10 * 60 * 1000).unref();
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('เปิดเกมที่ http://localhost:' + PORT));
