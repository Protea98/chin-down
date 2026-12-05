/* Chin Down — app: screens, camera, fights */
{
const $ = id => document.getElementById(id);
const now = () => performance.now();
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const D = window.DATA, M = window.Motion;
const fmtClock = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const fmtS = ms => (ms / 1000).toFixed(2) + ' s';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------------- storage ---------------- */
const KEY = 'slipreflex.v2';
const DEF_STATE = () => ({ settings: { stance: 'orthodox', roundLen: '180', voice: 'on', sound: 'on', model: '0', pip: 'on', fig: '3d' },
  def: { unlocked: 1, stars: {}, best: {}, fighter: {} }, cmb: { unlocked: 1, stars: {}, best: {}, fighter: {} } });
function load() {
  let s = null; try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  const d = DEF_STATE(); if (!s) return d;
  s.settings = Object.assign(d.settings, s.settings || {}); s.def = Object.assign(d.def, s.def || {}); s.cmb = Object.assign(d.cmb, s.cmb || {});
  return s;
}
let ST = load();
function save() { try { localStorage.setItem(KEY, JSON.stringify(ST)); } catch (e) {} }

/* ---------------- sound + voice ---------------- */
let AC = null;
function audio() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (AC && AC.state === 'suspended') AC.resume(); }
function tone(f1, f2, dur, type, vol) { if (!AC || ST.settings.sound !== 'on') return; const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime; o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g).connect(AC.destination); o.start(t); o.stop(t + dur); }
function noise(dur, vol, freq) { nz({ dur, vol, type: 'bandpass', f0: freq, f1: freq, q: 1 }); }
/* filtered noise with a moving filter: whooshes, impacts, crowd */
let NB = null;
function nz(o) {
  if (!AC || ST.settings.sound !== 'on') return;
  if (!NB) { const n = AC.sampleRate * 2; NB = AC.createBuffer(1, n, AC.sampleRate); const d = NB.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; }
  const t = AC.currentTime + (o.at || 0), s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = NB; s.loop = true; f.type = o.type || 'bandpass'; f.Q.value = o.q || 1;
  f.frequency.setValueAtTime(o.f0, t); f.frequency.exponentialRampToValueAtTime(o.f1 || o.f0, t + o.dur);
  const atk = o.atk || 0.004;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.vol, t + atk); g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
  s.connect(f).connect(g).connect(AC.destination); s.start(t, Math.random()); s.stop(t + o.dur + 0.05);
}
function thump(f1, f2, dur, vol, at) { if (!AC || ST.settings.sound !== 'on') return; const t = AC.currentTime + (at || 0), o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(AC.destination); o.start(t); o.stop(t + dur); }
/* crowd bed for the length of a round */
let crowd = null;
function crowdOn(on) {
  if (!AC) return;
  if (on && !crowd && ST.settings.sound === 'on') {
    if (!NB) nz({ dur: 0.01, vol: 0.0001, f0: 500 });
    const s = AC.createBufferSource(), f = AC.createBiquadFilter(), f2 = AC.createBiquadFilter(), g = AC.createGain();
    s.buffer = NB; s.loop = true; f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = 0.6; f2.type = 'lowpass'; f2.frequency.value = 1800;
    g.gain.value = 0.0001; g.gain.exponentialRampToValueAtTime(0.06, AC.currentTime + 1.5);
    s.connect(f).connect(f2).connect(g).connect(AC.destination); s.start(); crowd = { s, g };
  } else if (!on && crowd) { const c = crowd; crowd = null; c.g.gain.setTargetAtTime(0.0001, AC.currentTime, 0.3); setTimeout(() => { try { c.s.stop(); } catch (e) {} }, 1500); }
}
function crowdReact(big) { nz({ dur: big ? 1.1 : 0.7, vol: big ? 0.22 : 0.1, type: 'bandpass', f0: 380, f1: 620, q: 2.5, atk: 0.15 }); }
function bellDing(at) { if (!AC || ST.settings.sound !== 'on') return; [[523, 1], [1176, 0.6], [1730, 0.4], [2456, 0.25], [3200, 0.12]].forEach(([fq, v]) => { const t = AC.currentTime + at, o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.value = fq; g.gain.setValueAtTime(0.25 * v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6); o.connect(g).connect(AC.destination); o.start(t); o.stop(t + 1.7); }); }
function chime(notes, vol) { if (!AC || ST.settings.sound !== 'on') return; notes.forEach((f, i) => { const t = AC.currentTime + i * 0.075, o = AC.createOscillator(), o2 = AC.createOscillator(), g = AC.createGain(); o.type = 'triangle'; o2.type = 'sine'; o.frequency.value = f; o2.frequency.value = f * 2; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35); o.connect(g); o2.connect(g); g.connect(AC.destination); o.start(t); o2.start(t); o.stop(t + 0.4); o2.stop(t + 0.4); }); }
function cheer(big) { nz({ dur: big ? 1.4 : 0.9, vol: big ? 0.28 : 0.15, type: 'bandpass', f0: 700, f1: 1100, q: 1.2, atk: 0.12 }); nz({ dur: big ? 1.2 : 0.7, vol: big ? 0.14 : 0.07, type: 'bandpass', f0: 1800, f1: 2400, q: 2, atk: 0.1, at: 0.05 }); }
const sfx = {
  merit: (perfect, fast) => { chime(perfect ? (fast ? [784, 988, 1319] : [784, 1175]) : [659], perfect ? 0.16 : 0.11); cheer(perfect && fast); },
  combo: (fast) => { chime(fast ? [659, 880, 1109, 1319] : [659, 988], 0.15); cheer(true); },
  swoosh: () => nz({ dur: 0.17, vol: 0.5, type: 'bandpass', f0: 500, f1: 2600, q: 0.9, atk: 0.05 }),
  slip: () => { nz({ dur: 0.22, vol: 0.35, type: 'bandpass', f0: 2400, f1: 700, q: 1.2, atk: 0.02 }); crowdReact(false); },
  hit: () => {
    thump(95, 38, 0.32, 1.0);                                                     // body of the punch
    nz({ dur: 0.09, vol: 0.9, type: 'lowpass', f0: 1400, f1: 300, q: 0.7 });      // leather on skin
    nz({ dur: 0.035, vol: 0.6, type: 'highpass', f0: 2500, f1: 2500, q: 0.7 });   // snap
    crowdReact(true);
  },
  block: () => { thump(160, 80, 0.12, 0.6); nz({ dur: 0.07, vol: 0.6, type: 'bandpass', f0: 700, f1: 400, q: 1.5 }); },
  land: () => { thump(120, 60, 0.12, 0.55); nz({ dur: 0.05, vol: 0.5, type: 'bandpass', f0: 1200, f1: 500, q: 1 }); },
  bell: () => { bellDing(0); bellDing(0.28); bellDing(0.56); },
  go: () => tone(880, 880, 0.08, 'square', 0.08),
  good: () => { tone(700, 1050, 0.08, 'triangle', 0.15); setTimeout(() => tone(1050, 1400, 0.1, 'triangle', 0.15), 80); },
  bad: () => { thump(110, 60, 0.25, 0.5); tone(200, 140, 0.25, 'sawtooth', 0.06); },
  tick: () => tone(1500, 1500, 0.04, 'square', 0.05),
  thud: () => { thump(130, 70, 0.14, 0.6); nz({ dur: 0.06, vol: 0.5, type: 'bandpass', f0: 900, f1: 400, q: 1 }); }
};
const buzz = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };
const Plug = n => (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins[n]) || null;
function speak(text, force) {
  if (ST.settings.voice !== 'on' && !force) return;
  const T = Plug('TextToSpeech');
  if (T) { T.speak({ text, lang: 'en-US', rate: 1.15, pitch: 1.0, volume: 1.0, category: 'playback', queueStrategy: 0 }).catch(() => {}); return; }
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.rate = 1.15; u.lang = 'en-US'; speechSynthesis.speak(u); } catch (e) {}
}
let wakeLock = null;
async function keepAwake(on) {
  const K = Plug('KeepAwake');
  try { if (K) { on ? await K.keepAwake() : await K.allowSleep(); return; } } catch (e) {}
  try { if (on && navigator.wakeLock) wakeLock = await navigator.wakeLock.request('screen'); else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; } } catch (e) {}
}

