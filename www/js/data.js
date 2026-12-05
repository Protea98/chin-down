/* Chin Down — fighters, level design, combos, guide content */
(function (root) {
  /* Fighter archetypes. Each is modelled on a real, well-documented boxing STYLE
     (study of fight footage and CompuBox output), not on any one person. */
  const FIGHTERS = [
    { id: 'tower', name: 'The Tower', style: 'Tall jab-and-cross boxer', unlock: 1,
      about: 'Long range, keeps you on the end of a stiff jab and a straight right behind it. Few hooks. Patient, but the jab never stops.',
      mix: { jab: 55, cross: 30, lhook: 7, rhook: 3, lupper: 3, rupper: 2 }, combo: [1, 2], volume: 0.9, speed: 0.92, power: 1.2, feint: 0.6, southpaw: false,
      look: { skin: '#7a4a32', trunks: '#1e3a8a', trim: '#e5e7eb', glove: '#b91c1c', h: 1.12, hair: 'fade', guard: '#60a5fa' } },
    { id: 'slugger', name: 'The Slugger', style: 'Power brawler', unlock: 1,
      about: 'Slow, wide hooks and overhand rights loaded with power. Easy to read, painful to get wrong.',
      mix: { jab: 15, cross: 30, lhook: 25, rhook: 20, lupper: 5, rupper: 5 }, combo: [1, 2], volume: 0.8, speed: 0.85, power: 1.45, feint: 0.2, southpaw: false,
      look: { skin: '#c68642', trunks: '#14532d', trim: '#facc15', glove: '#991b1b', h: 1.0, hair: 'bald', beard: true, hairCol: '#2b1d14', guard: '#facc15' } },
    { id: 'dancer', name: 'The Dancer', style: 'Mobile out-boxer', unlock: 6,
      about: 'Fast feet and fast hands. Flicks double and triple jabs, then a quick one-two. Feints a lot.',
      mix: { jab: 55, cross: 30, lhook: 8, rhook: 3, lupper: 2, rupper: 2 }, combo: [1, 3], volume: 1.0, speed: 1.18, power: 0.9, feint: 1.3, southpaw: false,
      look: { skin: '#6d4c41', trunks: '#f8fafc', trim: '#1d4ed8', glove: '#dc2626', h: 1.05, hair: 'curly', guard: '#f8fafc' } },
    { id: 'swarm', name: 'The Swarm', style: 'Pressure volume puncher', unlock: 12,
      about: 'Never stops throwing. Elite volume punchers average over 100 punches a round, nearly double the norm. Short, busy combinations to head and body.',
      mix: { jab: 22, cross: 25, lhook: 22, rhook: 15, lupper: 8, rupper: 8 }, combo: [2, 5], volume: 1.4, speed: 1.0, power: 0.85, feint: 0.5, southpaw: false,
      look: { skin: '#9a6a4f', trunks: '#7c2d12', trim: '#fde68a', glove: '#b91c1c', h: 0.94, hair: 'buzz', beard: true, guard: '#ef4444' } },
    { id: 'hookartist', name: 'The Hook Artist', style: 'Left-hook specialist', unlock: 18,
      about: 'Sets up everything for the left hook — doubles it, hides it behind the jab, rips it off the cross.',
      mix: { jab: 25, cross: 20, lhook: 38, rhook: 7, lupper: 6, rupper: 4 }, combo: [1, 4], volume: 1.05, speed: 1.07, power: 1.2, feint: 0.8, southpaw: false,
      look: { skin: '#d7a17a', trunks: '#111827', trim: '#ef4444', glove: '#7f1d1d', h: 1.0, hair: 'buzz', hairCol: '#3b2a1e', guard: '#111827' } },
    { id: 'peekaboo', name: 'Peek-a-boo', style: 'Crouching explosive puncher', unlock: 24,
      about: 'High, tight guard, bobbing in close then exploding with hook–uppercut combinations. Short and very fast.',
      mix: { jab: 12, cross: 18, lhook: 25, rhook: 17, lupper: 14, rupper: 14 }, combo: [2, 4], volume: 1.1, speed: 1.15, power: 1.35, feint: 0.7, southpaw: false,
      look: { skin: '#5d4037', trunks: '#4c1d95', trim: '#e5e7eb', glove: '#1f2937', h: 0.9, hair: 'fade', guard: '#a78bfa' } },
    { id: 'shell', name: 'The Shell', style: 'Shoulder-roll counter-puncher', unlock: 32,
      about: 'Throws less than almost anyone, but what comes is a fast pull-counter: sharp straight rights and check hooks off feints.',
      mix: { jab: 30, cross: 42, lhook: 20, rhook: 4, lupper: 2, rupper: 2 }, combo: [1, 2], volume: 0.75, speed: 1.22, power: 1.0, feint: 1.6, southpaw: false,
      look: { skin: '#4e342e', trunks: '#e2e8f0', trim: '#b45309', glove: '#1f2937', h: 1.0, hair: 'braids', guard: '#f59e0b' } },
    { id: 'surgeon', name: 'The Surgeon', style: 'Southpaw technician', unlock: 40,
      about: 'Southpaw — everything comes from the other side. Angles, feints and four-punch combinations that change level.',
      mix: { jab: 25, cross: 25, lhook: 18, rhook: 14, lupper: 9, rupper: 9 }, combo: [2, 5], volume: 1.15, speed: 1.2, power: 1.05, feint: 1.5, southpaw: true,
      look: { skin: '#e0ac69', trunks: '#0f766e', trim: '#fbbf24', glove: '#b91c1c', h: 0.96, hair: 'buzz', hairCol: '#4a3426', guard: '#2dd4bf' } }
  ];
  const fighterById = id => FIGHTERS.find(f => f.id === id) || FIGHTERS[0];
  const defaultFighter = L => { const u = FIGHTERS.filter(f => f.unlock <= L); return u[(L * 7) % u.length]; };

  /* Punch timing — research basis:
     amateur jab delivery ≈ 405 ms (Stanley et al. 2018); experienced boxers 402–405 ms;
     simple visual reaction for trained athletes ≈ 200–250 ms. Level 50 times sit at the
     edge of human reaction, so you have to read the shoulders, not the glove. */
  const lerpExp = (a, b, p) => a * Math.pow(b / a, p);
  function rounds(L) { return L <= 15 ? 1 : L <= 30 ? 2 : 3; }

  function defenceLevel(L, fighter) {
    const p = (L - 1) / 49, f = fighter;
    return {
      L, p, rounds: rounds(L),
      // Fight pace: a straight shot lands in ~0.33 s at level 1 and ~0.18 s at level 50 — faster than
      // pure reaction, so the top levels are won by reading the shoulders and the rhythm.
      // Inside a combination: ~3 punches a second at level 1, ~5 a second at level 50.
      travel: Math.round(lerpExp(330, 180, p) / f.speed),           // ms from launch to impact (straight punch)
      spacing: Math.round(lerpExp(340, 190, p) / f.speed),          // ms between punches inside a combination
      windup: Math.round(lerpExp(180, 40, p)),                       // shoulder tell before the first punch
      perRound: Math.round((150 + 110 * p) * f.volume),              // punches thrown at you per 3-min round — pad-drill pace, about 1 a second (a real fight averages 45–60)
      maxCombo: Math.max(2, Math.min(f.combo[1] + 1, 2 + Math.floor(3.5 * p))),
      feint: L < 8 ? 0 : Math.min(0.35, (0.05 + 0.18 * p) * f.feint),
      cue: L <= 10, cueEarly: false, guardStrict: L > 5,
      target: Math.round(55 + 35 * p),                               // % of punches you must defend
      weights: L >= 41,                                              // final levels: light hand weights held in the guard
      power: f.power
    };
  }
  function comboLevel(L, fighter) {
    const p = (L - 1) / 49;
    return {
      L, p, rounds: rounds(L),
      perPunch: Math.round(lerpExp(420, 210, p)),                    // ms allowed per punch: ~2.5 per second at level 1, ~5 per second at 50
      startAllow: Math.round(lerpExp(900, 380, p)),                 // ms from GO to the first punch
      extAngle: Math.round(140 + 18 * p),                            // elbow angle needed on straights
      strictType: L > 20,
      lives: L <= 10 ? 5 : 3,
      target: Math.round(60 + 30 * p),
      gap: Math.round(lerpExp(1300, 650, p)),
      counter: L >= 21 ? 0.2 + 0.45 * (L - 21) / 29 : 0,
      counterTravel: Math.round(lerpExp(330, 180, p) / fighter.speed),
      weights: L >= 31,
      tiers: L <= 5 ? 1 : L <= 10 ? 2 : L <= 20 ? 3 : L <= 35 ? 4 : 5
    };
  }

  /* Optional tutorial: slow, coached, one defence at a time. Doesn't count for progress. */
  const LESSONS = [
    { n: 1, title: 'Slip the straight shots', about: 'Jab and cross only. Slip right off the jab, left off the cross.', mix: { jab: 55, cross: 45, lhook: 0, rhook: 0, lupper: 0, rupper: 0 } },
    { n: 2, title: 'Bob and weave the hooks', about: 'Hooks only. Drop under them and come up on the side they came from.', mix: { jab: 0, cross: 0, lhook: 55, rhook: 45, lupper: 0, rupper: 0 } },
    { n: 3, title: 'Block the uppercuts', about: 'Uppercuts only. Gloves up to the forehead — never duck into them.', mix: { jab: 0, cross: 0, lhook: 0, rhook: 0, lupper: 50, rupper: 50 } },
    { n: 4, title: 'Everything mixed', about: 'All six punches, one at a time.', mix: { jab: 30, cross: 25, lhook: 15, rhook: 12, lupper: 9, rupper: 9 } },
    { n: 5, title: 'Short combinations', about: 'Two-punch combinations at half speed. Move, reset, move again.', mix: { jab: 30, cross: 25, lhook: 15, rhook: 12, lupper: 9, rupper: 9 }, combo: 2 }
  ];
  function tutorialLevel(n, fighter) {
    const ls = LESSONS[n - 1];
    return { L: 1, p: 0, rounds: 1, tutorial: n, lesson: ls,
      travel: 800, spacing: 900, windup: 600, perRound: 40, maxCombo: ls.combo || 1, feint: 0,
      cue: true, cueEarly: true, guardStrict: false, target: 60, power: 0.6 };
  }

  // Combinations used in real pad and bag work (1 jab, 2 cross, 3 lead hook, 4 rear hook, 5 lead uppercut, 6 rear uppercut)
  const COMBOS = {
    1: ['1', '2', '1-1', '1-2', '1-1', '1-2'],
    2: ['1-2-3', '1-1-2', '1-2-1', '2-3', '3-2', '1-2-3'],
    3: ['1-2-3-2', '1-6-3-2', '5-2', '1-2-5-2', '3-3', '2-3-2', '1-1-2-3', '1-2-3-4', '6-3'],
    4: ['1-2-3-2-1', '1-2-5-6', '3-2-3', '1-2-1-2', '5-6-3-2', '2-3-6-3', '1-1-2-3-2', '3-6-3-2'],
    5: ['1-2-3-4-5-6', '1-2-3-2-3-2', '5-6-5-6', '1-2-3-6-3-2', '1-1-2-1-2-3-2', '3-3-2-3', '1-2-5-2-3-2']
  };
  function pickCombo(tier) {
    const t = Math.random() < 0.65 ? tier : 1 + Math.floor(Math.random() * tier);
    const list = COMBOS[t];
    return list[Math.floor(Math.random() * list.length)].split('-').map(Number);
  }

  const PUNCH_NAMES = { 1: 'Jab', 2: 'Cross', 3: 'Lead hook', 4: 'Rear hook', 5: 'Lead uppercut', 6: 'Rear uppercut' };
  const PUNCH_SAY = { 1: 'jab', 2: 'cross', 3: 'hook', 4: 'rear hook', 5: 'uppercut', 6: 'rear uppercut' };

  /* Correct responses to each incoming punch from an ORTHODOX opponent (mirror for southpaw).
     Points out of 100; 0 means you got hit. Coaching basis: slip outside the jab (to your right),
     slip outside the cross (to your left), roll under hooks toward the side they come from,
     don't duck into uppercuts — block or lean off them. */
  const DEFEND = {
    jab:    { SLIP_R: 100, SLIP_L: 75, DUCK: 70, ROLL_R: 60, ROLL_L: 60, BLOCK: 50, NONE: 0 },
    cross:  { SLIP_L: 100, SLIP_R: 75, DUCK: 80, ROLL_L: 70, ROLL_R: 70, BLOCK: 50, NONE: 0 },
    lhook:  { ROLL_R: 100, DUCK: 90, ROLL_L: 80, BLOCK: 55, SLIP_L: 40, SLIP_R: 0, NONE: 0 },
    rhook:  { ROLL_L: 100, DUCK: 90, ROLL_R: 80, BLOCK: 55, SLIP_R: 40, SLIP_L: 0, NONE: 0 },
    lupper: { BLOCK: 100, SLIP_L: 85, SLIP_R: 75, DUCK: 0, ROLL_L: 0, ROLL_R: 0, NONE: 0 },
    rupper: { BLOCK: 100, SLIP_R: 85, SLIP_L: 75, DUCK: 0, ROLL_L: 0, ROLL_R: 0, NONE: 0 }
  };
  const DAMAGE = { jab: 5, cross: 10, lhook: 12, rhook: 12, lupper: 12, rupper: 12 };
  const MOVE_LABEL = { SLIP_L: 'SLIP LEFT', SLIP_R: 'SLIP RIGHT', DUCK: 'BOB', ROLL_L: 'BOB & WEAVE LEFT', ROLL_R: 'BOB & WEAVE RIGHT', BLOCK: 'HIGH GUARD', NONE: '—' };
  const MOVE_SAY = { SLIP_L: 'slip left', SLIP_R: 'slip right', DUCK: 'bob', ROLL_L: 'weave left', ROLL_R: 'weave right', BLOCK: 'block' };
  const PUNCH_LABEL = { jab: 'Jab', cross: 'Cross', lhook: 'Lead hook', rhook: 'Rear hook', lupper: 'Lead uppercut', rupper: 'Rear uppercut' };
  function mirrorMove(m) { return m.replace(/_L$/, '_X').replace(/_R$/, '_L').replace(/_X$/, '_R'); }
  function scoreDefence(punch, move, southpaw) {
    const m = southpaw ? mirrorMove(move) : move;
    return DEFEND[punch][m] || 0;
  }
  function bestMove(punch, southpaw) {
    const t = DEFEND[punch]; let b = 'BLOCK', v = -1;
    for (const k in t) if (t[k] > v) { v = t[k]; b = k; }
    return southpaw ? mirrorMove(b) : b;
  }

  const TIPS = [
    'Breathe out on every punch. Holding your breath is what empties the tank in round two.',
    'Eyes on the chest and shoulders, not the gloves. The shoulder moves first.',
    'Slip by bending at the knees and rotating, not by leaning your whole back.',
    'After every punch the hand comes straight back to the chin — the same line it went out.',
    'Bob and weave is a U: down, across, up. Keep your eyes forward the whole time.',
    'Rest means shaking the arms out and slowing the breathing, not dropping the hands to the knees.',
    'Turn the fist over at the end of straight punches so the knuckles land flat.',
    'Stay on the balls of your feet. Heels glued to the floor make you slow to move your head.'
  ];

  const GUIDE = [
    { id: 'setup', title: 'Phone setup', html: `
<h3>Set the phone up once, properly</h3>
<ol>
<li>Stand the phone <b>on its side (landscape)</b> at about <b>chest height</b> — on a shelf, chair or the floor against a wall works if you tilt it up.</li>
<li>Step back about <b>2 metres</b> so your head, both elbows, both hands and your waist are inside the frame.</li>
<li>Light from the front or the side, not a bright window behind you.</li>
<li>Wear a top that contrasts with the wall behind you.</li>
<li>Clear the space: at least an arm's length free in every direction.</li>
</ol>
<p>The app calibrates on your guard before every fight. Stand in your stance, gloves or fists at the chin, and hold still until the ring fills.</p>
<p class="note">Everything is analysed on the phone. No video is recorded or sent anywhere.</p>` },
    { id: 'basics', title: 'Stance & guard', html: `
<h3>Stance</h3>
<ul>
<li><b>Orthodox</b> (most right-handers): left foot forward, left hand is the lead. <b>Southpaw</b>: the mirror. Pick yours in Settings.</li>
<li>Feet shoulder-width apart, lead toes and rear toes roughly pointing the same way, about 45° off your opponent.</li>
<li>Knees soft, weight evenly spread, on the balls of the feet.</li>
<li>Chin down, eyes up, looking through your eyebrows.</li>
</ul>
<h3>Guard — hands by the chin</h3>
<ul>
<li>Rear fist touching the cheek/chin, lead fist a little forward at eye level.</li>
<li>Elbows in, protecting the ribs.</li>
<li>When one hand punches, the other <b>stays at the chin</b>. The app checks this on every punch and fails the combo if it drops.</li>
<li><b>Don't stand square.</b> Lead shoulder turned toward the opponent, chin tucked behind it. The app warns you if your shoulders face it flat.</li>
<li><b>Keep bouncing.</b> Light, small bounces on the balls of your feet the whole round. The app warns you if you go flat-footed.</li>
</ul>` },
    { id: 'punches', title: 'The 6 punches', html: `
<p>Coaches call punches by number. The app does too.</p>
<table class="pt"><tr><th>#</th><th>Punch</th><th>Key points</th></tr>
<tr><td>1</td><td>Jab</td><td>Lead hand straight out and straight back. Fully extend, turn the fist over, rear hand at the chin.</td></tr>
<tr><td>2</td><td>Cross</td><td>Rear hand straight. Pivot the rear foot and rotate the hip so the power comes from the floor. Full extension.</td></tr>
<tr><td>3</td><td>Lead hook</td><td>Elbow up to shoulder height, arm bent near 90°, turn the lead foot and hip. Short, tight arc.</td></tr>
<tr><td>4</td><td>Rear hook</td><td>Same shape on the rear side; the rear heel turns out.</td></tr>
<tr><td>5</td><td>Lead uppercut</td><td>Dip slightly toward the lead side, drive up through the legs, palm facing you. Elbow stays low.</td></tr>
<tr><td>6</td><td>Rear uppercut</td><td>Rear side, rotate the rear hip forward and up. Don't drop the hand to load it.</td></tr>
</table>
<h3>What fails a punch in the app</h3>
<ul><li>Straights (1, 2) not fully extended.</li><li>The other hand leaving the chin while you punch.</li><li>Hands not back at the guard when the combo ends.</li><li>Too slow for the level's time limit.</li></ul>
<p class="note">Extend fully, but don't snap the elbow straight into a lock — especially with hand weights.</p>` },
    { id: 'defence', title: 'Defence', html: `
<table class="pt"><tr><th>Move</th><th>How</th><th>Use it on</th></tr>
<tr><td>Slip right</td><td>Bend the knees and rotate the shoulders so your head moves about a head-width to your right.</td><td>The jab (you end up outside it).</td></tr>
<tr><td>Slip left</td><td>Same, to the left.</td><td>The cross / straight right.</td></tr>
<tr><td>Bob</td><td>Drop straight down by bending the knees, back stays upright.</td><td>Hooks and straights. Never into an uppercut.</td></tr>
<tr><td>Bob &amp; weave</td><td>A U-shape: down, across under the punch, up on the other side.</td><td>Hooks — weave toward the side the hook comes from.</td></tr>
<tr><td>High guard</td><td>Both gloves up to the forehead, elbows tight.</td><td>Uppercuts and anything you are too late for.</td></tr>
</table>
<p>In a fight your own camera picture fills the left of the screen. Each punch draws a <b>red danger zone</b> on you, fixed where your head was when he threw: a circle for straight punches, a band for hooks, a column for uppercuts. Get your head out of the red before it lands — your head outline turns green when you're clear. Moving early doesn't help; the zone is set when he throws.</p>
<p>Levels 1–10 call the right move for you. From level 11 there are no calls: you read the punch and the points tell you how well you chose.</p>` },
    { id: 'workouts', title: 'Workouts', html: `
<p>A round is 3 minutes with 1 minute rest — the professional standard. Warm up first, every time.</p>
<h3>Warm-up (5 min, every session)</h3>
<p>1 min skipping or jogging on the spot · 30 s arm circles each way · 30 s hip circles · 1 min shadow boxing at half pace · 10 bodyweight squats · 1 min light bouncing on the toes.</p>
<h3>1. First Round — beginner, ~20 min</h3>
<ul><li>Warm-up</li><li>Combos: your current level, 1 round</li><li>Defence: your current level, 1 round</li><li>2 × (10 push-ups, 20 s plank)</li><li>Cool-down: 3 min walking and stretching</li></ul>
<p>2–3 times a week. Move on when you pass both sections.</p>
<h3>2. Fitness Boxer — ~30 min</h3>
<ul><li>Warm-up</li><li>Combos ×2 rounds · Defence ×2 rounds (alternate)</li><li>Finisher: 3 × (15 squats, 15 push-ups, 30 s plank, 30 s fast straight punches)</li><li>Cool-down</li></ul>
<h3>3. Fight Camp — ~45 min</h3>
<ul><li>Warm-up</li><li>6 rounds alternating Combos and Defence at your highest unlocked levels</li><li>1 extra Combos round with 0.5–1 kg hand weights (see Weights &amp; safety)</li><li>Core: 3 × (20 bicycle crunches, 15 leg raises, 30 s side plank each side)</li><li>Cool-down</li></ul>
<h3>4. Reflex Day — ~25 min</h3>
<ul><li>Warm-up</li><li>4 rounds of Defence at your highest level</li><li>2 rounds of Defence two levels lower, focusing on perfect form and keeping the guard up</li></ul>
<h3>A sample week</h3>
<p>Mon Fitness Boxer · Tue rest or a run · Wed Reflex Day · Thu rest · Fri Fight Camp · Sat run or rest · Sun rest.</p>` },
    { id: 'safety', title: 'Weights & safety', html: `
<h3>Hand weights</h3>
<ul>
<li>Combos levels 31–40 suggest <b>light</b> hand weights (0.5–1 kg each); from level 41 they are part of the level in both sections. Strength coaches who use them stay at 0.5–2 kg so speed and technique hold up.</li>
<li>In Defence (levels 41–50) the weights stay in your guard the whole round — that builds the shoulder endurance to keep your hands up late in a fight.</li>
<li>Coaches disagree on weighted shadow boxing; some avoid it for the shoulders. If your shoulders or elbows complain, put them down.</li>
<li>Don't lock the elbow hard at the end of the punch with weight in your hand.</li>
</ul>
<h3>Safety</h3>
<ul>
<li>Warm up first. Stop if you feel dizzy, sick or have chest pain.</li>
<li>Drink water between rounds.</li>
<li>If you are new to exercise or have a medical condition, check with a doctor before hard training.</li>
<li>This app trains reactions, technique and fitness. For sparring, get a qualified coach.</li>
</ul>` }
  ];

  root.DATA = { LESSONS, tutorialLevel, FIGHTERS, fighterById, defaultFighter, defenceLevel, comboLevel, pickCombo, COMBOS, PUNCH_NAMES, PUNCH_SAY,
    DEFEND, DAMAGE, MOVE_LABEL, MOVE_SAY, PUNCH_LABEL, scoreDefence, bestMove, mirrorMove, TIPS, GUIDE };
})(typeof window !== 'undefined' ? window : globalThis);
