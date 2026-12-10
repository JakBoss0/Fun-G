const crypto = require('crypto');
const CARDS = require('./cards');
const byId = Object.fromEntries(CARDS.map(c => [c.id, c]));
const START = 3, MAX_TRAPS = 3, GOAL = 10;

const rand = n => crypto.randomInt(n);
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const log = (r, m) => { r.log.push(m); if (r.log.length > 60) r.log.shift(); };
const def = c => byId[c.id];
const show = (r, by, card, note, to) => { r.shown = { by: by.name, to: to?.name, id: card.id, note, n: (r.shown?.n || 0) + 1 }; };

function newGame(r) {
  let uid = 0;
  Object.assign(r, { state: 'play', deck: shuffle(CARDS.map(c => ({ uid: ++uid, id: c.id }))), discard: [], log: [], winner: null,
    pending: null, choices: [], waiting: false, keepTurn: false, goal: GOAL, dir: 1, again: 0, extra: null, shown: null, peeks: [], turn: rand(r.players.length) });
  r.players.forEach(p => { p.hand = []; p.traps = []; p.skip = 0; draw(r, p, START); });
  log(r, `เริ่มเกม! ${r.players[r.turn].name} เริ่มก่อน`);
}
function draw(r, p, n) {
  while (n-- > 0) {
    if (!r.deck.length) r.deck = shuffle(r.discard.splice(0));
    if (!r.deck.length) return;
    p.hand.push(r.deck.pop());
  }
}
const pull = a => a.splice(rand(a.length), 1)[0];
const drop = (r, p, n) => { while (n-- > 0 && p.hand.length) r.discard.push(pull(p.hand)); };
const move = (from, to, n) => { while (n-- > 0 && from.hand.length) to.hand.push(pull(from.hand)); };
const around = (r, p, step) => r.players[(r.players.indexOf(p) + step * r.dir + r.players.length * 2) % r.players.length];

function pick(r, who, me, target) {
  const others = r.players.filter(p => p !== me);
  const extreme = sign => { if (!others.length) return []; const v = Math.max(...others.map(p => sign * p.hand.length)); const c = others.filter(p => sign * p.hand.length === v); return [c[rand(c.length)]]; };
  switch (who) {
    case 'self': return [me];
    case 'target': case 'them': return target ? [target] : [];
    case 'others': return others;
    case 'all': return [...r.players];
    case 'left': return [around(r, me, -1)].filter(p => p !== me);
    case 'right': return [around(r, me, 1)].filter(p => p !== me);
    case 'neighbors': return [...new Set([around(r, me, -1), around(r, me, 1)])].filter(p => p !== me);
    case 'most': return extreme(1);
    case 'fewest': return extreme(-1);
    case 'random': return others.length ? [others[rand(others.length)]] : [];
    case 'trapped': return r.players.filter(p => p.traps.length);
    case 'untrapped': return r.players.filter(p => !p.traps.length);
  }
  return [];
}

function check(r, cond, me, target) {
  if (!cond) return true;
  const [k, n] = cond, others = r.players.filter(p => p !== me);
  switch (k) {
    case 'coin': { const ok = rand(2) === 0; log(r, `🪙 ออก${ok ? 'หัว' : 'ก้อย'}`); return ok; }
    case 'dice': { const d = rand(6) + 1; log(r, `🎲 ได้ ${d}`); return d >= +n; }
    case 'myLE': return me.hand.length <= +n;
    case 'myGE': return me.hand.length >= +n;
    case 'targetMore': return !!target && target.hand.length > me.hand.length;
    case 'iMost': return others.every(p => me.hand.length >= p.hand.length);
    case 'iFewest': return others.every(p => me.hand.length <= p.hand.length);
    case 'hasTrap': return me.traps.length > 0;
    case 'noTrap': return me.traps.length === 0;
    case 'pile': return r.discard.length >= +n;
  }
  return false;
}