/* ---------------- camera + pose ---------------- */
const tracker = new M.Tracker();
const Cam = { on: false, ready: false, pose: null, stream: null, lm: null, wl: null, t: 0, sendT: 0, fps: 0, n: 0, fpsT: 0, feed: false, err: '' };
async function camStart() {
  if (Cam.on) return true;
  const v = $('vid');
  try {
    Cam.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
  } catch (e) { Cam.err = (e && e.name === 'NotAllowedError') ? 'Camera permission was refused. Allow it in your phone settings and try again.' : 'No camera available (' + (e && e.name || 'error') + ').'; return false; }
  v.srcObject = Cam.stream;
  try { await v.play(); } catch (e) {}
  if (!Cam.pose) {
    Cam.pose = new Pose({ locateFile: f => 'mediapipe/' + f });
    Cam.pose.onResults(onPose);
  }
  Cam.pose.setOptions({ modelComplexity: +ST.settings.model, smoothLandmarks: true, enableSegmentation: false, minDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
  Cam.on = true; poseLoop();
  return true;
}
async function poseLoop() {
  const v = $('vid');
  while (Cam.on) {
    if (v.readyState >= 2 && v.videoWidth) {
      const t0 = now(); Cam.sendT = t0;
      try { await Cam.pose.send({ image: v }); } catch (e) { console.error(e); await sleep(250); }
      // always hand the main thread back (keeps the UI alive), cap at ~40 fps
      await sleep(Math.max(4, 25 - (now() - t0)));
    } else await sleep(30);
  }
}
function onPose(r) {
  Cam.ready = true; Cam.lm = r.poseLandmarks || null; Cam.wl = r.poseWorldLandmarks || null; Cam.t = Cam.sendT;
  Cam.n++; const t = now(); if (t - Cam.fpsT > 1000) { Cam.fps = Cam.n * 1000 / (t - Cam.fpsT); Cam.n = 0; Cam.fpsT = t; }
  if (Cam.lm && Cam.feed && tracker.calib) tracker.push(Cam.t, Cam.lm, Cam.wl);
}
function camStop() {
  Cam.on = false; Cam.feed = false; Cam.ready = false;
  if (Cam.stream) Cam.stream.getTracks().forEach(t => t.stop());
  Cam.stream = null;
}
const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [0, 11], [0, 12]];
function drawCam(ctx, w, h, opts) {
  const v = $('vid'); const o = opts || {};
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
  if (!v.videoWidth) return;
  const vw = v.videoWidth, vh = v.videoHeight, sc = Math.max(w / vw, h / vh), dw = vw * sc, dh = vh * sc, ox = (w - dw) / 2, oy = (h - dh) / 2;
  ctx.save(); ctx.translate(w, 0); ctx.scale(-1, 1); ctx.globalAlpha = o.dim || 0.85; ctx.drawImage(v, ox, oy, dw, dh); ctx.restore(); ctx.globalAlpha = 1;
  const map = { ox, oy, dw, dh };
  const lm = Cam.lm; if (!lm) return map;
  const P = i => ({ x: w - (ox + lm[i].x * dw), y: oy + lm[i].y * dh, v: lm[i].visibility });
  const ok = (...ids) => ids.every(i => lm[i].visibility > 0.4);
  const sw = Math.hypot(P(11).x - P(12).x, P(11).y - P(12).y);
  const col = o.col || 'rgba(245,197,66,';
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // torso as a filled shape
  if (ok(11, 12)) {
    const ls = P(11), rs = P(12), lh = ok(23) ? P(23) : { x: ls.x, y: ls.y + sw * 1.4 }, rh = ok(24) ? P(24) : { x: rs.x, y: rs.y + sw * 1.4 };
    ctx.fillStyle = col + '.16)'; ctx.strokeStyle = col + '.75)'; ctx.lineWidth = Math.max(2, w / 200);
    ctx.beginPath(); ctx.moveTo(ls.x, ls.y); ctx.lineTo(rs.x, rs.y); ctx.lineTo(rh.x, rh.y); ctx.lineTo(lh.x, lh.y); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  // limbs as thick capsules
  for (const [a, b, wd] of [[11, 13, 0.3], [13, 15, 0.24], [12, 14, 0.3], [14, 16, 0.24]]) {
    if (!ok(a, b)) continue; const A = P(a), B = P(b);
    ctx.strokeStyle = col + '.22)'; ctx.lineWidth = Math.max(8, sw * wd); ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke();
    ctx.strokeStyle = col + '.85)'; ctx.lineWidth = Math.max(2, w / 220); ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke();
  }
  // neck + head outline
  if (ok(0, 11, 12)) {
    const n = P(0), mid = { x: (P(11).x + P(12).x) / 2, y: (P(11).y + P(12).y) / 2 };
    ctx.strokeStyle = col + '.22)'; ctx.lineWidth = Math.max(6, sw * 0.18); ctx.beginPath(); ctx.moveTo(mid.x, mid.y); ctx.lineTo(n.x, n.y + sw * 0.25); ctx.stroke();
    ctx.fillStyle = col + '.12)'; ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(n.x, n.y, sw * 0.3, sw * 0.38, 0, 0, 7); ctx.fill(); ctx.stroke();
  }
  // joints + gloves (green at the chin, red when dropped)
  for (const i of [11, 12, 13, 14]) { if (!ok(i)) continue; const p = P(i); ctx.fillStyle = col + '1)'; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(3, sw * 0.05), 0, 7); ctx.fill(); }
  const g = tracker.calib ? tracker.guardNow() : null;
  for (const [i, side] of [[15, 'L'], [16, 'R']]) {
    const p = P(i); if (p.v < 0.4) continue;
    const c2 = g ? (g[side] ? '43,214,123' : '255,59,59') : '255,255,255';
    const gr = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, Math.max(10, sw * 0.22)); gr.addColorStop(0, 'rgba(' + c2 + ',.9)'); gr.addColorStop(0.6, 'rgba(' + c2 + ',.45)'); gr.addColorStop(1, 'rgba(' + c2 + ',0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(10, sw * 0.22), 0, 7); ctx.fill();
  }
  ctx.restore();
  return map;
}

/* ---------------- danger zones, drawn on your own camera picture ---------------- */
function anchorNow() { const f = tracker.last; return f && f.nx != null ? { nx: f.nx, ny: f.ny, sw: f.sw, hx: f.hx, hy: f.hy } : null; }
function drawZones(ctx, w, h, map, t) {
  if (!F) return;
  const list = F.sec === 'def' ? (F.attack ? F.attack.punches : []) : (F.c && F.c.phase === 'counter' ? [F.c.p] : []);
  const live = anchorNow();
  const X = nx => w - (map.ox + nx * map.dw), Y = ny => map.oy + ny * map.dh;
  let p = null; for (const q of list) { if (t >= q.launch - 140 && t <= q.impact + 160) { p = q; break; } }
  if (p && live) {
    const an = p.an || live, ax = X(an.nx), ay = Y(an.ny), sw = an.sw * map.dw;
    const kind = (p.type === 'jab' || p.type === 'cross') ? 's' : (p.type === 'lhook' || p.type === 'rhook') ? 'h' : 'u';
    const prog = clamp((t - p.launch) / (p.impact - p.launch), 0, 1), a = 0.25 + 0.4 * prog;
    const dx = live.hx - an.hx, down = Math.max(0, live.hy - an.hy);
    const safe = kind === 's' ? Math.hypot(dx, down) > 0.24 : kind === 'h' ? down > 0.2 : (Math.abs(dx) > 0.22 && down < 0.3) || (tracker.last && tracker.last.blk);
    ctx.save();
    ctx.fillStyle = 'rgba(255,40,40,' + a + ')'; ctx.strokeStyle = 'rgba(255,60,60,.95)'; ctx.lineWidth = Math.max(3, w / 160);
    if (kind === 's') { ctx.beginPath(); ctx.arc(ax, ay, sw * 0.27, 0, 7); ctx.fill(); ctx.stroke(); }
    else if (kind === 'h') { const y0 = ay - sw * 0.55, y1 = ay + sw * 0.2; ctx.fillRect(0, y0, w, y1 - y0); ctx.beginPath(); ctx.moveTo(0, y1); ctx.lineTo(w, y1); ctx.stroke(); }
    else { const x0 = ax - sw * 0.22; ctx.fillRect(x0, 0, sw * 0.44, h); ctx.strokeRect(x0, -5, sw * 0.44, h + 10); }
    // coached levels: arrow showing the way out
    if (F.lv.cue) {
      const mv = D.bestMove(p.type, F.f.southpaw), dir = { SLIP_L: [-1, 0], SLIP_R: [1, 0], DUCK: [0, 1], ROLL_L: [-0.6, 0.8], ROLL_R: [0.6, 0.8], BLOCK: [0, 0] }[mv];
      ctx.strokeStyle = '#2bd67b'; ctx.fillStyle = '#2bd67b'; ctx.lineWidth = Math.max(5, w / 90); ctx.lineCap = 'round';
      if (dir[0] || dir[1]) {
        const L = sw * 0.75, ex = ax + dir[0] * L, ey = ay + dir[1] * L, ang = Math.atan2(dir[1], dir[0]), hd = sw * 0.2;
        ctx.beginPath(); ctx.moveTo(ax + dir[0] * sw * 0.3, ay + dir[1] * sw * 0.3); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(ex + Math.cos(ang) * hd, ey + Math.sin(ang) * hd); ctx.lineTo(ex + Math.cos(ang + 2.4) * hd, ey + Math.sin(ang + 2.4) * hd); ctx.lineTo(ex + Math.cos(ang - 2.4) * hd, ey + Math.sin(ang - 2.4) * hd); ctx.closePath(); ctx.fill();
      } else { ctx.font = '900 ' + Math.round(sw * 0.22) + 'px system-ui'; ctx.textAlign = 'center'; ctx.fillText('GLOVES UP', ax, ay - sw * 0.6); }
    }
    // your head right now: green the moment you are out of the red
    ctx.strokeStyle = safe ? '#2bd67b' : '#ffffff'; ctx.lineWidth = Math.max(4, w / 110);
    ctx.beginPath(); ctx.ellipse(X(live.nx), Y(live.ny), sw * 0.3, sw * 0.38, 0, 0, 7); ctx.stroke();
    ctx.restore();
  }
  if (F.hitT && t - F.hitT < 450) { ctx.fillStyle = 'rgba(220,0,0,' + 0.55 * (1 - (t - F.hitT) / 450) + ')'; ctx.fillRect(0, 0, w, h); }
}

/* ---------------- input sources ---------------- */
const CamInput = {
  kind: 'cam', lat: 230,
  defend: (a, b, type, best) => type ? tracker.defendZone(type, a, b, best) : tracker.defend(a, b, 110), events: () => tracker.takeEvents(),
  guard: () => tracker.guardNow(), head: () => tracker.headOffset()
};
const TouchInput = {
  kind: 'touch', lat: 60, taps: [], evs: [],
  tap(move) { this.taps.push({ move, t: now() }); if (this.taps.length > 20) this.taps.shift(); },
  defend(a, b) { let m = null; for (const x of this.taps) if (x.t >= a && x.t <= b + 120) m = x; return m ? { move: m.move, rt: m.t - a, guard: true, tracked: true } : { move: 'NONE', rt: null, guard: true, tracked: true }; },
  events() { const e = this.evs; this.evs = []; return e; },
  guard: () => ({ L: true, R: true }),
  head() { const x = this.taps[this.taps.length - 1]; if (!x) return { x: 0, y: 0 }; const k = clamp(1 - (now() - x.t - 300) / 300, 0, 1); const m = { SLIP_L: [-0.4, 0], SLIP_R: [0.4, 0], DUCK: [0, 0.4], ROLL_L: [-0.35, 0.35], ROLL_R: [0.35, 0.35], BLOCK: [0, 0] }[x.move] || [0, 0]; return { x: m[0] * k, y: m[1] * k }; }
};

/* ---------------- orientation: menus portrait, training landscape ---------------- */
const needTilt = () => !window.__noTilt && innerHeight > innerWidth;
function wantLandscape(on) {
  document.body.classList.toggle('land', on);
  const O = Plug('ScreenOrientation');
  if (O) O.lock({ orientation: on ? 'landscape' : 'portrait' }).catch(() => {});
}
wantLandscape(false);

/* ---------------- navigation ---------------- */
let screen = 'home', SEC = 'def', LEVEL = 1, FIGHTER = null, TUT = 0;
function show(id) {
  screen = id;
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id));
  if (id === 'home') renderHome();
  if (id === 'levels') renderLevels();
  if (id === 'guide') renderGuide();
  if (id === 'tutorial') renderTutorial();
  if (id === 'settings') renderSettings();
}
document.addEventListener('click', e => {
  audio();
  const b = e.target.closest('[data-go]'); if (!b) return;
  if (b.dataset.sec) SEC = b.dataset.sec;
  show(b.dataset.go);
});

const unl = sec => ST.creator ? 50 : ST[sec].unlocked;
const fLocked = (f, L) => !ST.creator && f.unlock > L;
function renderHome() { $('pDef').textContent = Math.min(50, unl('def')) + '/50'; $('pCmb').textContent = Math.min(50, unl('cmb')) + '/50'; $('creatorTag').classList.toggle('hidden', !ST.creator); }
/* creator mode: tap the logo 7 times to unlock every level and fighter */
let logoTaps = 0, logoT = 0;
document.querySelector('#home .logo').addEventListener('click', () => {
  const t = Date.now(); logoTaps = t - logoT < 1500 ? logoTaps + 1 : 1; logoT = t;
  if (logoTaps >= 7) { logoTaps = 0; ST.creator = !ST.creator; save(); renderHome(); toast(ST.creator ? 'Creator mode: everything unlocked' : 'Creator mode off'); }
});

