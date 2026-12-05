/* Chin Down — motion analysis from MediaPipe pose landmarks.
   Pure logic (no DOM) so it can be tested with synthetic poses. */
(function (root) {
  const NOSE = 0, MOUTH_L = 9, MOUTH_R = 10, LS = 11, RS = 12, LE = 13, RE = 14, LW = 15, RW = 16;
  const IDX = { L: { s: LS, e: LE, w: LW }, R: { s: RS, e: RE, w: RW } };
  const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: (a.z || 0) - (b.z || 0) });
  const l2 = a => Math.hypot(a.x, a.y);
  const l3 = a => Math.hypot(a.x, a.y, a.z);
  const d2 = (a, b) => l2(sub(a, b));
  const d3 = (a, b) => l3(sub(a, b));
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: ((a.z || 0) + (b.z || 0)) / 2 });
  function angle3(a, b, c) {
    const u = sub(a, b), w = sub(c, b);
    const cos = (u.x * w.x + u.y * w.y + u.z * w.z) / (l3(u) * l3(w) + 1e-9);
    return Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI;
  }

  // Punch numbers used by coaches: 1 jab, 2 cross, 3 lead hook, 4 rear hook, 5 lead uppercut, 6 rear uppercut
  const PUNCH = {
    1: { role: 'lead', type: 'straight', name: 'Jab' },
    2: { role: 'rear', type: 'straight', name: 'Cross' },
    3: { role: 'lead', type: 'hook', name: 'Lead hook' },
    4: { role: 'rear', type: 'hook', name: 'Rear hook' },
    5: { role: 'lead', type: 'upper', name: 'Lead uppercut' },
    6: { role: 'rear', type: 'upper', name: 'Rear uppercut' }
  };
  function punchNumber(role, type) {
    for (const k in PUNCH) if (PUNCH[k].role === role && PUNCH[k].type === type) return +k;
    return 0;
  }

  const NEED = [NOSE, LS, RS, LE, RE, LW, RW];

  class Tracker {
    constructor() {
      this.stance = 'orthodox';     // orthodox: lead = left hand
      this.calib = null;
      this.frames = [];             // recent frames for head analysis
      this.calibBuf = [];
      this.events = [];             // finished punches
      this.arms = { L: this._arm(), R: this._arm() };
      this.last = null;
      this.extThreshold = 150;
    }
    _arm() { return { state: 'guard', t0: 0, peak: null, start: null, path: [] }; }
    roleOf(hand) { return (this.stance === 'orthodox') === (hand === 'L') ? 'lead' : 'rear'; }
    handOf(role) { return role === 'lead' ? (this.stance === 'orthodox' ? 'L' : 'R') : (this.stance === 'orthodox' ? 'R' : 'L'); }

    static visibleScore(lm) {
      if (!lm) return 0;
      let s = 0; for (const i of NEED) s += Math.min(1, lm[i].visibility == null ? 1 : lm[i].visibility);
      return s / NEED.length;
    }

    /* basic per-frame measurements in shoulder-width (SW) units */
    measure(lm) {
      const sw = Math.max(d2(lm[LS], lm[RS]), 1e-4);
      const mouth = mid(lm[MOUTH_L], lm[MOUTH_R]);
      const chin = { x: mouth.x, y: mouth.y + 0.12 * sw };
      const g = h => d2(lm[IDX[h].w], chin) / sw;
      return { sw, chin, nose: lm[NOSE], gL: g('L'), gR: g('R'), shY: (lm[LS].y + lm[RS].y) / 2 };
    }
    guardOK(m, h, tol) {
      const t = tol || 0.85;
      return (h === 'L' ? m.gL : m.gR) < t;
    }

    /* ---------- calibration: hold guard, still, ~1.5 s ---------- */
    calibrateAdd(lm, wl) {
      if (Tracker.visibleScore(lm) < 0.6) { this.calibBuf = []; return { ok: false, reason: 'body' }; }
      const m = this.measure(lm);
      if (!(m.gL < 0.9 && m.gR < 0.9)) { this.calibBuf = []; return { ok: false, reason: 'guard' }; }
      this.calibBuf.push({ lm, wl, m });
      if (this.calibBuf.length > 3) {
        const a = this.calibBuf[this.calibBuf.length - 1].lm[NOSE], b = this.calibBuf[0].lm[NOSE];
        if (d2(a, b) / m.sw > 0.25) { this.calibBuf = []; return { ok: false, reason: 'still' }; }
      }
      return { ok: true, progress: Math.min(1, this.calibBuf.length / 30) };
    }
    calibrateFinish() {
      const B = this.calibBuf; if (B.length < 10) return false;
      const avg = sel => { let x = 0, y = 0, z = 0; for (const f of B) { const p = sel(f); x += p.x; y += p.y; z += p.z || 0; } return { x: x / B.length, y: y / B.length, z: z / B.length }; };
      const nose = avg(f => f.lm[NOSE]);
      const ls = avg(f => f.lm[LS]), rs = avg(f => f.lm[RS]);
      const sw = d2(ls, rs);
      // unit vector pointing to the person's RIGHT in image space (from left shoulder to right shoulder)
      const ux = (rs.x - ls.x) / sw, uy = (rs.y - ls.y) / sw;
      const arm = {};
      for (const h of ['L', 'R']) {
        const I = IDX[h];
        const W = B[0].wl ? 'wl' : 'lm';
        const s = avg(f => f[W][I.s]), e = avg(f => f[W][I.e]), w = avg(f => f[W][I.w]), n = avg(f => f[W][NOSE]);
        const len = W === 'wl' ? d3(s, e) + d3(e, w) : (d2(s, e) + d2(e, w));
        arm[h] = { len: Math.max(len, 1e-3), guard: W === 'wl' ? d3(w, n) : d2(w, n), world: W === 'wl' };
      }
      this.calib = { nose, sw, u: { x: ux, y: uy }, arm };
      this.calibBuf = []; this.frames = [];
      this.arms = { L: this._arm(), R: this._arm() };
      return true;
    }

    /* ---------- per-frame update ---------- */
    push(t, lm, wl) {
      if (!this.calib || !lm) return;
      const c = this.calib, m = this.measure(lm);
      const dx = lm[NOSE].x - c.nose.x, dy = lm[NOSE].y - c.nose.y;
      const hx = (dx * c.u.x + dy * c.u.y) / c.sw;            // + = to the person's right
      const hy = (dx * c.u.y - dy * c.u.x) / c.sw;            // + = down (perpendicular to shoulder line)
      const up = h => (lm[NOSE].y - lm[IDX[h].w].y) / m.sw > -0.05 && d2(lm[IDX[h].w], lm[NOSE]) / m.sw < 0.7;
      const f = { t, hx, hy, gL: m.gL, gR: m.gR, blk: up('L') && up('R'), vis: Tracker.visibleScore(lm) };
      // stance: shoulder turn away from square (needs 3D), and body height for bounce
      if (wl) { const dxw = Math.abs(wl[LS].x - wl[RS].x), dzw = Math.abs((wl[LS].z || 0) - (wl[RS].z || 0)); f.yaw = Math.atan2(dzw, dxw) * 180 / Math.PI; }
      f.shy = m.shY / c.sw;
      // light smoothing
      if (this.last) { f.hx = this.last.hx * 0.15 + f.hx * 0.85; f.hy = this.last.hy * 0.15 + f.hy * 0.85; }
      f.nx = lm[NOSE].x; f.ny = lm[NOSE].y; f.sw = m.sw;
      this.frames.push(f); this.last = f;
      while (this.frames.length && t - this.frames[0].t > 4000) this.frames.shift();
      this._arms(t, lm, wl, m);
    }

    frameAt(t) {
      let best = null, bd = 1e9;
      for (const f of this.frames) { const d = Math.abs(f.t - t); if (d < bd) { bd = d; best = f; } }
      return best;
    }

    /* Classify the defensive move made between a punch launch and its impact.
       The punch is aimed where the head was at launch, so pre-moving does not help. */
    /* Zone-based defence: every punch has a danger zone anchored where your head was when it was thrown.
       You are safe if your head is out of that zone when it lands — however you got there.
         straight : a circle on your head        -> get your head out of the circle (any side, or under)
         hook     : a band at head height        -> get under it (any weave or bob that drops low enough)
         uppercut : a column up the centre line  -> step your head off the line, or cover up; ducking walks into it */
    defendZone(type, tLaunch, tImpact, best, grace) {
      const g = grace == null ? 130 : grace;
      const f0 = this.frameAt(tLaunch);
      if (!f0) return { move: 'NONE', rt: null, guard: false, tracked: false, score: 0 };
      const kind = (type === 'jab' || type === 'cross') ? 'straight' : (type === 'lhook' || type === 'rhook') ? 'hook' : 'upper';
      let bestS = 0, bestMove = 'NONE', rt = null, fi = null;
      for (const f of this.frames) {
        if (f.t < tLaunch) continue;
        if (f.t > tImpact + g) break;
        const dx = f.hx - f0.hx, dy = f.hy - f0.hy, down = Math.max(0, dy);
        if (rt == null && Math.hypot(dx, down) > 0.12) rt = f.t - tLaunch;
        if (f.t < tImpact - 90) continue;
        let sc = 0, mv = 'NONE';
        const side = dx > 0 ? 'R' : 'L';
        if (kind === 'straight') {
          if (Math.hypot(dx, down) > 0.24) { mv = down > 0.2 ? (Math.abs(dx) > 0.14 ? 'ROLL_' + side : 'DUCK') : 'SLIP_' + side; sc = 85; }
        } else if (kind === 'hook') {
          if (down > 0.2) { mv = Math.abs(dx) > 0.14 ? 'ROLL_' + side : 'DUCK'; sc = 90; }
          else if (Math.abs(dx) > 0.5) { mv = 'SLIP_' + side; sc = 40; }          // leaned right away: grazed
        } else {
          if (Math.abs(dx) > 0.22 && down < 0.3) { mv = 'SLIP_' + side; sc = 85; }
        }
        if (sc && mv === best) sc = 100;
        if (!sc && f.blk && down < 0.15) { mv = 'BLOCK'; sc = kind === 'upper' ? 100 : 55; }
        if (sc > bestS) { bestS = sc; bestMove = mv; fi = f; }
      }
      fi = fi || this.frameAt(tImpact);
      const guard = fi ? (fi.gL < 0.95 && fi.gR < 0.95) : false;
      return { move: bestMove, rt, guard, tracked: true, score: bestS };
    }
    defend(tLaunch, tImpact, grace) {
      const g = grace == null ? 90 : grace;
      const f0 = this.frameAt(tLaunch);
      if (!f0) return { move: 'NONE', rt: null, guard: false, tracked: false };
      let best = { move: 'NONE', mag: 0, f: null }, rt = null;
      for (const f of this.frames) {
        if (f.t < tLaunch) continue;
        if (f.t > tImpact + g) break;
        const dx = f.hx - f0.hx, dy = f.hy - f0.hy;
        const mag = Math.hypot(dx, Math.max(0, dy));
        if (rt == null && mag > 0.15) rt = f.t - tLaunch;
        if (f.t < tImpact - 70) continue;               // position at (about) the moment of impact counts
        const mv = classifyHead(dx, dy, f);
        const score = MOVE_RANK[mv] + mag * 0.01;
        if (score > (MOVE_RANK[best.move] + best.mag * 0.01)) best = { move: mv, mag, f };
      }
      const fi = best.f || this.frameAt(tImpact);
      const guard = fi ? (fi.gL < 0.95 && fi.gR < 0.95) : false;
      return { move: best.move, rt, guard, tracked: true, dx: fi ? fi.hx - f0.hx : 0, dy: fi ? fi.hy - f0.hy : 0 };
    }
    /* Stance check over the last ~2.5 s: square = shoulders facing the camera; flat = no bounce. */
    stanceNow(t) {
      const now = t == null ? (this.last ? this.last.t : 0) : t;
      const W = this.frames.filter(f => now - f.t <= 2500);
      if (W.length < 15) return { square: false, flat: false, yaw: null, bounce: null };
      const ys = W.filter(f => f.yaw != null).map(f => f.yaw).sort((a, b) => a - b);
      const yaw = ys.length ? ys[Math.floor(ys.length / 2)] : null;
      // bounce: count up-down cycles of the shoulder line, ignoring ducks
      const h = W.map(f => f.shy); let lo = Infinity, hi = -Infinity; for (const v of h) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
      let cycles = 0, dir = 0, ref = h[0];
      for (const v of h) { if (dir >= 0 && v < ref - 0.025) { if (dir > 0) cycles++; dir = -1; ref = v; } else if (dir <= 0 && v > ref + 0.025) { dir = 1; ref = v; } else if ((dir > 0 && v > ref) || (dir < 0 && v < ref)) ref = v; }
      return { square: yaw != null && yaw < 6, flat: cycles < 2, yaw: yaw == null ? null : Math.round(yaw), bounce: cycles, range: +(hi - lo).toFixed(3) };
    }
    headOffset() { const f = this.last; return f ? { x: f.hx, y: f.hy } : { x: 0, y: 0 }; }
    guardNow() { const f = this.last; return f ? { L: f.gL < 0.95, R: f.gR < 0.95 } : { L: false, R: false }; }

    /* ---------- punch detection ---------- */
    _arms(t, lm, wl, m) {
      const c = this.calib;
      for (const h of ['L', 'R']) {
        const I = IDX[h], A = this.arms[h], cal = c.arm[h];
        const P = cal.world && wl ? wl : lm;
        const dist = cal.world && wl ? d3(P[I.w], P[NOSE]) : d2(P[I.w], P[NOSE]);
        const rel = (dist - cal.guard) / cal.len;                 // how far the fist has left the guard, in arm lengths
        const ang = angle3(P[I.s], P[I.e], P[I.w]);
        const ext = (cal.world && wl ? d3(P[I.w], P[I.s]) : d2(P[I.w], P[I.s])) / cal.len;
        const other = h === 'L' ? 'R' : 'L';
        const otherGuard = this.guardOK(m, other, 0.95);
        // 2D geometry for type classification (SW units)
        const el = lm[I.e], sh = lm[I.s], wr = lm[I.w];
        const elbowLift = (sh.y - el.y) / m.sw;                    // >= -0.25 : elbow up near shoulder height
        const wx = (wr.x * c.u.x + wr.y * c.u.y) / c.sw;           // wrist position along person-right axis
        const wy = wr.y / c.sw;
        if (A.state === 'guard') {
          if (rel > 0.22) {
            A.state = 'out'; A.t0 = t;
            A.start = A.prev || { wx, wy };
            A.peak = { rel, ang, ext, t, elbowLift, wx, wy, otherGuard, minWy: wy, maxAng: ang };
          }
        } else {
          const p = A.peak;
          if (rel > p.rel) { p.rel = rel; p.t = t; p.elbowLift = elbowLift; p.wx = wx; p.otherGuard = otherGuard; }
          if (ang > p.maxAng) p.maxAng = ang;
          if (ext > p.ext) p.ext = ext;
          if (wy < p.minWy) p.minWy = wy;
          if (rel < 0.12 || t - A.t0 > 1400) {
            if (t - A.t0 <= 1400 && t - A.t0 >= 60) this.events.push(this._finish(h, A, t));
            this.arms[h] = this._arm();
          }
        }
        this.arms[h].prev = { wx, wy };
      }
    }
    _finish(h, A, t) {
      const p = A.peak, role = this.roleOf(h);
      const toOther = (h === 'L' ? 1 : -1);                        // a left hook travels to the person's right
      const cross = (p.wx - A.start.wx) * toOther;
      const rise = A.start.wy - p.minWy;
      let type;
      if (p.maxAng >= 135 || p.ext >= 0.9) type = 'straight';
      else if (p.elbowLift > -0.3 && cross > 0.12) type = 'hook';
      else if (rise > 0.15 && p.elbowLift <= -0.3) type = 'upper';
      else if (p.elbowLift > -0.3) type = 'hook';
      else type = 'upper';
      return {
        hand: h, role, type, num: punchNumber(role, type),
        tStart: A.t0, tPeak: p.t, tEnd: t, angle: Math.round(p.maxAng), ext: +p.ext.toFixed(2),
        otherGuard: p.otherGuard
      };
    }
    takeEvents() { const e = this.events; this.events = []; return e; }
  }

  const MOVE_RANK = { NONE: 0, BLOCK: 1, SLIP_L: 2, SLIP_R: 2, DUCK: 2, ROLL_L: 3, ROLL_R: 3 };
  const T = { side: 0.28, down: 0.28 };
  function classifyHead(dx, dy, f) {
    const down = dy > T.down, R = dx > T.side, L = dx < -T.side;
    if (down && R) return 'ROLL_R';
    if (down && L) return 'ROLL_L';
    if (down) return 'DUCK';
    if (R) return 'SLIP_R';
    if (L) return 'SLIP_L';
    if (f && f.blk) return 'BLOCK';
    return 'NONE';
  }

  /* helpers shared with the setup screen */
  function yawOf(wl) { if (!wl) return null; const dxw = Math.abs(wl[LS].x - wl[RS].x), dzw = Math.abs((wl[LS].z || 0) - (wl[RS].z || 0)); return Math.atan2(dzw, dxw) * 180 / Math.PI; }
  function bounceCycles(h) {
    let cycles = 0, dir = 0, ref = h[0];
    for (const v of h) { if (dir >= 0 && v < ref - 0.025) { if (dir > 0) cycles++; dir = -1; ref = v; } else if (dir <= 0 && v > ref + 0.025) { dir = 1; ref = v; } else if ((dir > 0 && v > ref) || (dir < 0 && v < ref)) ref = v; }
    return cycles;
  }
  function shoulderLine(lm) { const sw = Math.max(d2(lm[LS], lm[RS]), 1e-4); return ((lm[LS].y + lm[RS].y) / 2) / sw; }
  const api = { yawOf, bounceCycles, shoulderLine, Tracker, PUNCH, punchNumber, angle3, classifyHead, MOVE_RANK };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Motion = api;
})(typeof window !== 'undefined' ? window : globalThis);
