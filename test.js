const assert = require('assert');
const G = require('./engine');
const C = G.CARDS;
const count = t => C.filter(c => c.type === t).length;
console.log('การ์ด', C.length, 'Action', count('action'), 'Trap', count('trap'), 'Counter', count('counter'));
const dup = f => { const s = new Map(), out = []; for (const c of C) { const k = f(c); if (s.has(k)) out.push([s.get(k), c.name]); else s.set(k, c.name); } return out; };
assert.deepStrictEqual(dup(c => c.name), [], 'ชื่อซ้ำ');
// ตัดตัวเลขออกก่อนเทียบ: ต่างกันแค่จำนวนถือว่าซ้ำ
assert.deepStrictEqual(dup(c => [c.type, c.on, c.when, c.stop, c.spec.replace(/-?\d+/g, '')].join('|')), [], 'ความสามารถซ้ำ');
assert.strictEqual(C.length, 200);

const total = r => r.deck.length + r.discard.length + r.players.reduce((n, p) => n + p.hand.length + p.traps.length, 0) + (r.pending ? 1 + r.pending.counters.length : 0);
const settle = r => { while (r.state === 'play' && r.waiting) { G.applyChoice(r, []); G.done(r); } };
const seen = new Set(); let wins = 0, games = 400, moves = 0;
for (let g = 0; g < games; g++) {
  const r = { players: Array.from({ length: 5 }, (_, i) => ({ name: 'p' + i })) };
  G.newGame(r);
  for (let step = 0; step < 1500 && r.state === 'play'; step++, moves++) {
    const me = r.players[r.turn];
    const usable = me.hand.filter(c => G.def(c).type !== 'counter');
    const c = usable[Math.random() * usable.length | 0];
    let res = false;
    if (c && Math.random() < 0.65) res = G.actPlay(r, me, c.uid, (r.turn + 1 + (Math.random() * 4 | 0)) % 5);
    if (!res) assert(G.actDraw(r, me), 'จั่วไม่ได้'); else seen.add(c.id);
    while (r.pending) {
      const opts = r.players.flatMap(p => p.hand.filter(k => G.canCounter(r, p, k)).map(k => [p, k]));
      if (opts.length && Math.random() < 0.4) { const [p, k] = opts[Math.random() * opts.length | 0]; G.actCounter(r, p, k.uid); seen.add(k.id); }
      else G.finish(r);
    }
    settle(r);
    assert.strictEqual(total(r), 200, 'ไพ่หาย/งอก');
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