const TIERS = {
  def: { 1: 'Levels 1–10 · Coached — the move is called for you', 11: 'Levels 11–20 · Contender — no calls, read the punch', 21: 'Levels 21–30 · Pro', 31: 'Levels 31–40 · Champion', 41: 'Levels 41–50 · Elite — pro reaction speed' },
  cmb: { 1: 'Levels 1–10 · Basics', 11: 'Levels 11–20 · Contender — 3–4 punch combinations', 21: 'Levels 21–30 · Pro — he counters, exact punch types', 31: 'Levels 31–40 · Champion — hand weights optional', 41: 'Levels 41–50 · Elite' }
};
function renderLevels() {
  const P = ST[SEC]; $('lvTitle').textContent = SEC === 'def' ? 'Defence' : 'Combos';
  let h = '';
  for (let L = 1; L <= 50; L++) {
    if (TIERS[SEC][L]) h += '<div class="tierlbl">' + TIERS[SEC][L] + '</div>';
    const st = P.stars[L] || 0, lock = L > unl(SEC);
    h += '<button class="lv' + (lock ? ' lock' : '') + (L === unl(SEC) && !ST.creator ? ' cur' : '') + (st ? ' done' : '') + '" data-l="' + L + '">' + (lock ? '🔒' : L) + '<small>' + '★'.repeat(st) + '</small></button>';
  }
  $('lvGrid').innerHTML = h;
}
$('lvGrid').addEventListener('click', e => {
  const b = e.target.closest('[data-l]'); if (!b) return;
  const L = +b.dataset.l; if (L > unl(SEC)) { toast('Pass level ' + (L - 1) + ' to unlock'); return; }
  LEVEL = L; openPrefight();
});
let toastT = 0;
function toast(t) { const m = $('msg'); m.style.zIndex = 9; flash(t, '', 1400, '#fff'); }

/* ---------------- tutorial ---------------- */
function renderTutorial() {
  $('tutList').innerHTML = D.LESSONS.map(l => '<div class="lesson"><b>' + l.n + '. ' + esc(l.title) + '</b><p>' + esc(l.about) + '</p><div class="row2"><button class="btn main" data-tut="' + l.n + '" data-m="cam">Camera</button><button class="btn" data-tut="' + l.n + '" data-m="touch">Touch</button></div></div>').join('');
}
$('tutList').addEventListener('click', e => {
  const b = e.target.closest('[data-tut]'); if (!b) return; audio();
  TUT = +b.dataset.tut; SEC = 'def'; LEVEL = 1; FIGHTER = D.fighterById('tower');
  if (b.dataset.m === 'cam') openCalib(); else startFight(TouchInput, true);
});

/* ---------------- pre-fight ---------------- */
function openPrefight() {
  TUT = 0;
  const L = LEVEL, P = ST[SEC];
  const saved = P.fighter[L] && D.fighterById(P.fighter[L]);
  FIGHTER = saved && !fLocked(saved, L) ? saved : D.defaultFighter(L);
  $('pfTitle').textContent = 'Level ' + L + ' · ' + (SEC === 'def' ? 'Defence' : 'Combos');
  $('pfFighters').innerHTML = D.FIGHTERS.map(f => {
    const lock = fLocked(f, L);
    return '<button class="fc' + (lock ? ' lock' : '') + (f === FIGHTER ? ' sel' : '') + '" data-f="' + f.id + '"><canvas width="400" height="220"></canvas><b>' + esc(f.name) + (f.southpaw ? ' · L' : '') + '</b><span>' + (lock ? 'Unlocks at level ' + f.unlock : esc(f.style)) + '</span>' +
      '<div class="bars">' + bar('Speed', (f.speed - 0.8) / 0.45) + bar('Volume', (f.volume - 0.7) / 0.75) + bar('Power', (f.power - 0.8) / 0.7) + bar('Tricks', f.feint / 1.6) + '</div></button>';
  }).join('');
  document.querySelectorAll('#pfFighters canvas').forEach((c, i) => drawFighterCard(c, D.FIGHTERS[i]));
  const sel = $('pfFighters').querySelector('.sel'); if (sel) sel.scrollIntoView({ inline: 'center', block: 'nearest' });
  renderSpec(); show('prefight');
}
const bar = (k, v) => '<div>' + k + '<i style="--v:' + Math.round(clamp(v, 0.08, 1) * 100) + '%"></i></div>';
$('pfFighters').addEventListener('click', e => {
  const b = e.target.closest('[data-f]'); if (!b) return;
  const f = D.fighterById(b.dataset.f); if (fLocked(f, LEVEL)) { toast('Unlocks at level ' + f.unlock); return; }
  FIGHTER = f; ST[SEC].fighter[LEVEL] = f.id; save();
  document.querySelectorAll('.fc').forEach(x => x.classList.toggle('sel', x === b)); renderSpec();
});
function renderSpec() {
  const L = LEVEL, f = FIGHTER, rl = +ST.settings.roundLen;
  $('pfAbout').textContent = f.about;
  let rows = [], warn = '';
  if (SEC === 'def') {
    const lv = D.defenceLevel(L, f);
    rows = [['Rounds', lv.rounds + ' × ' + fmtClock(rl * 1000) + ', 1:00 rest'], ['Straight punch lands in', lv.travel + ' ms'], ['Combination speed', (1000 / lv.spacing).toFixed(1) + ' punches a second'], ['Punches per round', '≈ ' + Math.round(lv.perRound * rl / 180)],
      ['Longest combination', lv.maxCombo + ' punches'], ['Feints', lv.feint ? 'Yes' : 'No'], ['Guide', lv.cue ? 'Green half of the screen shows where your head goes' : 'None — read him'],
      ['Hands at chin', lv.guardStrict ? 'Hit if your guard is down' : 'Warning only'], ['Pass mark', 'Defend ' + lv.target + '% and stay on your feet']];
    if (f.southpaw) warn = 'Southpaw: his jab comes from your left. Every slip is mirrored.';
    if (lv.weights) warn = (warn ? warn + '<br>' : '') + '<b>Hand weights: 0.5–1 kg in each hand</b>, held in your guard the whole fight — it builds the shoulder endurance to keep your hands up in the late rounds. Put them down if a shoulder or elbow hurts.';
  } else {
    const lv = D.comboLevel(L, f);
    rows = [['Rounds', lv.rounds + ' × ' + fmtClock(rl * 1000) + ', 1:00 rest'], ['Time per punch', fmtS(lv.perPunch) + ' (4 punches in ' + fmtS(lv.perPunch * 4) + ')'], ['Start within', fmtS(lv.startAllow) + ' of GO'],
      ['Straights', 'Fully extended, elbow ≥ ' + lv.extAngle + '°'], ['Other hand', 'At the chin on every punch'], ['Punch types', lv.strictType ? 'Must match exactly' : 'Right hand order'],
      ['Counters', lv.counter ? 'He fires back — move after you punch' : 'No'], ['Fails allowed', (lv.lives - 1) + ' (out on the ' + lv.lives + 'th)'], ['Pass mark', lv.target + '% of combinations clean']];
    if (lv.weights) warn = '<b>Hand weights: 0.5–1 kg in each hand</b>' + (L >= 41 ? ' for this level.' : ' (optional at this level).') + ' Extend fully but don\'t snap the elbow into a lock. Put them down if a shoulder or elbow hurts.';
  }
  if (rl !== 180) warn = (warn ? warn + '<br>' : '') + 'Practice round length is on — this fight won\'t unlock the next level.';
  $('pfSpec').innerHTML = rows.map(r => '<span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b>').join('');
  $('pfWarn').innerHTML = warn ? '<div class="warn">' + warn + '</div>' : '';
  $('pfTouch').classList.toggle('hidden', SEC !== 'def');
}
$('pfStart').onclick = () => { audio(); openCalib(); };
$('pfTouch').onclick = () => { audio(); startFight(TouchInput, true); };

/* ---------------- calibration ---------------- */
let calib = null;
async function openCalib() {
  show('calib'); wantLandscape(true); $('calGo').classList.add('hidden'); $('calTest').textContent = '';
  $('calStat').textContent = 'Starting camera…'; $('calSub').textContent = '';
  tracker.stance = ST.settings.stance; tracker.calib = null; tracker.calibBuf = []; Cam.feed = false;
  calib = { state: 'cam', t: now(), done: false };
  const ok = await camStart();
  if (!ok) { $('calStat').textContent = 'Camera not available'; $('calSub').textContent = Cam.err; calib.state = 'err'; return; }
  calib.state = 'load'; $('calStat').textContent = 'Loading motion tracking…'; $('calSub').textContent = 'First time takes a few seconds';
}
$('calBack').onclick = () => { calib = null; camStop(); wantLandscape(false); show(TUT ? 'tutorial' : 'prefight'); };
$('calGo').onclick = () => { if (calib) calib.go = now(); };
$('calHelp').onclick = () => { $('setupGuide').classList.remove('hidden'); speak('Stand the phone on its side at chest height. Step back about two metres. Turn side on, guard up, and start bouncing.'); };
$('sgClose').onclick = () => $('setupGuide').classList.add('hidden');
$('sgTut').onclick = () => { $('setupGuide').classList.add('hidden'); calib = null; camStop(); wantLandscape(false); show('tutorial'); };
const STEP_SAY = { view: 'Step into view.', body: 'Step back until I can see your hands and waist.', guard: 'Hands up to your chin.', square: 'Don\'t stand square. Turn side on.', bounce: 'Start bouncing. Stay on your toes.', hold: 'Keep bouncing. Hold your guard.' };
function setStep(id, a, b) {
  $('calStat').textContent = a; $('calSub').textContent = b;
  if (calib && calib.step !== id) { calib.step = id; if (STEP_SAY[id] && now() - (calib.saidT || 0) > 1500) { calib.saidT = now(); speak(STEP_SAY[id]); } }
}
function updateCalib(t) {
  if (!calib) return;
  const c = $('calCanvas'), ctx = c.getContext('2d');
  drawCam(ctx, c.width, c.height);
  // framing guide
  ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.setLineDash([10, 10]); ctx.lineWidth = 3; ctx.strokeRect(c.width * 0.12, c.height * 0.06, c.width * 0.76, c.height * 0.88); ctx.setLineDash([]);
  if (calib.state === 'load' && Cam.ready) calib.state = 'pos';
  if (calib.state === 'pos' && needTilt()) { $('calStat').textContent = 'Turn your phone sideways'; $('calSub').textContent = ''; tracker.calibBuf = []; return; }
  if (calib.state === 'pos') {
    if (!Cam.lm) { setStep('view', 'Step into view', 'Phone on its side at chest height, about 2 m away'); return; }
    if (Cam.lm === calib.lastLm) return; calib.lastLm = Cam.lm;
    // stance history: shoulder line for bounce, shoulder turn for square
    const hist = calib.hist || (calib.hist = []);
    hist.push({ t, y: M.shoulderLine(Cam.lm), yaw: M.yawOf(Cam.wl) }); while (hist.length && t - hist[0].t > 2500) hist.shift();
    const yaws = hist.filter(x => x.yaw != null).map(x => x.yaw).sort((a, b) => a - b), yaw = yaws.length ? yaws[yaws.length >> 1] : 30;
    const bounces = hist.length > 12 ? M.bounceCycles(hist.map(x => x.y)) : 0;
    $('gS2').className = yaw < 6 ? 'bad' : 'ok'; $('gB2').className = bounces >= 2 ? 'ok' : 'bad';
    const r = tracker.calibrateAdd(Cam.lm, Cam.wl);
    if (!r.ok && r.reason === 'body') { setStep('body', 'Step back', 'Head, both hands, elbows and waist must be in the frame'); return; }
    if (!r.ok && r.reason === 'guard') { setStep('guard', 'Hands up to your chin', 'Get in your stance, guard up'); return; }
    if (bounces < 2) { tracker.calibBuf = []; setStep('bounce', 'Start bouncing', 'Light bounces on the balls of your feet — keep it going'); return; }
    if (!r.ok) { setStep('still', 'Stay in your stance', 'Keep bouncing, guard up'); return; }
    setStep('hold', 'Keep bouncing…', 'Guard up, side-on. Locking in your stance');
    ctx.strokeStyle = '#f5c542'; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(c.width / 2, c.height / 2, 60, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * r.progress); ctx.stroke();
    if (r.progress >= 1 && tracker.calibrateFinish()) {
      calib.state = 'ready'; calib.readyT = t; Cam.feed = true; sfx.good(); speak('Good. Keep bouncing. Fight starts in ten seconds.');
      $('calGo').classList.remove('hidden');
    }
  }
  if (calib.state === 'ready') {
    const left = 10000 - (t - calib.readyT);
    $('calStat').textContent = 'Calibrated ✓ — fight in ' + Math.max(0, Math.ceil(left / 1000));
    $('calSub').textContent = SEC === 'cmb' ? 'Test: throw a jab and a cross' : 'Test: slip left and right';
    const ev = tracker.takeEvents(); if (ev.length) { const e = ev[ev.length - 1]; $('calTest').textContent = (D.PUNCH_NAMES[e.num] || 'Punch') + ' · ' + e.angle + '°' + (e.type === 'straight' ? (e.angle >= 145 ? ' ✓ extended' : ' — extend more') : '') + (e.otherGuard ? '' : ' · other hand dropped'); }
    else if (SEC === 'def') { const h = tracker.headOffset(); const mv = M.classifyHead(h.x, h.y, tracker.last); if (mv !== 'NONE') $('calTest').textContent = 'Head: ' + D.MOVE_LABEL[mv]; }
    if (left <= 0 || calib.go) { calib = null; startFight(CamInput, false); }
  }
}

