const express = require('express');
const http = require('http');
const crypto = require('crypto');
const { Server } = require('socket.io');
const G = require('./engine');

const app = express();
app.use(express.static(__dirname + '/public'));
const server = http.createServer(app);
const io = new Server(server);
const VERB_ICON = { draw:'🃏', drop:'🗑️', dropType:'🚫', take:'🫳', takeType:'🫳', give:'🎁', breakTrap:'💣', grabTrap:'🪤', popTrap:'📦', swap:'🔄', redraw:'♻️', trim:'✂️', fill:'🍱', peek:'👀', rotate:'🔁', dig:'⛏️', digGive:'⛏️', digTop:'⛏️', digSet:'⛏️', salvage:'🗑️', reshuffle:'🔀', extraTurn:'⏩', again:'⏩', skip:'⏭️', reverse:'↩️', goal:'🎯', goalReset:'🎯', duel:'🎲', duelTake:'🎲', duelDrop:'🎲', zeroBet:'📣', wipe:'💥', seize:'🦹', restart:'🔄' };
const STOP_ICON = { cancel:'🛡️', keep:'🧲', return:'↩️', reflect:'🪞', redirect:'↪️' };
const iconOf = c => c.on === 'mouth' ? '🚨' : c.type === 'counter' ? STOP_ICON[c.stop] : c.type === 'trap' ? (VERB_ICON[c.fx[0]?.[0]] || '🪤') : (VERB_ICON[c.fx[0]?.[0]] || '✨');
app.get('/cards.json', (req, res) => res.json(Object.fromEntries(G.CARDS.map((c, i) => [c.id, { no: i + 1, name: c.name, type: c.type, text: c.text, target: !!c.target, gold: !!c.gold, mouth: c.on === 'mouth', icon: iconOf(c) }]))));
// รายชื่อรูปการ์ดใน public/art  (ชื่อไฟล์ = ชื่อการ์ด)
const fs = require('fs');
app.get('/art.json', (req, res) => {
  let files = [];
  try { files = fs.readdirSync(__dirname + '/public/art').filter(f => /\.(jpe?g|png|webp)$/i.test(f)); } catch {}
  res.set('Cache-Control', 'no-store').json(Object.fromEntries(files.map(f => [f.replace(/\.[^.]+$/, ''), f])));
});

const MAX_PLAYERS = 8;
const WINDOW_MS = Number(process.env.WINDOW_MS || 12000);
const CHOICE_MS = 30000;
const OFFER_MS = Number(process.env.OFFER_MS || 8000);
const ANSWER_MS = 20000, VOTE_MS = 15000;
const rooms = new Map();

function openWindow(r) {
  clearTimeout(r.timer);
  r.pending.passed = new Set();
  r.pending.ends = Date.now() + WINDOW_MS;
  r.timer = setTimeout(() => { G.finish(r); send(r); }, WINDOW_MS);
}
// ตั้งเวลาให้คนที่เกมกำลังรอ: ใช้กับดักไหม (หมดเวลา = เก็บไว้) หรือคุ้ยกองทิ้ง (หมดเวลา = สุ่มให้)
function watchChoice(r) {
  const waiting = r.state === 'play' && r.waiting;
  const o = waiting ? r.offers[0] : null, item = o || (waiting ? r.choices[0] : null);
  const key = o ? o.owner : item;
  if (item === r.timed && key === r.timedKey) return;
  clearTimeout(r.choiceTimer); r.timed = item; r.timedKey = key;
  if (!item) return;
  const ms = o ? OFFER_MS : CHOICE_MS;
  item.ends = Date.now() + ms;
  r.choiceTimer = setTimeout(() => { if (o) G.answerTrap(r, o.owner, null); else G.applyChoice(r, []); G.done(r); send(r); }, ms);
}
// เวลาของการจับปากพาจน: ไม่ตอบ = ยอมรับ, หมดเวลาโหวต = นับเท่าที่มี
function watchAccuse(r) {
  const q = r.state === 'play' ? r.accuse : null, key = q ? q.id + q.stage : null;
  if (key === r.accuseKey) return;
  clearTimeout(r.accuseTimer); r.accuseKey = key;
  if (!q) return;
  const ms = q.stage === 'answer' ? ANSWER_MS : VOTE_MS;
  q.ends = Date.now() + ms;
  r.accuseTimer = setTimeout(() => { if (q.stage === 'answer') G.settleCatch(r, true); else G.tally(r); send(r); }, ms);
}

