// Synthetic-pose tests for motion.js:  node test/motion.test.js
const { Tracker } = require('../www/js/motion.js');
const assert = require('assert');

const J = { nose: 0, mL: 9, mR: 10, LS: 11, RS: 12, LE: 13, RE: 14, LW: 15, RW: 16, LH: 23, RH: 24 };
const GUARD = {
  nose: [0, -0.68, -0.08], mL: [0.025, -0.64, -0.07], mR: [-0.025, -0.64, -0.07],
  LS: [0.18, -0.5, 0], RS: [-0.18, -0.5, 0], LH: [0.1, 0, 0], RH: [-0.1, 0, 0],
  LE: [0.15, -0.32, -0.12], LW: [0.06, -0.58, -0.2], RE: [-0.15, -0.32, -0.12], RW: [-0.06, -0.58, -0.2]
};
const POSE = {
  jabL: { LE: [0.14, -0.53, -0.25], LW: [0.08, -0.57, -0.5] },
  crossR: { RE: [-0.12, -0.53, -0.25], RW: [-0.04, -0.57, -0.5] },
  halfJabL: { LE: [0.2, -0.38, -0.25], LW: [0.12, -0.55, -0.42] }, // bent arm, not extended
  hookL: { LE: [0.26, -0.52, -0.2], LW: [-0.02, -0.6, -0.35] },
  hookR: { RE: [-0.26, -0.52, -0.2], RW: [0.02, -0.6, -0.35] },
  upperL0: { LE: [0.12, -0.28, -0.1], LW: [0.08, -0.4, -0.2] },
  upperL: { LE: [0.11, -0.36, -0.22], LW: [0.05, -0.66, -0.34] },
  dropR: { RE: [-0.2, -0.25, -0.02], RW: [-0.22, -0.05, -0.02] } // rear hand dropped to the waist
};
function frame(over, head, yawDeg, lift) {
  const P = Object.assign({}, GUARD, over || {});
  const hx = head ? head[0] : 0, hy = head ? head[1] : 0;
  const wl = [], lm = [];
  for (let i = 0; i < 33; i++) { wl.push({ x: 0, y: 0, z: 0, visibility: 0 }); lm.push({ x: 0.5, y: 0.5, z: 0, visibility: 0 }); }
  for (const k in J) {
    let [x, y, z] = P[k];
    if (['nose', 'mL', 'mR'].includes(k)) { x += hx; y += hy; }
    if (yawDeg && (k === 'LS' || k === 'RS')) { const a = yawDeg * Math.PI / 180, sgn = k === 'LS' ? 1 : -1; x = sgn * 0.18 * Math.cos(a); z = -sgn * 0.18 * Math.sin(a); }
    if (lift) y -= lift;
    wl[J[k]] = { x, y, z, visibility: 0.99 };
    lm[J[k]] = { x: 0.5 + x * 0.5, y: 0.55 + y * 0.5, z, visibility: 0.99 };
  }
  return { lm, wl };
}
function lerpPose(a, b, k) {
  const o = {};
  const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
  for (const key of keys) {
    const A = (a && a[key]) || GUARD[key], B = (b && b[key]) || GUARD[key];
    o[key] = A.map((v, i) => v + (B[i] - v) * k);
  }
  return o;
}
// run a timeline: [ [ms, pose, head], ... ] at 30 fps
function run(tr, keys, t0) {
  let t = t0 || 0;
  for (let i = 0; i < keys.length - 1; i++) {
    const [d, pa, ha] = keys[i], [, pb, hb] = keys[i + 1];
    const n = Math.max(1, Math.round(d / 33));
    for (let s = 0; s < n; s++) {
      const k = s / n;
      const head = [(ha || [0, 0])[0] + ((hb || [0, 0])[0] - (ha || [0, 0])[0]) * k, (ha || [0, 0])[1] + ((hb || [0, 0])[1] - (ha || [0, 0])[1]) * k];
      const f = frame(lerpPose(pa, pb, k), head);
      tr.push(t, f.lm, f.wl); t += 33;
    }
  }
  return t;
}
function calibrated(stance) {
  const tr = new Tracker(); tr.stance = stance || 'orthodox';
  for (let i = 0; i < 35; i++) { const f = frame(); const r = tr.calibrateAdd(f.lm, f.wl); assert(r.ok, 'calib ' + JSON.stringify(r)); }
  assert(tr.calibrateFinish());
  return tr;
}
let pass = 0;
function test(name, fn) { fn(); pass++; console.log('ok -', name); }