/* ---------------- fight core ---------------- */
let F = null, lastTut = 0, lastInput = 'cam';
const TYPE_MULT = { jab: 0.85, cross: 1, lhook: 1.18, rhook: 1.2, lupper: 1.1, rupper: 1.12 };
function startFight(input, touch) {
  const L = LEVEL, f = FIGHTER;
  const roundMs = TUT ? 60000 : +ST.settings.roundLen * 1000;
  F = { sec: SEC, L, f, input, touch, tut: TUT, practice: !!TUT || touch || roundMs !== 180000, roundMs,
        lv: TUT ? D.tutorialLevel(TUT, f) : SEC === 'def' ? D.defenceLevel(L, f) : D.comboLevel(L, f),
        round: 1, phase: 'count', t0: now(), health: 100, score: 0, quitArm: 0,
        thrown: 0, defended: 0, hits: 0, rts: [], guardFails: 0, feintsBought: 0, perfect: 0,
        attempts: 0, clean: 0, fails: 0, times: [], reasons: {}, attack: null, nextAttack: 0, c: null, roundLog: [] };
  F.lives = F.lv.lives || 0;
  show('none'); setHud(true); keepAwake(true); wantLandscape(true);
  if (input.kind === 'cam') Cam.feed = true;
  if (F.lv.weights && !TUT) setTimeout(() => { if (F && F.phase === 'count') { cue('HAND WEIGHTS IN — 0.5 TO 1 KG'); speak('Hand weights in. Half a kilo to one kilo.'); } }, 1300);
  flash(F.tut ? 'LESSON ' + F.tut : 'ROUND 1', F.sec === 'def' && input.kind === 'cam' ? 'WATCH YOURSELF — GET OUT OF THE RED' : F.f.name.toUpperCase(), 2200); speak(F.sec === 'def' && input.kind === 'cam' ? 'Round one. Watch yourself on the left. Get your head out of the red.' : 'Round one.');
  hud();
}
function setHud(on) {
  $('hud').classList.toggle('on', on); $('quit').classList.toggle('on', on);
  const cam = on && F && F.input.kind === 'cam';
  $('pip').classList.toggle('on', cam); document.body.classList.toggle('camfight', cam);
  $('gchips').classList.toggle('on', cam);
  $('combo').classList.toggle('on', on && F && F.sec === 'cmb');
  if (!on) $('coach').innerHTML = '';
  if (!on) { $('msg').style.opacity = 0; $('sub').style.opacity = 0; $('cue').style.opacity = 0; }
}
let flashT = 0;
function flash(a, b, ms, color) {
  const m = $('msg'), s = $('sub'); m.textContent = a || ''; s.textContent = b || ''; m.style.color = color || '#fff';
  m.style.opacity = 1; s.style.opacity = 1; clearTimeout(flashT);
  if (ms) flashT = setTimeout(() => { m.style.opacity = 0; s.style.opacity = 0; m.style.zIndex = 3; }, ms);
}
let cueT = 0;
function cue(text) { const c = $('cue'); c.textContent = text; c.style.opacity = 1; clearTimeout(cueT); cueT = setTimeout(() => c.style.opacity = 0, 900); }
function hud() {
  if (!F) return;
  $('hRound').textContent = 'R' + F.round; $('hRoundK').textContent = 'OF ' + F.lv.rounds;
  $('hScore').textContent = F.score.toLocaleString();
  $('hHp').style.width = clamp(F.health, 0, 100) + '%';
  if (F.sec === 'cmb') $('cLives').textContent = 'FAILS LEFT ' + '●'.repeat(Math.max(0, F.lives - 1)) + '  ·  CLEAN ' + F.clean + '/' + F.attempts;
}
$('quit').onclick = () => {
  if (!F) return;
  if (now() - F.quitArm < 2500) { endFight(false, 'Stopped'); return; }
  F.quitArm = now(); flash('TAP ✕ AGAIN', 'to stop the fight', 2000);
};

function updateFight(t) {
  if (!F) return;
  if (F.input.kind === 'cam') {
    const g = F.input.guard(); $('gL').className = g.L ? 'ok' : 'bad'; $('gR').className = g.R ? 'ok' : 'bad';
    if (F.phase === 'fight') stanceCoach(t);
  }
  if (F.phase === 'count') {
    if (needTilt()) { F.t0 = t; return; }
    if (t - F.t0 > 1800) { crowdOn(true); F.phase = 'fight'; F.roundEnd = t + F.roundMs; F.nextAttack = t + 1200; sfx.bell(); flash('FIGHT!', '', 700, '#f5c542'); if (F.sec === 'cmb') F.c = { phase: 'reset', until: t + 1200 }; F.input.events(); }
    return;
  }
  if (F.phase === 'fight') {
    const left = F.roundEnd - t;
    $('hClock').textContent = fmtClock(left);
    if (left < 10500 && left > 9500 && !F.said10) { F.said10 = true; speak('Ten seconds'); tone(1800, 1800, 0.06, 'square', 0.08); setTimeout(() => tone(1800, 1800, 0.06, 'square', 0.08), 150); }
    if (F.sec === 'def') updateDefence(t); else updateCombos(t);
    if (F.health <= 0) { endFight(false, 'Knocked out'); return; }
    if (F.sec === 'cmb' && F.lives <= 0) { endFight(false, 'Too many failed combinations'); return; }
    const busy = F.sec === 'def' ? !!F.attack : (F.c && !['reset', 'wait'].includes(F.c.phase));
    if (left <= 0 && !busy) roundOver(t);
  }
}
/* Coach: hands up, don't stand square, keep bouncing — shown live like a sensor, and called out */
function stanceCoach(t) {
  if (t - (F.stT || 0) < 300) return; const dt = F.stT ? t - F.stT : 300; F.stT = t;
  const st = tracker.stanceNow(), g = F.input.guard();
  $('gS').className = st.yaw == null ? '' : st.square ? 'bad' : 'ok';
  $('gB').className = st.flat ? 'bad' : 'ok';
  const busy = F.sec === 'cmb' && F.c && F.c.phase === 'go';          // hands leave the chin while punching
  F.gdFor = (!busy && !(g.L && g.R)) ? (F.gdFor || 0) + dt : 0;
  F.sqFor = st.square ? (F.sqFor || 0) + dt : 0;
  F.flFor = st.flat ? (F.flFor || 0) + dt : 0;
  F.stTicks = (F.stTicks || 0) + 1; if (st.square) F.sqTicks = (F.sqTicks || 0) + 1; if (st.flat) F.flTicks = (F.flTicks || 0) + 1;
  const items = [];
  if (F.gdFor >= 700) items.push(['HANDS UP', 'Hands up']);
  if (F.sqFor >= 1200) items.push(['DON\'T BE SQUARE', 'Don\'t be square']);
  if (F.flFor >= 1800) items.push(['BOUNCE', 'Bounce']);
  $('coach').innerHTML = items.map(i => '<b>' + i[0] + '</b>').join('');
  const key = items.map(i => i[0]).join('|');
  if (items.length && (key !== F.coachKey || t - (F.coachSaid || 0) > 5000)) {
    F.coachSaid = t; speak(items.map(i => i[1]).join('. '));
    if (!F.tut) { F.score = Math.max(0, F.score - 10 * items.length); hud(); }
    for (const i of items) { if (i[0] === 'BOUNCE') F.flatWarn = (F.flatWarn || 0) + 1; else if (i[0] === 'HANDS UP') F.handsWarn = (F.handsWarn || 0) + 1; else F.squareWarn = (F.squareWarn || 0) + 1; }
  }
  F.coachKey = key;
}
function roundOver(t) {
  crowdOn(false);
  sfx.bell(); F.said10 = false;
  F.roundLog.push({ round: F.round, score: F.score });
  if (F.round >= F.lv.rounds) { endFight(true); return; }
  F.phase = 'rest'; F.attack = null; F.health = Math.min(100, F.health + 20);
  speak('End of round ' + F.round + '. Rest one minute.');
  setHud(false); show('rest');
  $('rTitle').textContent = 'END OF ROUND ' + F.round;
  $('rStats').innerHTML = statsHtml().slice(0, 4).join('');
  $('rTip').textContent = D.TIPS[Math.floor(Math.random() * D.TIPS.length)];
  F.restEnd = t + 60000; F.said = {};
}
function updateRest(t) {
  if (!F || F.phase !== 'rest') return;
  const left = F.restEnd - t; $('rClock').textContent = fmtClock(left);
  if (left < 10000 && !F.said.ten) { F.said.ten = true; speak('Ten seconds. Get ready.'); }
  if (left <= 0) nextRound(t);
}
$('rSkip').onclick = () => { if (F) F.restEnd = now(); };
function nextRound(t) {
  F.round++; F.phase = 'count'; F.t0 = t; show('none'); setHud(true);
  if (F.input.kind === 'cam') Cam.feed = true;
  flash('ROUND ' + F.round, '', 1600); speak('Round ' + F.round + '.'); hud();
}