// เทียบตำแหน่งไพ่ก่อนและหลัง เพื่อให้หน้าเว็บทำอนิเมชั่น จั่ว/ทิ้ง/ขโมย
// เปิดเผยหน้าไพ่เฉพาะใบที่ลงกองทิ้ง (ทุกคนเห็นได้อยู่แล้ว)
function movements(r) {
  if (r.state === 'lobby') { r.prevLoc = null; return []; }
  const now = new Map(), put = (cards, at) => cards.forEach(c => now.set(c.uid, { at, id: c.id }));
  put(r.deck, 'deck'); put(r.discard, 'pile');
  r.players.forEach(p => { put(p.hand, 'h:' + p.name); put(p.traps, 't:' + p.name); });
  if (r.pending) put([r.pending.card, ...r.pending.counters.map(c => c.card)], 'play');
  const out = new Map();
  for (const [uid, { at, id }] of now) {
    const from = r.prevLoc?.get(uid)?.at || 'deck';
    if (from === at) continue;
    const key = from + '>' + at, m = out.get(key) || { from, to: at, n: 0 };
    m.n++; if (at === 'pile') m.id = id;
    out.set(key, m);
  }
  r.prevLoc = now;
  return [...out.values()];
}

// ส่งให้แต่ละคนเห็นเฉพาะไพ่ของตัวเอง
function send(r) {
  watchChoice(r);
  watchAccuse(r);
  const moves = movements(r);
  const view = c => ({ uid: c.uid, id: c.id });
  const peeks = r.peeks ? r.peeks.splice(0) : [];
  const rolls = r.rolls ? r.rolls.splice(0) : [];
  for (const me of r.players) {
    if (!me.sid) continue;
    const q = r.state === 'play' ? r.pending : null, ch = r.state === 'play' && r.waiting && !r.offers.length ? r.choices[0] : null;
    const o = r.state === 'play' && r.waiting ? r.offers[0] : null, a = r.state === 'play' ? r.accuse : null;
    io.to(me.sid).emit('state', {
      rolls, moves, code: r.code, state: r.state, winner: r.winner, log: r.log.slice(-12), shown: r.shown,
      deck: r.deck.length, goal: r.goal, dir: r.dir, discard: r.discard.map(view),
      host: r.players[0] === me,
      you: r.players.indexOf(me), turn: r.turn,
      players: r.players.map(p => ({ name: p.name, cards: p.hand?.length || 0, traps: p.traps?.length || 0, online: !!p.sid, skip: !!p.skip, bet: !!p.bet })),
      hand: (me.hand || []).map(c => ({ ...view(c), canCounter: !!q && G.canCounter(r, me, c) })), traps: (me.traps || []).map(view),
      pending: q && {
        actor: q.actor.name, id: q.card.id, target: q.target?.name,
        counters: q.counters.map(c => ({ by: c.by.name, id: c.card.id })),
        msLeft: Math.max(0, q.ends - Date.now()),
        yourMove: G.lastMover(q) !== me && !q.passed?.has(me),
      },
      canReplace: !me.replaced,
      offer: o && (o.owner === me
        ? { yours: true, actor: o.actor.name, event: o.event, cards: G.matches(me, o.event).map(view), msLeft: Math.max(0, o.ends - Date.now()) }
        : { yours: false }),
      accuse: a && { owner: a.owner.name, victim: a.victim.name, id: a.card.id, stage: a.stage, msLeft: Math.max(0, a.ends - Date.now()),
        isVictim: a.victim === me, canVote: a.stage === 'vote' && G.voters(r).includes(me) && !a.votes.has(me) },
      choice: ch && { by: ch.by.name, yours: ch.by === me, n: G.need(r, ch), msLeft: Math.max(0, ch.ends - Date.now()), options: ch.by === me ? G.options(r, ch).map(view) : [] },
    });
    peeks.filter(k => k.to === me).forEach(k => io.to(me.sid).emit('peek', { of: k.of, ids: k.ids }));
  }
}

function toLobby(r) {
  clearTimeout(r.timer); clearTimeout(r.choiceTimer); clearTimeout(r.accuseTimer);
  Object.assign(r, { state: 'lobby', pending: null, offers: [], accuse: null, accuseKey: null, choices: [], waiting: false, timed: null, winner: null, shown: null, log: [], deck: [], discard: [], peeks: [], rolls: [] });
  r.players.forEach(p => { p.hand = []; p.traps = []; p.skip = 0; p.bet = false; });
}