test('jab is detected as 1, extended, rear hand at chin', () => {
  const tr = calibrated();
  run(tr, [[300, null], [120, POSE.jabL], [120, POSE.jabL], [200, null], [300, null]]);
  const e = tr.takeEvents();
  assert.strictEqual(e.length, 1, JSON.stringify(e));
  assert.strictEqual(e[0].num, 1); assert(e[0].angle >= 150, 'angle ' + e[0].angle); assert(e[0].otherGuard);
});
test('1-2 combo detected in order', () => {
  const tr = calibrated();
  run(tr, [[200, null], [120, POSE.jabL], [120, null], [120, POSE.crossR], [150, null], [300, null]]);
  const e = tr.takeEvents();
  assert.deepStrictEqual(e.map(x => x.num), [1, 2], JSON.stringify(e));
});
test('lead hook and rear hook classified as 3 and 4', () => {
  const tr = calibrated();
  run(tr, [[200, null], [150, POSE.hookL], [150, null], [150, POSE.hookR], [150, null], [300, null]]);
  assert.deepStrictEqual(tr.takeEvents().map(x => x.num), [3, 4]);
});
test('lead uppercut classified as 5', () => {
  const tr = calibrated();
  run(tr, [[200, null], [120, POSE.upperL0], [120, POSE.upperL], [150, null], [300, null]]);
  const e = tr.takeEvents();
  assert.deepStrictEqual(e.map(x => x.num), [5], JSON.stringify(e));
});
test('bent-arm jab is flagged as not extended', () => {
  const tr = calibrated();
  run(tr, [[200, null], [120, POSE.halfJabL], [150, null], [300, null]]);
  const e = tr.takeEvents();
  assert.strictEqual(e.length, 1); assert(e[0].angle < 150, 'angle ' + e[0].angle);
});
test('jab with rear hand dropped flags otherGuard false', () => {
  const tr = calibrated();
  const both = Object.assign({}, POSE.jabL, POSE.dropR);
  run(tr, [[200, null], [120, POSE.dropR], [120, both], [150, POSE.dropR], [200, null], [300, null]]);
  const e = tr.takeEvents().filter(x => x.hand === 'L');
  assert.strictEqual(e.length, 1); assert.strictEqual(e[0].otherGuard, false);
});
test('southpaw: right hand straight is the jab', () => {
  const tr = calibrated('southpaw');
  run(tr, [[200, null], [120, POSE.crossR], [150, null], [300, null]]);
  assert.deepStrictEqual(tr.takeEvents().map(x => x.num), [1]);
});
test('head moves: slip right, slip left, duck, roll', () => {
  const cases = [['SLIP_R', [-0.13, 0]], ['SLIP_L', [0.13, 0]], ['DUCK', [0, 0.13]], ['ROLL_R', [-0.12, 0.12]], ['ROLL_L', [0.12, 0.12]]];
  for (const [want, h] of cases) {
    const tr = calibrated();
    run(tr, [[300, null, [0, 0]], [250, null, [0, 0]], [300, null, h], [300, null, h], [100, null, [0, 0]]]);
    const r = tr.defend(300, 650);
    assert.strictEqual(r.move, want, want + ' got ' + JSON.stringify(r));
    assert(r.rt != null && r.rt < 250, 'rt ' + r.rt);
  }
});
test('no movement = NONE; moving before launch does not count', () => {
  let tr = calibrated();
  run(tr, [[900, null], [100, null]]);
  assert.strictEqual(tr.defend(300, 600).move, 'NONE');
  tr = calibrated();
  // already slipped before launch at t=300, stays there -> punch follows the head
  run(tr, [[200, null, [0, 0]], [100, null, [-0.13, 0]], [700, null, [-0.13, 0]], [100, null, [-0.13, 0]]]);
  assert.strictEqual(tr.defend(400, 700).move, 'NONE');
});
test('high guard (gloves at forehead) = BLOCK', () => {
  const tr = calibrated();
  const hi = { LW: [0.06, -0.74, -0.2], RW: [-0.06, -0.74, -0.2], LE: [0.14, -0.45, -0.12], RE: [-0.14, -0.45, -0.12] };
  run(tr, [[300, null], [150, null], [400, hi], [100, hi]]);
  assert.strictEqual(tr.defend(300, 650).move, 'BLOCK');
});
test('stance: square vs bladed, flat-footed vs bouncing', () => {
  const tr = calibrated();
  for (let i = 0; i < 80; i++) { const f = frame(null, null, 5, 0); tr.push(i * 33, f.lm, f.wl); }
  let st = tr.stanceNow(); assert(st.square && st.flat, JSON.stringify(st));
  const tr2 = calibrated();
  for (let i = 0; i < 80; i++) { const f = frame(null, null, 35, Math.sin(i * 33 / 1000 * 2 * Math.PI * 2.2) * 0.025); tr2.push(i * 33, f.lm, f.wl); }
  st = tr2.stanceNow(); assert(!st.square && !st.flat, JSON.stringify(st));
});
test('zones: any weave under a hook is safe; slip clears a straight; duck into an uppercut is hit', () => {
  const mk = h => { const tr = calibrated(); run(tr, [[300, null, [0, 0]], [250, null, [0, 0]], [300, null, h], [300, null, h], [100, null, [0, 0]]]); return tr; };
  // shallow weave to either side, and a straight bob, all get under a hook
  for (const h of [[-0.07, 0.09], [0.07, 0.09], [0, 0.1]]) { const r = mk(h).defendZone('lhook', 300, 650, 'ROLL_R'); assert(r.score >= 90, 'hook ' + JSON.stringify(h) + JSON.stringify(r)); }
  assert.strictEqual(mk([0, 0]).defendZone('lhook', 300, 650, 'ROLL_R').score, 0);
  assert(mk([-0.11, 0]).defendZone('jab', 300, 650, 'SLIP_R').score >= 85);
  assert(mk([0.11, 0]).defendZone('jab', 300, 650, 'SLIP_R').score >= 85);
  assert.strictEqual(mk([0, 0.13]).defendZone('lupper', 300, 650, 'BLOCK').score, 0);
  assert(mk([0.1, 0]).defendZone('lupper', 300, 650, 'BLOCK').score >= 85);
});
console.log(pass + ' tests passed');