/* ---------------- DEFENCE ---------------- */
function pickType(mix, prev) {
  let tot = 0; for (const k in mix) tot += mix[k];
  for (let tries = 0; tries < 4; tries++) {
    let r = Math.random() * tot, out = 'jab';
    for (const k in mix) { r -= mix[k]; if (r <= 0) { out = k; break; } }
    // same hand twice in a row is rare except for doubled jabs and doubled hooks
    if (!prev || out === prev && (out === 'jab' || out === 'lhook') || handOf(out) !== handOf(prev)) return out;
  }
  return prev === 'jab' ? 'cross' : 'jab';
}
const handOf = ty => (ty === 'jab' || ty === 'lhook' || ty === 'lupper') ? 'lead' : 'rear';
function updateDefence(t) {
  const lv = F.lv, f = F.f;
  // schedule a new attack
  if (!F.attack && t >= F.nextAttack && t < F.roundEnd - 1500) {
    const k = clamp(f.combo[0] + Math.floor(Math.pow(Math.random(), 1.5) * (lv.maxCombo - f.combo[0] + 1)), 1, lv.maxCombo);
    const windup = lv.windup * rnd(0.8, 1.25);
    const A = { start: t, launch0: t + windup, punches: [], feint: null };
    if (Math.random() < lv.feint) { A.feint = { t: t + windup * 0.3, hand: Math.random() < 0.6 ? 'lead' : 'rear', done: false }; A.launch0 += 260; }
    let launch = A.launch0, prev = null;
    const headNow = F.input.head();
    for (let i = 0; i < k; i++) {
      const type = pickType(lv.lesson ? lv.lesson.mix : f.mix, prev); prev = type;
      const travel = lv.travel * TYPE_MULT[type];
      A.punches.push({ type, launch, impact: launch + travel, res: null, cued: false, swooshed: false, aim: null });
      launch += lv.spacing * rnd(0.85, 1.15) * (type === 'jab' ? 0.85 : 1);
    }
    F.attack = A; F.thrown += k;
    const avgK = (f.combo[0] + lv.maxCombo) / 2, perRound = lv.perRound * F.roundMs / 180000;
    const gap = F.roundMs / Math.max(4, perRound / avgK);
    F.nextAttack = A.punches[k - 1].impact + Math.max(lv.tutorial ? 1200 : 350, gap * rnd(0.5, 1.4) - (A.punches[k - 1].impact - t));
  }
  const A = F.attack; if (!A) return;
  // feint: punishing a head movement on a fake
  if (A.feint && !A.feint.done && t > A.feint.t + 330 + F.input.lat) {
    A.feint.done = true;
    const r = F.input.defend(A.feint.t, A.feint.t + 260);
    if (r.move !== 'NONE' && r.move !== 'BLOCK') { F.feintsBought++; F.score = Math.max(0, F.score - 40); flash(F.L <= 10 ? 'FEINT!' : '−40', F.L <= 10 ? 'Don\'t move until he really throws' : '', 700, '#ff8a3d'); }
  }
  A.punches.forEach((p, i) => {
    if (!p.aim && t >= p.launch) { p.aim = F.input.head(); p.an = anchorNow(); }
    if (!p.swooshed && t >= p.launch) { p.swooshed = true; sfx.swoosh(); }
    if (lv.cue && !p.cued) {
      const at = i === 0 ? (lv.cueEarly ? A.start : p.launch - 80) : Math.min(p.launch - 80, A.punches[i - 1].impact - 60);
      if (t >= at) { p.cued = true; const mv = D.bestMove(p.type, f.southpaw); cue((mv === 'BLOCK' ? 'GLOVES UP: ' : 'HEAD: ') + D.MOVE_LABEL[mv]); speak(D.MOVE_SAY[mv]); }
    }
    if (!p.res && t >= p.impact + F.input.lat) resolvePunch(p, t);
  });
  if (A.punches.every(p => p.res && t > p.impact + 700)) F.attack = null;
}
function resolvePunch(p, t) {
  const lv = F.lv, f = F.f;
  const r = F.input.defend(p.launch, p.impact, p.type, D.bestMove(p.type, f.southpaw));
  let score = r.score != null ? r.score : D.scoreDefence(p.type, r.move, f.southpaw);
  const guardDown = !r.guard && r.move !== 'BLOCK';
  const coached = F.L <= 10;
  let out;
  if (guardDown && lv.guardStrict && score > 0) { out = 'hit'; F.guardFails++; }
  else if (score >= 50) out = r.move === 'BLOCK' ? 'block' : 'slip';
  else if (score > 0) out = 'graze';
  else out = 'hit';
  p.res = out;
  const dmgBase = D.DAMAGE[p.type] * lv.power;
  if (out === 'slip' || out === 'block') {
    F.defended++; if (r.rt != null) F.rts.push(r.rt);
    const sp = r.rt == null ? 1 : r.rt < 250 ? 1.5 : r.rt < 350 ? 1.25 : r.rt < 450 ? 1.1 : 1;
    const pts = Math.round(score * sp * (1 + F.L * 0.04));
    F.score += pts; if (score === 100) F.perfect++;
    if (out === 'block') { F.health -= dmgBase * 0.1; sfx.block(); } else sfx.slip();
    sfx.merit(score === 100, r.rt != null && r.rt < 300);
    if (score === 100 && !coached && Math.random() < 0.25) speak(['Nice', 'Good slip', 'Sharp', 'That\'s it'][Math.floor(Math.random() * 4)]);
    buzz(12);
    if (coached) flash(D.MOVE_LABEL[r.move], (r.rt ? Math.round(r.rt) + ' ms · ' : '') + '+' + pts, 650, score === 100 ? '#2bd67b' : '#fff');
    else flash('+' + pts, r.rt ? Math.round(r.rt) + ' ms' : '', 550, score === 100 ? '#2bd67b' : '#fff');
    if (guardDown && !lv.guardStrict) setTimeout(() => flash('HANDS UP', 'Keep your hands by your chin', 800, '#ff8a3d'), 300);
  } else {
    const dmg = out === 'graze' ? dmgBase * 0.5 : dmgBase * (r.guard ? 1 : 1.4);
    F.health -= dmg; F.hits++; F.hitT = t;
    if (out === 'graze') { F.score += Math.round(score * 0.5); flash(coached ? 'GRAZED' : '+' + Math.round(score * 0.5), coached ? 'Better: ' + D.MOVE_LABEL[D.bestMove(p.type, f.southpaw)] : '', 700, '#ff8a3d'); sfx.thud(); }
    else {
      sfx.hit(); buzz([50, 30, 90]);
      let why = '';
      if (guardDown && lv.guardStrict) why = 'Guard was down';
      else if (coached) why = r.move === 'NONE' ? 'Too slow — ' + D.MOVE_LABEL[D.bestMove(p.type, f.southpaw)] : D.MOVE_LABEL[r.move] + ' into a ' + D.PUNCH_LABEL[p.type].toLowerCase();
      else if (guardDown) why = 'Guard was down';
      flash('HIT', why, 800, '#ff3b3b');
    }
  }
  hud();
}

/* ---------------- COMBOS ---------------- */
function updateCombos(t) {
  const c = F.c, lv = F.lv; if (!c) return;
  if (c.phase === 'reset') {
    if (t < c.until) return;
    if (t > F.roundEnd - 2500) { c.phase = 'wait'; return; }
    const combo = D.pickCombo(lv.tiers);
    F.c = { phase: 'call', combo, until: t + 450 + 260 * combo.length, got: [] };
    renderChips(combo, []);
    $('cBar').style.width = '0%';
    speak(combo.map(n => D.PUNCH_SAY[n]).join(', '));
    flash(combo.join(' – '), '', 900, '#f5c542');
    F.input.events();
    return;
  }
  if (c.phase === 'wait') return;
  if (c.phase === 'call') {
    if (t >= c.until) { c.phase = 'go'; c.goT = t; c.deadline = t + lv.startAllow + c.combo.length * lv.perPunch + 500; sfx.go(); flash('GO', '', 400, '#2bd67b'); F.input.events(); }
    return;
  }
  if (c.phase === 'go') {
    for (const e of F.input.events()) if (e.tStart >= c.goT - 150) { c.got.push(e); sfx.land(); }
    renderChips(c.combo, c.got);
    const n = c.combo.length;
    const limit = n * lv.perPunch, el = c.got.length ? t - c.got[0].tStart : 0;
    $('cBar').style.width = clamp(el / limit * 100, 0, 100) + '%';
    const noStart = !c.got.length && t - c.goT > lv.startAllow + F.input.lat;
    if (c.got.length >= n && !c.settle) c.settle = t + 380;
    if ((c.settle && t >= c.settle) || noStart || t > c.deadline) {
      if (c.settle) for (const e of F.input.events()) if (e.tStart >= c.goT - 150) c.got.push(e);
      judgeCombo(t);
    }
    return;
  }
  if (c.phase === 'show') {
    if (t < c.until) return;
    if (lv.counter && Math.random() < lv.counter && t < F.roundEnd - 1500) {
      const type = pickType(F.f.mix, null), tr = lv.counterTravel * TYPE_MULT[type];
      c.phase = 'counter'; c.p = { type, launch: t + 220, impact: t + 220 + tr, res: null, aim: null, swooshed: false };
    } else { c.phase = 'reset'; c.until = t + lv.gap; }
    return;
  }
  if (c.phase === 'counter') {
    const p = c.p;
    if (!p.aim && t >= p.launch) { p.aim = F.input.head(); p.an = anchorNow(); sfx.swoosh(); }
    if (!p.res && t >= p.impact + F.input.lat) {
      const r = F.input.defend(p.launch, p.impact, p.type, D.bestMove(p.type, F.f.southpaw));
      const sc = r.score != null ? r.score : D.scoreDefence(p.type, r.move, F.f.southpaw);
      if (sc >= 50) { p.res = 'slip'; F.score += sc; sfx.slip(); sfx.merit(sc === 100, true); flash('+' + sc, 'Moved off the counter', 600, '#2bd67b'); }
      else { p.res = 'hit'; F.lives--; F.fails++; F.health -= 6; addReason('Caught by the counter — move after you punch'); sfx.hit(); buzz([50, 30, 90]); flash('COUNTERED', 'Move your head after the combo', 900, '#ff3b3b'); }
      hud();
    }
    if (p.res && t > p.impact + 700) { c.phase = 'reset'; c.until = t + lv.gap; }
  }
}
function addReason(r) { F.reasons[r] = (F.reasons[r] || 0) + 1; }
function renderChips(combo, got) {
  const lv = F.lv;
  $('cChips').innerHTML = combo.map((n, i) => {
    const g = got[i]; let cls = '';
    if (g) { const exp = M.PUNCH[n]; const ok = g.role === exp.role && (!lv.strictType || g.type === exp.type) && !(exp.type === 'straight' && g.angle < lv.extAngle) && g.otherGuard; cls = ok ? 'hit' : 'bad'; }
    return '<b class="' + cls + '">' + n + '<small>' + D.PUNCH_NAMES[n] + '</small></b>';
  }).join('');
}
function judgeCombo(t) {
  const c = F.c, lv = F.lv, combo = c.combo, n = combo.length, got = c.got;
  const leadName = ST.settings.stance === 'orthodox' ? 'Right hand' : 'Left hand', rearName = ST.settings.stance === 'orthodox' ? 'Left hand' : 'Right hand';
  let fail = null;
  if (!got.length) fail = 'No punches thrown — start within ' + fmtS(lv.startAllow);
  else if (got[0].tStart - c.goT > lv.startAllow) fail = 'Slow start: ' + Math.round(got[0].tStart - c.goT) + ' ms (limit ' + lv.startAllow + ' ms)';
  if (!fail) for (let i = 0; i < n; i++) {
    const exp = M.PUNCH[combo[i]], g = got[i], nm = D.PUNCH_NAMES[combo[i]];
    if (!g) { fail = 'Only ' + got.length + ' of ' + n + ' punches thrown'; break; }
    if (g.role !== exp.role) { fail = 'Punch ' + (i + 1) + ' should be the ' + nm.toLowerCase() + ' (' + exp.role + ' hand)'; break; }
    if (lv.strictType && g.type !== exp.type) { fail = 'Punch ' + (i + 1) + ': threw a ' + ({ straight: 'straight', hook: 'hook', upper: 'uppercut' }[g.type]) + ', called ' + nm.toLowerCase(); break; }
    if (exp.type === 'straight' && g.angle < lv.extAngle) { fail = nm + ' not fully extended (' + g.angle + '°, need ' + lv.extAngle + '°)'; break; }
    if (!g.otherGuard) { fail = (exp.role === 'lead' ? leadName : rearName) + ' left your chin on the ' + nm.toLowerCase(); break; }
  }
  let total = 0;
  if (!fail && got.length > n) fail = 'Extra punch — throw exactly what is called';
  if (!fail) {
    total = got[n - 1].tEnd - got[0].tStart; const limit = n * lv.perPunch;
    if (total > limit) fail = 'Too slow: ' + n + ' punch' + (n > 1 ? 'es' : '') + ' in ' + fmtS(total) + ' (limit ' + fmtS(limit) + ')';
  }
  if (!fail) { const g = F.input.guard(); if (!(g.L && g.R)) fail = 'Hands not back at your chin after the combo'; }
  F.attempts++;
  if (fail) {
    F.fails++; F.lives--; addReason(faultName(fail));
    c.result = 'fail'; sfx.bad(); buzz(120); flash('FAIL', fail, 1500, '#ff3b3b'); speak(shortFail(fail));
  } else {
    const limit = n * lv.perPunch, pts = Math.round(100 * n * Math.sqrt(limit / Math.max(total, 1)) * (1 + F.L * 0.04));
    F.clean++; F.score += pts; F.times.push(total / n);
    c.result = 'pass'; sfx.combo(total < limit * 0.7); flash(fmtS(total), '+' + pts, 1100, '#2bd67b'); speak(total < limit * 0.7 ? 'Sharp' : 'Good');
  }
  c.phase = 'show'; c.until = t + (fail ? 1700 : 1100);
  hud();
}
function faultName(f) {
  if (/extended/.test(f)) return 'Straight punches not fully extended';
  if (/chin on/.test(f)) return 'Other hand left the chin while punching';
  if (/not back/.test(f)) return 'Hands not back to guard after the combo';
  if (/Slow start|No punches/.test(f)) return 'Slow to start after GO';
  if (/Too slow/.test(f)) return 'Combination too slow for this level';
  if (/Extra/.test(f)) return 'Extra punches thrown';
  if (/Only/.test(f)) return 'Didn\'t finish the combination';
  return 'Wrong punch or wrong hand';
}
function shortFail(f) {
  if (/extended/.test(f)) return 'Extend';
  if (/chin/.test(f)) return 'Hands up';
  if (/slow|Slow/.test(f)) return 'Too slow';
  if (/Extra|should|threw/.test(f)) return 'Wrong punch';
  return 'Again';
}