function removePlayer(r, p) {
  if (r.state === 'play') {
    clearTimeout(r.timer);
    if (r.pending) G.finish(r);
    if (r.accuse && (r.accuse.owner === p || r.accuse.victim === p)) r.accuse = null;
    while (r.state === 'play' && r.waiting) { if (r.offers.length) G.answerTrap(r, r.offers[0].owner, null); else G.applyChoice(r, []); G.done(r); }
  }
  const i = r.players.indexOf(p); if (i < 0) return;
  const wasTurn = r.state === 'play' && r.turn === i;
  if (r.state === 'play') r.discard.push(...p.hand, ...p.traps);
  r.players.splice(i, 1);
  if (r.extra === p) r.extra = null;
  if (!r.players.length) { clearTimeout(r.timer); clearTimeout(r.choiceTimer); return rooms.delete(r.code); }
  if (r.state === 'play') {
    if (r.players.length < 2) toLobby(r);
    else {
      if (i < r.turn || (wasTurn && r.dir === 1)) r.turn--;
      r.turn = (r.turn + r.players.length) % r.players.length;
      if (wasTurn) G.nextTurn(r);
      G.log(r, `${p.name} ออกจากห้อง`);
    }
  }
  send(r);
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
        do code = Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[crypto.randomInt(24)]).join(''); while (rooms.has(code));
        r = { code, players: [] }; toLobby(r);
        r.turn = 0; r.dir = 1; r.goal = 10;
        rooms.set(code, r);
      }
      p = { name, token: crypto.randomUUID(), hand: [], traps: [] };
      r.players.push(p);
    }
    room = r; me = p; p.sid = socket.id;
    reply({ code: r.code, token: p.token });
    send(r);
  });

  socket.on('leave', (_, reply) => {
    if (me) removePlayer(room, me);
    room = me = null;
    if (typeof reply === 'function') reply();
  });
  socket.on('lobby', () => { if (me && room.state === 'over') { toLobby(room); send(room); } });
  socket.on('start', () => {
    if (!me || room.players[0] !== me || room.state === 'play' || room.players.length < 2) return;
    clearTimeout(room.timer); clearTimeout(room.choiceTimer); clearTimeout(room.accuseTimer); room.timed = null; room.accuseKey = null;
    room.prevLoc = null; G.newGame(room); send(room);
  });
  socket.on('draw', () => { if (me && G.actDraw(room, me)) send(room); });
  socket.on('play', ({ uid, target, replace } = {}) => {
    if (!me) return;
    const res = G.actPlay(room, me, uid, target, replace);
    if (res === 'window') openWindow(room);
    if (res) send(room);
  });
  socket.on('counter', ({ uid } = {}) => {
    if (me && room.state === 'play' && G.actCounter(room, me, uid)) { openWindow(room); send(room); }
  });
  socket.on('pass', () => {
    const q = me && room.pending; if (!q) return;
    q.passed.add(me);
    if (room.players.every(p => p === G.lastMover(q) || q.passed.has(p) || !p.sid)) { clearTimeout(room.timer); G.finish(room); }
    send(room);
  });
  socket.on('choose', ({ uids } = {}) => {
    if (!me || !room.waiting || room.choices[0]?.by !== me || !Array.isArray(uids)) return;
    G.applyChoice(room, uids); G.done(room); send(room);
  });
  socket.on('trap', ({ uid } = {}) => {
    if (me && room.state === 'play' && room.waiting && G.answerTrap(room, me, uid ?? null)) { G.done(room); send(room); }
  });
  socket.on('catch', ({ uid, target } = {}) => { if (me && G.catchTrap(room, me, uid, target)) send(room); });
  socket.on('answer', ({ accept } = {}) => { if (me && room.state === 'play' && G.answerCatch(room, me, !!accept)) send(room); });
  socket.on('vote', ({ yes } = {}) => { if (me && room.state === 'play' && G.vote(room, me, !!yes)) send(room); });
  socket.on('skip', () => { // หัวห้องข้ามตาคนที่หลุด
    if (!me || room.state !== 'play' || room.pending || room.waiting) return;
    if (room.players[0] !== me && room.players[0].sid) return;
    if (room.players[room.turn].sid) return;
    G.nextTurn(room); send(room);
  });

  socket.on('disconnect', () => {
    if (!me || me.sid !== socket.id) return;
    me.sid = null; send(room);
    const r = room;
    setTimeout(() => { if (r.players.every(p => !p.sid)) { clearTimeout(r.timer); clearTimeout(r.choiceTimer); rooms.delete(r.code); } }, 10 * 60 * 1000).unref();
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('เปิดเกมที่ http://localhost:' + PORT));