function run(r, fxList, me, target, playedUid) {
  for (const [verb, a, b] of fxList) {
    const n = +b;
    const who = () => pick(r, a, me, target);
    switch (verb) {
      case 'draw': who().forEach(p => draw(r, p, n)); break;
      case 'drop': who().forEach(p => drop(r, p, n)); break;
      case 'dropType': who().forEach(p => { r.discard.push(...p.hand.filter(c => def(c).type === b)); p.hand = p.hand.filter(c => def(c).type !== b); }); break;
      case 'take': who().forEach(p => move(p, me, n)); break;
      case 'takeType': who().forEach(p => { const m = p.hand.filter(c => def(c).type === b); if (m.length) { const c = m[rand(m.length)]; p.hand.splice(p.hand.indexOf(c), 1); me.hand.push(c); } }); break;
      case 'give': who().forEach(p => move(me, p, n)); break;
      case 'breakTrap': who().forEach(p => r.discard.push(...p.traps.splice(0))); break;
      case 'grabTrap': who().forEach(p => { if (p !== me && p.traps.length) { const c = pull(p.traps); (me.traps.length < MAX_TRAPS ? me.traps : me.hand).push(c); } }); break;
      case 'popTrap': who().forEach(p => p.hand.push(...p.traps.splice(0))); break;
      case 'swap': who().forEach(p => { [me.hand, p.hand] = [p.hand, me.hand]; }); break;
      case 'redraw': who().forEach(p => { const k = p.hand.length; r.discard.push(...p.hand.splice(0)); draw(r, p, k); }); break;
      case 'trim': who().forEach(p => drop(r, p, p.hand.length - n)); break;
      case 'fill': who().forEach(p => draw(r, p, n - p.hand.length)); break;
      case 'peek': who().forEach(p => r.peeks.push({ to: me, of: p.name, ids: p.hand.map(c => c.id) })); break;
      case 'rotate': { const step = (a === 'right' ? 1 : -1) * r.dir, len = r.players.length, h = r.players.map(p => p.hand); r.players.forEach((p, i) => p.hand = h[(i - step + len) % len]); break; }
      case 'dig': case 'digGive': case 'digTop': case 'digSet':
        r.choices.push({ by: me, mode: verb, type: a, n, exclude: playedUid }); break;
      case 'salvage': who().forEach(p => { for (let i = 0; i < n; i++) { const m = r.discard.filter(c => c.uid !== playedUid); if (!m.length) return; const c = m[rand(m.length)]; r.discard.splice(r.discard.indexOf(c), 1); p.hand.push(c); } }); break;
      case 'reshuffle': r.deck = shuffle(r.deck.concat(r.discard.splice(0))); break;
      case 'extraTurn': r.extra = me; break;
      case 'again': r.again++; break;
      case 'skip': pick(r, a, me, target).forEach(p => p.skip = 1); break;
      case 'reverse': r.dir *= -1; break;
      case 'goal': r.goal = Math.max(8, Math.min(12, r.goal + +a)); break;
      case 'goalReset': r.goal = GOAL; break;
      case 'duel': case 'duelTake': case 'duelDrop': who().forEach(p => {
        let x, y; do { x = rand(6) + 1; y = rand(6) + 1; } while (x === y);
        const win = x > y ? me : p, lose = x > y ? p : me;
        log(r, `🎲 ${me.name} ได้ ${x} / ${p.name} ได้ ${y} → ${win.name} ชนะ`);
        if (verb === 'duel') draw(r, win, n); else if (verb === 'duelTake') move(lose, win, n); else drop(r, lose, n);
      }); break;
      default: throw new Error('ไม่รู้จักคำสั่ง ' + verb);
    }
  }
}