/* ---------------- results ---------------- */
function statsHtml() {
  const s = (v, k) => '<div class="stat"><div class="v">' + v + '</div><div class="k">' + k + '</div></div>';
  if (F.sec === 'def') {
    const pct = F.thrown ? Math.round(F.defended / Math.max(1, resolvedCount()) * 100) : 0;
    const avg = F.rts.length ? Math.round(F.rts.reduce((a, b) => a + b, 0) / F.rts.length) : 0;
    return [s(pct + '%', 'DEFENDED'), s(F.score.toLocaleString(), 'POINTS'), s(avg ? avg + ' ms' : '–', 'AVG REACTION'), s(F.hits, 'HITS TAKEN'), s(F.perfect, 'PERFECT MOVES'), s(F.guardFails, 'GUARD DOWN')];
  }
  const pct = F.attempts ? Math.round(F.clean / F.attempts * 100) : 0;
  const avg = F.times.length ? F.times.reduce((a, b) => a + b, 0) / F.times.length : 0;
  return [s(pct + '%', 'CLEAN COMBOS'), s(F.score.toLocaleString(), 'POINTS'), s(F.clean + '/' + F.attempts, 'CLEAN / THROWN'), s(avg ? Math.round(avg) + ' ms' : '–', 'PER PUNCH'), s(F.fails, 'FAILS'), s(Math.round(F.health) + '%', 'HEALTH')];
}
function resolvedCount() { let n = F.defended + F.hits; return n || F.thrown; }
function endFight(completed, why) {
  const f = F; if (!f) return;
  crowdOn(false); F.phase = 'done'; Cam.feed = false; setHud(false); keepAwake(false); wantLandscape(false);
  if (f.input.kind === 'cam') camStop();
  let pct, pass;
  if (f.sec === 'def') { pct = Math.round(f.defended / Math.max(1, resolvedCount()) * 100); pass = completed && f.health > 0 && pct >= f.lv.target; }
  else { pct = f.attempts ? Math.round(f.clean / f.attempts * 100) : 0; pass = completed && f.lives > 0 && pct >= f.lv.target && f.attempts >= 3; }
  let stars = 0;
  if (pass) { stars = 1; if (pct >= f.lv.target + 5 && f.health >= 50) stars = 2; if (pct >= f.lv.target + 12 && f.health >= 70) stars = 3; }
  const P = ST[f.sec]; let unlockedNew = false;
  if (pass && !f.practice) {
    P.stars[f.L] = Math.max(P.stars[f.L] || 0, stars); P.best[f.L] = Math.max(P.best[f.L] || 0, f.score);
    if (f.L + 1 > P.unlocked && f.L < 50) { P.unlocked = f.L + 1; unlockedNew = true; } save();
  }
  $('resV').textContent = pass ? (f.practice ? 'PRACTICE DONE' : 'PASSED') : (why === 'Knocked out' ? 'KNOCKED OUT' : why === 'Stopped' ? 'STOPPED' : 'FAILED');
  $('resV').className = 'verdict ' + (pass ? 'pass' : 'fail');
  $('resStars').textContent = pass ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : '';
  $('resLine').textContent = 'Level ' + f.L + ' · ' + (f.sec === 'def' ? 'Defence' : 'Combos') + ' vs ' + f.f.name + (f.practice ? ' · practice — doesn\'t count' : '') + (unlockedNew ? ' · Level ' + (f.L + 1) + ' unlocked' : '');
  $('resStats').innerHTML = statsHtml().join('');
  const why2 = [];
  if (!pass) {
    if (why && why !== 'Stopped') why2.push(why);
    if (f.sec === 'def' && pct < f.lv.target) why2.push('Defended ' + pct + '% — needed ' + f.lv.target + '%');
    if (f.sec === 'cmb' && pct < f.lv.target) why2.push('Clean combos ' + pct + '% — needed ' + f.lv.target + '%');
    if (f.sec === 'def' && f.guardFails) why2.push('Got caught ' + f.guardFails + '× with the guard down');
    if (f.feintsBought) why2.push('Bought ' + f.feintsBought + ' feint' + (f.feintsBought > 1 ? 's' : ''));
  }
  if (f.stTicks > 10) {
    const sq = Math.round((f.sqTicks || 0) / f.stTicks * 100), fl = Math.round((f.flTicks || 0) / f.stTicks * 100);
    if (f.handsWarn) why2.push('Hands dropped from the chin ' + f.handsWarn + '×');
    if (sq >= 15) why2.push('Stood square ' + sq + '% of the time — turn the lead shoulder toward him');
    if (fl >= 15) why2.push('Flat-footed ' + fl + '% of the time — keep bouncing on your toes');
  }
  const top = Object.entries(f.reasons).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => k + ' (' + v + '×)');
  const list = why2.concat(top.length ? ['Most common faults:'] : [], top);
  $('resWhy').innerHTML = list.length ? '<ul>' + list.map(x => x === 'Most common faults:' ? '</ul><b>' + x + '</b><ul>' : '<li>' + esc(x) + '</li>').join('') + '</ul>' : '<b>Clean fight.</b> ' + esc(D.TIPS[f.L % D.TIPS.length]);
  $('resNext').classList.toggle('hidden', !((pass || ST.creator) && f.L < 50 && unl(f.sec) > f.L) && !(f.tut && f.tut < D.LESSONS.length));
  if (f.tut) { $('resV').textContent = 'LESSON ' + f.tut + ' DONE'; $('resV').className = 'verdict pass'; $('resStars').textContent = ''; $('resLine').textContent = D.LESSONS[f.tut - 1].title + ' · tutorial'; $('resNext').textContent = 'Next lesson'; } else $('resNext').textContent = 'Next level';
  speak(pass ? 'Level passed.' : (why === 'Knocked out' ? 'Knocked out.' : 'Level failed.'));
  LEVEL = f.L; lastTut = f.tut || 0; lastInput = f.input.kind; F = null; show('result');
}
$('resRetry').onclick = () => { if (lastTut) { TUT = lastTut; startTut(); } else openPrefight(); };
$('resNext').onclick = () => { if (lastTut) { TUT = lastTut + 1; startTut(); return; } LEVEL = Math.min(50, LEVEL + 1); openPrefight(); };
function startTut() { SEC = 'def'; LEVEL = 1; FIGHTER = D.fighterById('tower'); if (lastInput === 'cam') openCalib(); else startFight(TouchInput, true); }

