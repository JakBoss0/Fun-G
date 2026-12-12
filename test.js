const assert = require('assert');
const G = require('./engine');
const C = G.CARDS;
const count = t => C.filter(c => c.type === t).length;
console.log('การ์ด', C.length, 'Action', count('action'), 'Trap', count('trap'), 'Counter', count('counter'));
const dup = f => { const s = new Map(), out = []; for (const c of C) { const k = f(c); if (s.has(k)) out.push([s.get(k), c.name]); else s.set(k, c.name); } return out; };
assert.deepStrictEqual(dup(c => c.name), [], 'ชื่อซ้ำ');
// ตัดตัวเลขออกก่อนเทียบ: ต่างกันแค่จำนวนถือว่าซ้ำ
assert.deepStrictEqual(dup(c => [c.gold, c.say, c.type, c.on, c.when, c.stop, c.spec.replace(/-?\d+/g, '')].join('|')), [], 'ความสามารถซ้ำ');
assert.strictEqual(C.length, 227);
assert.strictEqual(C.filter(c => c.on === 'mouth').length, 22);
assert.strictEqual(C.filter(c => c.gold).length, 5);

const total = r => r.deck.length + r.discard.length + r.players.reduce((n, p) => n + p.hand.length + p.traps.length, 0) + (r.pending ? 1 + r.pending.counters.length : 0);
const settle = r => { while (r.state === 'play' && r.waiting) {
  const o = r.offers[0];
  if (o) G.answerTrap(r, o.owner, Math.random() < 0.7 ? G.matches(o.owner, o.event)[0].uid : null); else G.applyChoice(r, []);
  G.done(r); } };
// บอตจับปากพาจนแบบสุ่ม ครอบคลุมยอมรับ/ค้าน/โหวต
const accuse = r => {
  const list = r.players.flatMap(p => p.traps.filter(c => G.def(c).on === 'mouth').map(c => [p, c]));
  if (r.state !== 'play' || !list.length || Math.random() > 0.15) return;
  const [p, c] = list[Math.random() * list.length | 0], v = (r.players.indexOf(p) + 1) % r.players.length;
  assert(G.catchTrap(r, p, c.uid, v));
  if (Math.random() < 0.7) G.answerCatch(r, r.players[v], true);
  else { G.answerCatch(r, r.players[v], false); G.voters(r).forEach(x => r.accuse && G.vote(r, x, Math.random() < 0.6)); }
  assert.strictEqual(r.accuse, null);
};
const seen = new Set(); let wins = 0, games = 400, moves = 0;
for (let g = 0; g < games; g++) {
  const r = { players: Array.from({ length: 5 }, (_, i) => ({ name: 'p' + i })) };
  G.newGame(r);
  for (let step = 0; step < 1500 && r.state === 'play'; step++, moves++) {
    const me = r.players[r.turn];
    const usable = me.hand.filter(c => G.def(c).type !== 'counter');
    const c = usable[Math.random() * usable.length | 0];
    let res = false;
    if (c && Math.random() < 0.65) res = G.actPlay(r, me, c.uid, (r.turn + 1 + (Math.random() * 4 | 0)) % 5, me.traps[0]?.uid);
    if (!res) assert(G.actDraw(r, me), 'จั่วไม่ได้'); else seen.add(c.id);
    while (r.pending) {
      const opts = r.players.flatMap(p => p.hand.filter(k => G.canCounter(r, p, k)).map(k => [p, k]));
      if (opts.length && Math.random() < 0.4) { const [p, k] = opts[Math.random() * opts.length | 0]; G.actCounter(r, p, k.uid); seen.add(k.id); }
      else G.finish(r);
    }
    settle(r);
    accuse(r);
    assert.strictEqual(total(r), 227, 'ไพ่หาย/งอก');
    assert(r.players.every(p => p.traps.length <= 3), 'กับดักเกิน');
  }
  if (r.state === 'over') wins++;
}
const missing = C.filter(c => !seen.has(c.id)).map(c => c.name);
console.log(`จำลอง ${games} เกม จบ ${wins} เกม เฉลี่ย ${(moves / games).toFixed(0)} ตา, ใบที่ไม่เคยถูกใช้: ${missing.length}`);
assert.deepStrictEqual(missing, []);
console.log('ผ่าน');