// ---------- กองทิ้ง ----------
const options = (r, ch) => r.discard.filter(c => c.uid !== ch.exclude && (ch.type === 'any' || def(c).type === ch.type));
const need = (r, ch) => Math.min(ch.n, options(r, ch).length);
function applyChoice(r, uids) {
  const ch = r.choices.shift(), me = ch.by;
  const opts = options(r, ch), k = Math.min(ch.n, opts.length);
  const chosen = [...new Set(uids)].map(u => opts.find(c => c.uid === u)).filter(Boolean).slice(0, k);
  const rest = opts.filter(c => !chosen.includes(c));
  while (chosen.length < k) chosen.push(pull(rest));
  for (const c of chosen) {
    r.discard.splice(r.discard.indexOf(c), 1);
    if (ch.mode === 'dig') me.hand.push(c);
    else if (ch.mode === 'digGive') (pick(r, 'fewest', me)[0] || me).hand.push(c);
    else if (ch.mode === 'digTop') r.deck.push(c);
    else (me.traps.length < MAX_TRAPS ? me.traps : me.hand).push(c);
  }
  if (chosen.length) log(r, `🗑️ ${me.name} คุ้ยกองทิ้งได้ ${chosen.length} ใบ`);
}

// ---------- จังหวะตา ----------
// เรียกเมื่อการกระทำจบ ถ้ายังมีคนต้องเลือกไพ่ในกองทิ้ง จะรอก่อน
function done(r) {
  while (r.choices.length && !need(r, r.choices[0])) r.choices.shift();
  if (r.choices.length) { r.waiting = true; return; }
  r.waiting = false;
  if (r.keepTurn) { r.keepTurn = false; return; } // วางกับดักไม่เสียตา
  if (r.again > 0) { r.again--; return; }
  nextTurn(r);
}
function nextTurn(r) {
  const len = r.players.length;
  if (r.extra && r.players.includes(r.extra)) { r.turn = r.players.indexOf(r.extra); r.extra = null; }
  else {
    for (let i = 0; i <= len * 2; i++) {
      r.turn = (r.turn + r.dir + len) % len;
      const p = r.players[r.turn];
      if (!p.skip) break;
      p.skip = 0; log(r, `⏭️ ข้ามตา ${p.name}`);
    }
  }
  r.again = 0;
  const p = r.players[r.turn];
  if (p.hand.length === r.goal) { r.winner = p.name; r.state = 'over'; log(r, `🏆 ${p.name} ชนะ!`); }
}

function springTrap(r, actor, event, only) {
  const len = r.players.length, a = r.players.indexOf(actor);
  for (let k = 1; k < len; k++) {
    const owner = r.players[(a + k) % len];
    if (only && owner !== only) continue;
    const i = owner.traps.findIndex(c => def(c).on === event);
    if (i < 0) continue;
    const [c] = owner.traps.splice(i, 1);
    log(r, `💥 ${actor.name} ติดกับดัก "${def(c).name}" ของ ${owner.name}: ${def(c).text}`);
    show(r, owner, c, 'กับดักทำงานใส่', actor);
    run(r, def(c).fx, owner, actor, c.uid);
    r.discard.push(c);
    return;
  }
}

// ---------- การกระทำของผู้เล่น ----------
const myTurn = (r, p) => r.state === 'play' && !r.pending && !r.waiting && r.players[r.turn] === p;

function actDraw(r, me) {
  if (!myTurn(r, me)) return false;
  draw(r, me, 1); log(r, `${me.name} จั่วการ์ด`);
  springTrap(r, me, 'draw'); done(r); return true;
}
// คืนค่า 'window' เมื่อต้องเปิดช่วงให้สวน
function actPlay(r, me, uid, targetIndex) {
  if (!myTurn(r, me)) return false;
  const i = me.hand.findIndex(c => c.uid === uid); if (i < 0) return false;
  const d = def(me.hand[i]);
  if (d.type === 'trap') {
    if (me.traps.length >= MAX_TRAPS) return false;
    me.traps.push(...me.hand.splice(i, 1));
    log(r, `${me.name} วางกับดักคว่ำไว้`);
    r.keepTurn = true; springTrap(r, me, 'trap'); done(r); return true;
  }
  if (d.type !== 'action') return false;
  const t = d.target ? r.players[targetIndex] : null;
  if (d.target && (!t || t === me)) return false;
  const [card] = me.hand.splice(i, 1);
  log(r, `${me.name} เล่น "${d.name}"${t ? ' ใส่ ' + t.name : ''}: ${d.text}`);
  show(r, me, card, t ? 'ใช้ใส่' : 'เล่น', t);
  r.pending = { actor: me, card, target: t, counters: [] };
  return 'window';
}
const lastMover = q => q.counters.length ? q.counters[q.counters.length - 1].by : q.actor;