/* ---------------- drawing ---------------- */
const cv = $('stage'), ctx = cv.getContext('2d'), ctxMain = ctx;
let W, H, SC, TY = 0.47, FY = 0.4;
function fitCalCanvas() { const c = $('calCanvas'); if (!c) return; const land = innerWidth > innerHeight; const w = land ? 640 : 480, h = land ? 480 : 640; if (c.width !== w) { c.width = w; c.height = h; } }
function resize() { const d = Math.min(window.devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; cv.style.width = W + 'px'; cv.style.height = H + 'px'; ctx.setTransform(d, 0, 0, d, 0, 0); SC = W > H ? Math.min(H * 0.95, W * 0.55) : Math.min(W * 1.05, H * 0.6); TY = W > H ? 0.46 : 0.42; FY = W > H ? 0.37 : 0.31; fitCalCanvas(); }
const fxc = $('fx'), fctx = fxc.getContext('2d');
let F3D = null;
function resizeFx() { const d = Math.min(window.devicePixelRatio || 1, 2); fxc.width = W * d; fxc.height = H * d; fxc.style.width = W + 'px'; fxc.style.height = H + 'px'; fctx.setTransform(d, 0, 0, d, 0, 0); if (F3D) F3D.resize(W, H); }
addEventListener('resize', () => { resize(); resizeFx(); }); resize(); resizeFx();
import(new URL('js/fighter3d.js', document.baseURI).href).then(m => { try { F3D = m.createFighter3D($('gl')); F3D.resize(W, H); } catch (e) { console.error(e); F3D = null; } }).catch(e => console.error(e));
const use3d = () => !!F3D && ST.settings.fig !== '2d';

const { ringBg, glove, drawFighter, shade } = window.ART;

function restGloves(cx, cy, s, southpaw) {
  const side = southpaw ? -1 : 1, r0 = s * 0.075;
  return { lead: { x: cx + side * s * 0.11, y: cy + s * 0.1, r: r0 }, rear: { x: cx - side * s * 0.1, y: cy + s * 0.05, r: r0 } };
}
/* position of a punching glove. e: 0..1 approach; side: screen side of the hand (+1 right) */
function punchGlove(type, rest, tgt, e, s, side, maxR) {
  const k = 1 - Math.pow(1 - e, 2.2);
  let x, y;
  if (type === 'jab' || type === 'cross') { x = lerp(rest.x, tgt.x, k); y = lerp(rest.y, tgt.y, k); }
  else if (type === 'lhook' || type === 'rhook') { x = lerp(rest.x, tgt.x, k) + Math.sin(Math.PI * k) * s * 0.42 * side; y = lerp(rest.y, tgt.y, k) - Math.sin(Math.PI * k) * s * 0.05; }
  else { x = lerp(rest.x, tgt.x, k); y = lerp(rest.y + s * 0.25, tgt.y, k) + Math.sin(Math.PI * k) * s * 0.2; }
  return { x, y, r: lerp(rest.r, maxR || s * 0.3, Math.pow(e, 2.1)) };
}
/* Footwork: every style moves differently — circling, stepping in to punch, stepping out after. */
const FOOT = {
  tower: { range: 0.45, step: [700, 1400], inOut: 0.06, bounce: 0.8, dip: 0 },
  slugger: { range: 0.33, step: [900, 1700], inOut: 0.05, bounce: 0.7, dip: 0 },
  dancer: { range: 1.00, step: [350, 800], inOut: 0.1, bounce: 1.5, dip: 0 },
  swarm: { range: 0.65, step: [400, 900], inOut: 0.14, bounce: 1.3, dip: 0.3 },
  hookartist: { range: 0.72, step: [500, 1000], inOut: 0.09, bounce: 1.1, dip: 0.2 },
  peekaboo: { range: 0.78, step: [350, 750], inOut: 0.12, bounce: 1.2, dip: 0.9 },
  shell: { range: 0.52, step: [600, 1200], inOut: 0.07, bounce: 0.9, dip: 0.2, lean: 1 },
  surgeon: { range: 1.00, step: [350, 800], inOut: 0.1, bounce: 1.3, dip: 0.3 },
  d: { range: 0.65, step: [500, 1000], inOut: 0.08, bounce: 1, dip: 0 }
};
function footwork(t) {
  const st = FOOT[F.f.id] || FOOT.d;
  let m = F.mv;
  if (!m) m = F.mv = { x: 0, z: 1, tx: 0, tz: 1, next: 0, lt: t, dip: 0, tdip: 0, lean: 0, hsx: 0, ths: 0 };
  const dt = Math.min(50, t - m.lt); m.lt = t;
  const A = F.sec === 'def' ? F.attack : (F.c && F.c.phase === 'counter' ? { start: F.c.p.launch - 150, punches: [F.c.p] } : null);
  if (A && t >= A.start - 120) {                       // step in to throw, centred on you
    m.tx = m.x * 0.4; m.tz = 1 + st.inOut * 1.4; m.tdip = 0;
    const last = A.punches[A.punches.length - 1];
    if (t > last.impact + 120) { m.tz = 1 - st.inOut; m.tx = (Math.random() - 0.5) * st.range * 2; m.next = t + 300; }
  } else if (t >= m.next) {                             // pick the next step
    const step = st.step[0] + Math.random() * (st.step[1] - st.step[0]);
    m.next = t + step;
    m.tx = clamp(m.x + (Math.random() - 0.5) * st.range * 1.4, -st.range, st.range);
    m.tz = 1 + (Math.random() - 0.5) * st.inOut * 1.6;
    m.tdip = Math.random() < st.dip ? (Math.random() < 0.5 ? 1 : 0.5) : 0;
    m.ths = Math.random() < 0.35 + st.dip * 0.5 ? (Math.random() < 0.5 ? -1 : 1) : 0;
  }
  const k = 1 - Math.exp(-dt / 90);                   // quick, light steps
  m.x += (m.tx - m.x) * k; m.z += (m.tz - m.z) * k;
  m.dip += (m.tdip - m.dip) * (1 - Math.exp(-dt / 120)); if (Math.abs(m.dip - m.tdip) < 0.05) m.tdip = 0;
  m.hsx += (m.ths - m.hsx) * (1 - Math.exp(-dt / 110)); if (Math.abs(m.hsx - m.ths) < 0.05) m.ths = 0;
  m.lean = st.lean ? Math.sin(t / 600) * 0.6 : 0;
  return m;
}
function renderFight(t) {
  const f = F.f, look = f.look;
  ctx.save();
  if (F.hitT && t - F.hitT < 300) { const k = (1 - (t - F.hitT) / 300) * SC * 0.05; ctx.translate((Math.random() - 0.5) * k, (Math.random() - 0.5) * k); }
  // your head, smoothed so tracking jitter doesn't shake the picture
  // the fighter never follows you; your camera panel on the left is where you watch yourself
  const head = { x: 0, y: 0 }, K = 0, off = { x: 0, y: 0 };
  const camSide = F.input.kind === 'cam' && W > H, FXc = camSide ? W * 0.72 : W / 2;
  ringBg(ctx, W, H, { x: 0, y: 0 }, t);
  const mv = footwork(t);
  const s = SC * look.h * mv.z;
  const bob = Math.abs(Math.sin(t / 230 * (FOOT[f.id] || FOOT.d).bounce)) * SC * 0.022;
  const cx = FXc + mv.x * Math.min(W, SC * 1.6) * (camSide ? 0.24 : 0.42);
  let cy = H * FY + off.y + bob - (look.h - 1) * SC * 0.2 + (mv.z - 1) * SC * 0.12 + mv.dip * SC * 0.08;
  let crouch = f.id === 'peekaboo' ? SC * 0.04 : 0, tell = false;
  const gl = restGloves(cx, cy + crouch, s, f.southpaw);
  const side = f.southpaw ? -1 : 1;
  let front = null;
  const shake = F.hitT && t - F.hitT < 300 ? (1 - (t - F.hitT) / 300) * SC * 0.04 : 0;
  const punches = [];
  if (F.sec === 'def' && F.attack) {
    const A = F.attack;
    if (t < A.launch0) { const k = clamp((t - A.start) / (A.launch0 - A.start), 0, 1); crouch += Math.sin(k * Math.PI) * SC * 0.03; tell = true; }
    if (A.feint && t > A.feint.t && t < A.feint.t + 240) { const k = Math.sin((t - A.feint.t) / 240 * Math.PI) * 0.2; const g = gl[A.feint.hand]; const tg = { x: FXc, y: H * TY }; gl[A.feint.hand] = { x: lerp(g.x, tg.x, k), y: lerp(g.y, tg.y, k), r: lerp(g.r, SC * 0.5, k * k * 2) }; }
    punches.push(...A.punches);
  }
  if (F.sec === 'cmb' && F.c && F.c.phase === 'counter') punches.push(F.c.p);
  // glove size at impact: modest at low levels, fills the screen only at the top levels
  const gMax = SC * lerp(0.16, 0.42, Math.pow((F.L - 1) / 49, 1.3));
  // coached levels: half-screen guide showing where to move your HEAD
  if (F.sec === 'def' && F.lv.cue && F.input.kind !== 'cam') for (const p of punches) {
    const from = p === (F.attack && F.attack.punches[0]) && F.lv.cueEarly ? F.attack.start : p.launch - 120;
    if (t >= from && t <= p.impact + 150) { headGuide(D.bestMove(p.type, f.southpaw), clamp((t - from) / 120, 0, 1)); break; }
  }
  const trails = [];
  for (const p of punches) {
    if (t < p.launch) continue;
    const hand = handOf(p.type), aim = head;
    // aimed where your head was at launch, drawn relative to where it is now
    const sideOff = (p.type === 'jab' || p.type === 'cross' ? 0.08 : 0.15) * SC * (handOf(p.type) === 'lead' ? side : -side);
    const tgt = { x: FXc + sideOff + (aim.x - head.x) * K, y: H * TY + (aim.y - head.y) * K };
    const dur = p.impact - p.launch; let e = (t - p.launch) / dur;
    const rest = gl[hand]; let g;
    const hside = hand === 'lead' ? side : -side;
    if (e <= 1) g = punchGlove(p.type, rest, tgt, e, SC, hside, gMax);
    else {
      const after = t - p.impact;
      if (p.res === 'slip' || p.res === 'block') {   // carries on past you
        const k = clamp(after / 140, 0, 1); const g1 = punchGlove(p.type, rest, tgt, 1, SC, hside, gMax);
        g = after < 140 ? { x: g1.x + (g1.x - FXc) * k * 0.6, y: g1.y, r: g1.r * (1 + k * 0.2) } : null;
        if (!g) { const k2 = clamp((after - 140) / 160, 0, 1); g = punchGlove(p.type, rest, tgt, 1 - k2, SC, hside, gMax); g.r = lerp(SC * 0.075, rest.r, k2); }
      } else { const k2 = clamp((after - 110) / 170, 0, 1); g = punchGlove(p.type, rest, tgt, 1 - k2, SC, hside, gMax); }
    }
    if (e > 0.05 && e < 1) trails.push({ type: p.type, rest, tgt, e, hside });
    if (e < 2.5) { gl[hand] = g; front = hand; }
  }
  // your punches landing on him (combo section)
  let snap = 0;
  if (F.sec === 'cmb' && F.c && F.c.got) { const last = F.c.got[F.c.got.length - 1]; if (last) { const a = t - last.tPeak; if (a < 260 && a > -40) snap = (1 - a / 260); } }
  // speed blur behind a punch in flight
  for (const tr of trails) for (let i = 1; i <= 3; i++) {
    const g = punchGlove(tr.type, tr.rest, tr.tgt, Math.max(0, tr.e - i * 0.09), SC, tr.hside, gMax);
    ctx.globalAlpha = 0.16 - i * 0.04; ctx.fillStyle = f.look.glove; ctx.beginPath(); ctx.arc(g.x, g.y, g.r, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
  }
  // body mechanics: load, rotate through the punch, head off the centre line, recover
  let tw = 0, ln = (mv.tx - mv.x) * 0.9 + mv.lean * 0.4, bhx = mv.hsx * 0.05, bhy = 0;
  const MAG = { jab: 0.45, cross: 0.95, lhook: 0.9, rhook: 1, lupper: 0.6, rupper: 0.8 };
  for (const p of punches) {
    const d = p.impact - p.launch, e = (t - p.launch) / d;
    let prof = 0;
    if (e > -0.6 && e < 0) prof = -0.3 * (e + 0.6) / 0.6;            // load the opposite way
    else if (e >= 0 && e <= 1) prof = Math.sin(e * Math.PI / 2);
    else if (e > 1) prof = Math.max(0, 1 - (e - 1) * 2.5);
    const lead = handOf(p.type) === 'lead', dir = lead ? 1 : -1;
    tw += dir * MAG[p.type] * prof;
    if (p.type === 'lhook' || p.type === 'rhook') ln += (lead ? -side : side) * 0.6 * prof;
    if ((p.type === 'lupper' || p.type === 'rupper') && e < 0.4) bhy += 0.035 * Math.sin(Math.max(0, e + 0.6) / 1.0 * Math.PI);
    bhx += (lead ? -side : side) * 0.025 * Math.max(0, prof);
  }
  if (tell) { tw -= 0.15; bhy += 0.01; }
  // idle life: breathing, gloves pumping, a lead hand that paws
  const ph = t / 170;
  gl.lead.y += Math.sin(ph) * s * 0.012; gl.rear.y += Math.sin(ph + 1.7) * s * 0.01;
  gl.lead.x += Math.sin(t / 410) * s * 0.012 * side;
  const FS = { cx: cx + (Math.random() - 0.5) * shake, cy: cy - snap * SC * 0.03, s, look, southpaw: f.southpaw, crouch, tell, gloves: gl, front,
    twist: clamp(tw, -1, 1), lean: clamp(ln, -1.2, 1.2), hx: clamp(bhx, -0.08, 0.08), hy: bhy, breath: Math.sin(t / 900) };
  const three = use3d();
  if (three) { try { F3D.render(FS); } catch (e) { console.error(e); F3D = null; } } else drawFighter(ctx, FS);
  $('gl').classList.toggle('on', three); $('fx').classList.toggle('on', three);
  if (three) fctx.clearRect(0, 0, W, H);
  {
  const ctx = three ? fctx : ctxMain;
  if (snap > 0) { ctx.fillStyle = 'rgba(255,220,120,' + snap * 0.5 + ')'; ctx.beginPath(); ctx.arc(cx, cy - SC * 0.02, SC * 0.12 * (1.5 - snap), 0, 7); ctx.fill(); }
  // hit flash + low health vignette
  if (F.hitT && t - F.hitT < 520) {
    const k = 1 - (t - F.hitT) / 520;
    ctx.fillStyle = 'rgba(200,0,0,' + (0.38 * k) + ')'; ctx.fillRect(0, 0, W, H);
    const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.15, W / 2, H / 2, Math.max(W, H) * 0.7);
    v.addColorStop(0, 'rgba(255,40,40,0)'); v.addColorStop(1, 'rgba(120,0,0,' + (0.75 * k) + ')'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    if (t - F.hitT < 90) { ctx.fillStyle = 'rgba(255,255,255,' + (0.35 * (1 - (t - F.hitT) / 90)) + ')'; ctx.fillRect(0, 0, W, H); }
  }
  if (F.health < 30) { const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75); v.addColorStop(0, 'rgba(255,0,0,0)'); v.addColorStop(1, 'rgba(255,0,0,' + (0.2 + Math.sin(t / 200) * 0.06) + ')'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H); }
  if (F.touch) { ctx.fillStyle = 'rgba(255,255,255,.07)'; ctx.font = '800 12px system-ui'; ctx.textAlign = 'center'; ctx.fillText('◀ SLIP', W / 6, H - 30); ctx.fillText('SLIP ▶', W * 5 / 6, H - 30); ctx.fillText('▼ BOB', W / 2, H - 30); ctx.fillText('▲ BLOCK', W / 2, H * 0.2); }
  }
  ctx.restore();
}
function headGuide(move, a) {
  const red = 'rgba(255,59,59,' + 0.28 * a + ')', grn = 'rgba(43,214,123,' + 0.32 * a + ')';
  const band = H * 0.36;
  ctx.save();
  if (move === 'SLIP_L' || move === 'SLIP_R') {
    const safeRight = move === 'SLIP_R';
    ctx.fillStyle = safeRight ? red : grn; ctx.fillRect(0, 0, W / 2, H);
    ctx.fillStyle = safeRight ? grn : red; ctx.fillRect(W / 2, 0, W / 2, H);
  } else if (move === 'DUCK' || move === 'ROLL_L' || move === 'ROLL_R') {
    ctx.fillStyle = red; ctx.fillRect(0, 0, W, H - band);
    ctx.fillStyle = grn;
    if (move === 'DUCK') ctx.fillRect(0, H - band, W, band);
    else ctx.fillRect(move === 'ROLL_R' ? W / 2 : 0, H - band, W / 2, band);
  } else { ctx.fillStyle = 'rgba(245,197,66,' + 0.22 * a + ')'; ctx.fillRect(0, 0, W, H); }
  ctx.strokeStyle = 'rgba(255,255,255,' + 0.35 * a + ')'; ctx.lineWidth = 2;
  ctx.beginPath(); if (move.startsWith('SLIP')) { ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); } else if (move !== 'BLOCK') { ctx.moveTo(0, H - band); ctx.lineTo(W, H - band); } ctx.stroke();
  // big arrow pointing where the head goes
  const arrow = { SLIP_L: [-1, 0], SLIP_R: [1, 0], DUCK: [0, 1], ROLL_L: [-0.7, 0.7], ROLL_R: [0.7, 0.7], BLOCK: [0, 0] }[move];
  if (arrow[0] || arrow[1]) {
    const cx = W / 2, cy = H * TY, L = SC * 0.3;
    ctx.strokeStyle = 'rgba(255,255,255,' + 0.85 * a + ')'; ctx.lineWidth = 8; ctx.lineCap = 'round';
    const ex = cx + arrow[0] * L, ey = cy + arrow[1] * L;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ex, ey); ctx.stroke();
    const ang = Math.atan2(arrow[1], arrow[0]);
    ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex - Math.cos(ang - 0.5) * 26, ey - Math.sin(ang - 0.5) * 26);
    ctx.moveTo(ex, ey); ctx.lineTo(ex - Math.cos(ang + 0.5) * 26, ey - Math.sin(ang + 0.5) * 26); ctx.stroke();
  }
  ctx.restore();
}
function drawFighterCard(c, f) {
  const x = c.getContext('2d'), w = c.width, h = c.height;
  ringBg(x, w, h, { x: 0, y: 0 });
  const s = h * 1.05 * f.look.h; const cx = w / 2, cy = h * 0.42;
  drawFighter(x, { cx, cy, s, look: f.look, southpaw: f.southpaw, crouch: f.id === 'peekaboo' ? s * 0.05 : 0, gloves: restGloves(cx, cy + (f.id === 'peekaboo' ? s * 0.05 : 0), s, f.southpaw), front: null });
}
function render(t) {
  if (screen === 'calib') { updateCalib(t); return; }
  if (F && (F.phase === 'fight' || F.phase === 'count')) {
    renderFight(t);
    if (F.input.kind === 'cam') {
      const p = $('pip'), d = Math.min(window.devicePixelRatio || 1, 2), pw = Math.round(p.clientWidth * d), ph = Math.round(p.clientHeight * d);
      if (pw && (p.width !== pw || p.height !== ph)) { p.width = pw; p.height = ph; }
      const px = p.getContext('2d'); const map = drawCam(px, p.width, p.height, { dim: 0.95 });
      if (map) drawZones(px, p.width, p.height, map, t);
    }
  } else if (!F || F.phase !== 'rest') { ringBg(ctx, W, H, { x: 0, y: 0 }); }
  if (!(F && (F.phase === 'fight' || F.phase === 'count'))) { $('gl').classList.remove('on'); $('fx').classList.remove('on'); }
}
function frame() { const t = now(); try { updateFight(t); updateRest(t); render(t); } catch (e) { console.error(e); } requestAnimationFrame(frame); }
requestAnimationFrame(frame);