// วางกับดักแล้วต้องยังเป็นตาเดิม และยังจั่วได้
{
  const r = { players: [{ name: 'a' }, { name: 'b' }] };
  G.newGame(r);
  const me = r.players[r.turn], turn = r.turn;
  const trap = r.deck.splice(r.deck.findIndex(c => G.def(c).type === 'trap'), 1)[0];
  me.hand.push(trap);
  assert(G.actPlay(r, me, trap.uid));
  assert.strictEqual(r.turn, turn);
  assert.strictEqual(me.traps.length, 1);
  assert(G.actDraw(r, me));
  assert.notStrictEqual(r.turn, turn);
  console.log('วางกับดักไม่เสียตา: ผ่าน');
}

// การ์ดทอง
{
  const set = name => {
    const r = { players: [{ name: 'a' }, { name: 'b' }, { name: 'c' }] };
    G.newGame(r);
    const me = r.players[r.turn];
    const id = C.find(c => c.name === name).id;
    let card;
    for (const pile of [r.deck, ...r.players.map(p => p.hand)]) { const i = pile.findIndex(c => c.id === id); if (i >= 0) card = pile.splice(i, 1)[0]; }
    me.hand.push(card);
    const t = (r.turn + 1) % 3;
    return { r, me, other: r.players[t], play: () => { assert(G.actPlay(r, me, card.uid, t)); G.finish(r); } };
  };
  let x = set('หมดตัวแต่หัวใจได้'); x.play();
  assert.strictEqual(x.me.hand.length, 0); assert.strictEqual(x.r.state, 'play');
  G.actDraw(x.r, x.r.players[x.r.turn]); G.actDraw(x.r, x.r.players[x.r.turn]);
  assert.strictEqual(x.r.winner, x.me.name);
  x = set('หมดตัวแต่หัวใจได้'); x.play(); G.draw(x.r, x.me, 1);
  G.actDraw(x.r, x.r.players[x.r.turn]); G.actDraw(x.r, x.r.players[x.r.turn]);
  assert.strictEqual(x.r.state, 'play'); assert.strictEqual(x.me.bet, false);
  x = set('ล้างกระดาน เริ่มใหม่'); x.play(); assert(x.r.players.every(p => p.hand.length === 3 && !p.traps.length)); assert.strictEqual(total(x.r), 227);
  x = set('แจ็คพอตแตก'); let n = x.me.hand.length; x.play(); assert.strictEqual(x.me.hand.length, n + 4);
  x = set('ระเบิดคลังแสง'); x.play(); assert(x.r.players.every(p => p === x.me || !p.hand.length));
  x = set('ฮุบกิจการ'); n = x.me.hand.length; const stolen = x.other.hand.length; x.play(); assert.strictEqual(x.me.hand.length, n - 1 + stolen); assert.strictEqual(x.other.hand.length, 0);
  console.log('การ์ดทอง 5 ใบ: ผ่าน');
}

// กับดัก: เลือกใช้เองได้ และแทนใบที่ 4 ได้ตาละครั้ง
{
  const r = { players: [{ name: 'a' }, { name: 'b' }, { name: 'c' }] };
  G.newGame(r);
  const take = pred => { for (const pile of [r.deck, ...r.players.map(p => p.hand)]) { const i = pile.findIndex(c => pred(G.def(c))); if (i >= 0) return pile.splice(i, 1)[0]; } };
  const me = r.players[r.turn], other = r.players[(r.turn + 1) % 3];
  const onDraw = take(d => d.name === 'ภาษีการจั่ว'); other.traps.push(onDraw);
  G.actDraw(r, me);
  assert(r.waiting && r.offers[0].owner === other);
  G.answerTrap(r, other, null); G.done(r);
  assert(!r.waiting && other.traps.includes(onDraw), 'เก็บไว้ต้องยังอยู่');
  const now = r.players[r.turn];
  now.traps.splice(0, now.traps.length, ...[0, 1, 2].map(() => take(d => d.on === 'mouth')));
  const t1 = take(d => d.on === 'mouth'), t2 = take(d => d.on === 'mouth'); now.hand.push(t1, t2);
  const old = now.traps[0];
  assert(!G.actPlay(r, now, t1.uid), 'ต้องเลือกใบที่จะแทน');
  assert(G.actPlay(r, now, t1.uid, undefined, old.uid));
  assert(r.discard.includes(old) && now.traps.length === 3 && now.traps.includes(t1));
  assert(!G.actPlay(r, now, t2.uid, undefined, now.traps[1].uid), 'แทนได้ตาละครั้ง');
  console.log('เก็บกับดักไว้ / แทนใบที่ 4: ผ่าน');
}