function canCounter(r, me, card) {
  const q = r.pending, d = def(card);
  if (!q || d.type !== 'counter' || lastMover(q) === me) return false;
  if (q.counters.length) return d.when === 'any'; // สวนซ้อนได้เฉพาะใบที่ใช้ได้ทุกอย่าง
  const a = def(q.card);
  return d.when === 'any' || (d.when === 'me' && q.target === me) || (d.when === 'group' && a.group)
    || (d.when === 'richer' && q.actor.hand.length > me.hand.length) || (d.when === 'targeted' && !!q.target);
}
function actCounter(r, me, uid) {
  const i = me.hand.findIndex(c => c.uid === uid);
  if (i < 0 || !canCounter(r, me, me.hand[i])) return false;
  const [card] = me.hand.splice(i, 1);
  r.pending.counters.push({ by: me, card });
  log(r, `✋ ${me.name} สวนด้วย "${def(card).name}": ${def(card).text}`);
  show(r, me, card, 'สวนกลับ!');
  return 'window';
}

function finish(r) {
  const q = r.pending; if (!q) return;
  r.pending = null;
  const { actor, card, counters } = q;
  let target = q.target, runner = actor, cancelled = false, goesTo = null;
  // ไล่จากใบบนสุด: ใบที่ยังมีผลจะหยุดใบที่อยู่ใต้มัน
  const live = [];
  for (let i = counters.length - 1; i >= 0; i--) live[i] = i === counters.length - 1 || !live[i + 1];
  const after = [];
  counters.forEach((c, i) => {
    if (!live[i]) return;
    const d = def(c.card), against = i === 0 ? actor : counters[i - 1].by;
    if (d.fx.length) after.push([d.fx, c.by, against, c.card.uid]);
    if (i !== 0) return;
    if (d.stop === 'reflect') { target = target ? actor : null; if (target) runner = c.by; else cancelled = true; }
    else if (d.stop === 'redirect') { const o = r.players.filter(p => p !== actor && p !== q.target); if (o.length) target = o[rand(o.length)]; else cancelled = true; }
    else { cancelled = true; if (d.stop === 'keep') goesTo = c.by; if (d.stop === 'return') goesTo = actor; }
  });
  const a = def(card);
  if (!cancelled) {
    if (check(r, a.cond, runner, target)) run(r, a.fx, runner, target, card.uid);
    else log(r, `เงื่อนไขของ "${a.name}" ไม่ผ่าน`);
  } else log(r, `🚫 "${a.name}" ถูกยกเลิก`);
  if (goesTo) goesTo.hand.push(card); else r.discard.push(card);
  r.discard.push(...counters.map(c => c.card));
  after.forEach(([fx, me, them, u]) => run(r, fx, me, them, u));
  if (!cancelled && target && target !== runner) springTrap(r, runner, 'targeted', target);
  if (counters.length) springTrap(r, counters[0].by, 'counter');
  springTrap(r, actor, 'action');
  done(r);
}

module.exports = { CARDS, byId, def, MAX_TRAPS, newGame, draw, actDraw, actPlay, actCounter, canCounter, lastMover, finish, applyChoice, options, need, done, nextTurn, log };