/* touch practice input */
cv.addEventListener('pointerdown', e => {
  audio(); if (!F || !F.touch || F.phase !== 'fight') return;
  const x = e.clientX / W, y = e.clientY / H;
  TouchInput.tap(x < 1 / 3 ? 'SLIP_L' : x > 2 / 3 ? 'SLIP_R' : y > 0.55 ? 'DUCK' : 'BLOCK');
});
addEventListener('keydown', e => { if (!F || !F.touch) return; const m = { ArrowLeft: 'SLIP_L', ArrowRight: 'SLIP_R', ArrowDown: 'DUCK', ArrowUp: 'BLOCK', q: 'ROLL_L', e: 'ROLL_R' }[e.key]; if (m) TouchInput.tap(m); });

/* ---------------- guide + settings ---------------- */
let gTab = 'setup';
function renderGuide() {
  $('gTabs').innerHTML = D.GUIDE.map(g => '<button data-t="' + g.id + '" class="' + (g.id === gTab ? 'on' : '') + '">' + g.title + '</button>').join('');
  $('gBody').innerHTML = D.GUIDE.find(g => g.id === gTab).html;
}
$('gTabs').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b) return; gTab = b.dataset.t; renderGuide(); });
function renderSettings() { document.querySelectorAll('[data-set]').forEach(seg => { const k = seg.dataset.set; seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === String(ST.settings[k]))); }); }
document.querySelectorAll('[data-set]').forEach(seg => seg.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; ST.settings[seg.dataset.set] = b.dataset.v; save(); renderSettings();
  if (seg.dataset.set === 'voice' && b.dataset.v === 'on') speak('Voice coach on', true);
}));
$('resetProg').onclick = () => {
  const b = $('resetProg');
  if (b.dataset.arm) { const s = ST.settings; ST = DEF_STATE(); ST.settings = s; save(); b.textContent = 'Progress reset'; delete b.dataset.arm; return; }
  b.dataset.arm = '1'; b.textContent = 'Tap again to reset everything'; setTimeout(() => { delete b.dataset.arm; b.textContent = 'Reset progress'; }, 3000);
};

/* Android back button */
const AppP = Plug('App');
if (AppP) AppP.addListener('backButton', () => {
  if (F) { $('quit').click(); return; }
  if (screen === 'calib') { $('calBack').click(); return; }
  if (screen === 'prefight') { show('levels'); return; }
  if (screen === 'home') { AppP.exitApp(); return; }
  show(screen === 'levels' || screen === 'guide' || screen === 'settings' ? 'home' : 'levels');
});
document.addEventListener('visibilitychange', () => { if (document.hidden && F && F.phase === 'fight') { $('quit').click(); $('quit').click(); } });

if (!ST.seenIntro) $('intro').classList.remove('hidden');
$('introGo').onclick = () => { audio(); ST.seenIntro = true; save(); $('intro').classList.add('hidden'); };
show('home');
/* test hooks */
window.__slip = { get F() { return F; }, tracker, TouchInput, Cam, CamInput, startFight: (sec, L, fid, input) => { SEC = sec; LEVEL = L; FIGHTER = D.fighterById(fid); startFight(input || TouchInput, true); }, show, ST, endFight };
}
