/* Chin Down — 3D fighter (three.js). Takes the same screen-space state the 2D fighter uses,
   so all game logic, punch paths and timing stay unchanged. Original character design. */
import * as THREE from 'three';
import { GLTFLoader } from './lib/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from './lib/utils/SkeletonUtils.js';

const FOV = 38;
const UP = new THREE.Vector3(0, 1, 0);

export function createFighter3D(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 60);
  camera.position.set(0, 0, 0);

  // lighting: warm bulb overhead-front-left, red neon rim behind-right, purple rim behind-left
  scene.add(new THREE.HemisphereLight(0x9a8aa0, 0x1a0c0a, 0.32));
  const aim_ = new THREE.Object3D(); aim_.position.set(0, 0, -3); scene.add(aim_);
  const key = new THREE.DirectionalLight(0xffe8d2, 3.4); key.position.set(-1.1, 2.6, 1.2); key.target = aim_; scene.add(key);
  const rimR = new THREE.DirectionalLight(0xff2850, 3.2); rimR.position.set(2.2, 1.2, -6.5); rimR.target = aim_; scene.add(rimR);
  const rimL = new THREE.DirectionalLight(0x8a40ff, 1.8); rimL.position.set(-2.4, 0.6, -6.5); rimL.target = aim_; scene.add(rimL);
  const fill = new THREE.PointLight(0xffc8a0, 0.35, 0, 1.2); fill.position.set(0.3, -0.3, 0.2); scene.add(fill);

  let W = 1, H = 1, f = 1;
  function resize(w, h) {
    W = w; H = h;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    camera.aspect = w / h; camera.updateProjectionMatrix();
    f = (h / 2) / Math.tan(FOV * Math.PI / 360);
  }
  const unproject = (sx, sy, d) => new THREE.Vector3((sx - W / 2) / f * d, -(sy - H / 2) / f * d, -d);

  /* ---------- materials & shapes ---------- */
  const geoCache = {};
  const sphere = () => geoCache.s || (geoCache.s = new THREE.SphereGeometry(1, 32, 24));
  function lathe(profile, seg) { return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg || 32); }
  // limb geometry: along +Y from 0 to 1, radius in metres
  function limbGeo(r0, rMid, r1, bulgeAt) {
    const pts = [];
    for (let i = 0; i <= 14; i++) {
      const y = i / 14; let r;
      if (y < bulgeAt) r = r0 + (rMid - r0) * Math.sin(y / bulgeAt * Math.PI / 2);
      else r = r1 + (rMid - r1) * Math.cos((y - bulgeAt) / (1 - bulgeAt) * Math.PI / 2);
      pts.push(new THREE.Vector2(r, y));
    }
    pts.unshift(new THREE.Vector2(0.001, 0)); pts.push(new THREE.Vector2(0.001, 1));
    return new THREE.LatheGeometry(pts, 20);
  }
  // bumps: [x, y, rx, ry, amplitude, facing] facing 'f' front, 's' side, 'b' back
  const TORSO_BUMPS = [
    [-0.085, 0.345, 0.085, 0.058, 0.024, 'f'], [0.085, 0.345, 0.085, 0.058, 0.024, 'f'],          // pecs
    [-0.08, 0.288, 0.085, 0.012, -0.009, 'f'], [0.08, 0.288, 0.085, 0.012, -0.009, 'f'],          // under-pec line
    [0, 0.33, 0.012, 0.07, -0.009, 'f'],                                                          // sternum
    ...[0.245, 0.178, 0.112].flatMap(y => [[-0.042, y, 0.034, 0.027, 0.011, 'f'], [0.042, y, 0.034, 0.027, 0.011, 'f']]), // abs
    [0, 0.18, 0.008, 0.13, -0.008, 'f'], [0, 0.212, 0.075, 0.006, -0.006, 'f'], [0, 0.145, 0.075, 0.006, -0.006, 'f'],
    [-0.13, 0.13, 0.035, 0.11, 0.012, 's'], [0.13, 0.13, 0.035, 0.11, 0.012, 's'],                // obliques
    [-0.1, 0.06, 0.08, 0.012, -0.008, 'f'], [0.1, 0.06, 0.08, 0.012, -0.008, 'f'],                // V-cut
    [-0.18, 0.3, 0.05, 0.12, 0.016, 's'], [0.18, 0.3, 0.05, 0.12, 0.016, 's'],                    // lats
    [-0.07, 0.36, 0.06, 0.1, 0.012, 'b'], [0.07, 0.36, 0.06, 0.1, 0.012, 'b']                     // back
  ];
  function sculpt(geo, sc, bumps) {
    const pos = geo.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i); v.x *= sc[0]; v.y *= sc[1]; v.z *= sc[2];
      const rh = Math.hypot(v.x, v.z) || 1, nx = v.x / rh, nz = v.z / rh;
      let disp = 0;
      for (const [bx, by, rx, ry, a, face] of bumps) {
        const facing = face === 'f' ? Math.max(0, nz) : face === 'b' ? Math.max(0, -nz) : Math.max(0, bx * nx > 0 ? Math.abs(nx) : 0);
        if (facing <= 0) continue;
        const dx = (v.x - bx) / rx, dy = (v.y - by) / ry;
        disp += 1.9 * a * Math.exp(-(dx * dx + dy * dy)) * Math.pow(facing, 1.5);
      }
      v.x += nx * disp; v.z += nz * disp;
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
  }
  function sculptHead(geo) {
    const pos = geo.attributes.position, v = new THREE.Vector3();
    const B = [[0, 0.032, 0.07, 0.014, 0.012], [-0.034, 0.012, 0.022, 0.013, -0.012], [0.034, 0.012, 0.022, 0.013, -0.012],
      [0, -0.012, 0.011, 0.03, 0.03], [0, -0.04, 0.02, 0.008, 0.008], [-0.046, -0.018, 0.022, 0.018, 0.008], [0.046, -0.018, 0.022, 0.018, 0.008],
      [0, -0.056, 0.03, 0.005, -0.005], [0, -0.1, 0.03, 0.02, 0.012]];
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      let x = v.x * 0.09, y = v.y * 0.112, z = v.z * 0.1;
      if (y < -0.02) { const k = Math.min(1, (-0.02 - y) / 0.09); x *= 1 - 0.32 * k; z *= 1 - 0.12 * k; }   // jaw taper
      if (y > 0.05 && z < 0) z *= 1.06;                                                                   // back of skull
      let disp = 0; const nz = Math.max(0, v.z);
      for (const [bx, by, rx, ry, a] of B) { const dx = (x - bx) / rx, dy = (y - by) / ry; disp += a * Math.exp(-(dx * dx + dy * dy)) * nz * nz; }
      z += disp;
      pos.setXYZ(i, x, y, z);
    }
    geo.computeVertexNormals();
  }
  const ell = (mat, rx, ry, rz, x, y, z, parent) => { const m = new THREE.Mesh(sphere(), mat); m.scale.set(rx, ry, rz); m.position.set(x, y, z); parent.add(m); return m; };

  const fighters = {};
  function build(look) {
    const key = JSON.stringify(look);
    if (fighters[key]) return fighters[key];
    const skin = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(look.skin).lerp(new THREE.Color(0x8a7a74), 0.18), roughness: 0.5, metalness: 0, clearcoat: 0.28, clearcoatRoughness: 0.35, sheen: 0.35, sheenColor: new THREE.Color(0xffc8a8), sheenRoughness: 0.5 });
    const skinDark = skin.clone(); skinDark.color = new THREE.Color(look.skin).multiplyScalar(0.72);
    const trunks = new THREE.MeshPhysicalMaterial({ color: look.trunks, roughness: 0.28, sheen: 1, sheenColor: new THREE.Color(look.trunks).lerp(new THREE.Color(0xffffff), 0.4), clearcoat: 0.2 });
    const trim = new THREE.MeshPhysicalMaterial({ color: look.trim, roughness: 0.3, clearcoat: 0.6 });
    const gloveM = new THREE.MeshPhysicalMaterial({ color: look.glove, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.12 });
    const white = new THREE.MeshPhysicalMaterial({ color: 0xeeeeee, roughness: 0.5 });
    const hairM = new THREE.MeshStandardMaterial({ color: look.hairCol || 0x16110e, roughness: 0.85 });
    const eyeM = new THREE.MeshStandardMaterial({ color: 0x140c08, roughness: 0.2, emissive: 0x000000 });
    const guardM = new THREE.MeshPhysicalMaterial({ color: look.guard || '#e5e7eb', roughness: 0.2, clearcoat: 1 });

    const root = new THREE.Group();           // at the waist
    const torso = new THREE.Group(); root.add(torso);
    // torso: one smooth sculpted surface (no stuck-on blobs) — muscles pushed out of the skin
    const tg = lathe([[0.001, -0.02], [0.148, -0.02], [0.15, 0.03], [0.152, 0.08], [0.162, 0.14], [0.178, 0.2], [0.198, 0.27], [0.212, 0.33], [0.218, 0.38], [0.21, 0.42], [0.185, 0.455], [0.13, 0.485], [0.08, 0.515], [0.001, 0.53]], 72);
    sculpt(tg, [1.04, 1, 0.66], TORSO_BUMPS);
    torso.add(new THREE.Mesh(tg, skin));
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.16, 32), skin); neck.position.set(0, 0.555, 0.0); torso.add(neck);
    const trap = new THREE.Mesh(sphere(), skin); trap.scale.set(0.13, 0.05, 0.075); trap.position.set(0, 0.475, -0.02); torso.add(trap);
    // deltoids (shoulder anchors)
    const shoulders = {};
    for (const sx of [-1, 1]) { const d = ell(skin, 0.064, 0.062, 0.064, sx * 0.2, 0.42, 0, torso); shoulders[sx] = d; }
    // head
    const head = new THREE.Group(); head.position.set(0, 0.665, 0.01); head.scale.setScalar(1.15); torso.add(head);
    const hg = new THREE.SphereGeometry(1, 64, 48); sculptHead(hg); head.add(new THREE.Mesh(hg, skin));
    ell(skin, 0.014, 0.03, 0.02, -0.09, -0.004, -0.005, head); ell(skin, 0.014, 0.03, 0.02, 0.09, -0.004, -0.005, head); // ears
    const sclera = new THREE.MeshStandardMaterial({ color: 0xd8d0c8, roughness: 0.3 });
    ell(sclera, 0.015, 0.008, 0.006, -0.033, 0.012, 0.094, head); ell(sclera, 0.015, 0.008, 0.006, 0.033, 0.012, 0.094, head);
    const eyes = [ell(eyeM, 0.0075, 0.0075, 0.004, -0.033, 0.012, 0.099, head), ell(eyeM, 0.0075, 0.0075, 0.004, 0.033, 0.012, 0.099, head)];
    ell(guardM, 0.026, 0.006, 0.008, 0, -0.056, 0.086, head);                                // mouthguard
    const hair = look.hair || 'buzz';
    if (hair !== 'bald') {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI * (hair === 'fade' ? 0.36 : 0.45)), hairM);
      cap.scale.set(0.097, 0.118, 0.107); cap.position.set(0, 0.004, -0.004); cap.rotation.x = -0.12; head.add(cap);
      if (hair === 'curly') for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; ell(hairM, 0.022, 0.022, 0.022, Math.cos(a) * 0.07, 0.085 + Math.sin(i * 1.7) * 0.012, Math.sin(a) * 0.075, head); }
      if (hair === 'braids') for (let i = -3; i <= 3; i++) { const b = ell(hairM, 0.009, 0.05, 0.012, i * 0.024, 0.08, 0.02 - Math.abs(i) * 0.008, head); b.rotation.x = -0.9; }
    }
    if (look.beard) { const bd = ell(hairM, 0.072, 0.05, 0.072, 0, -0.075, 0.03, head); bd.scale.multiplyScalar(1); }
    // trunks + waistband
    const tr = new THREE.Mesh(lathe([[0.001, 0.02], [0.155, 0.02], [0.165, -0.08], [0.19, -0.22], [0.205, -0.36], [0.2, -0.46], [0.001, -0.46]], 36), trunks);
    tr.scale.set(1.12, 1, 0.78); root.add(tr);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.158, 0.16, 0.06, 36, 1, true), trim); band.scale.set(1.12, 1, 0.7); band.position.y = 0.0; root.add(band);
    // arms: upper arm, forearm, elbow, glove
    const arms = {};
    for (const sx of [-1, 1]) {
      const upper = new THREE.Mesh(limbGeo(0.05, 0.068, 0.044, 0.45), skin);
      const fore = new THREE.Mesh(limbGeo(0.046, 0.054, 0.034, 0.3), skin);
      const elbow = new THREE.Mesh(sphere(), skin); elbow.scale.setScalar(0.043);
      const glove = new THREE.Group();
      ell(gloveM, 0.068, 0.074, 0.082, 0, 0, 0, glove);
      ell(gloveM, 0.06, 0.03, 0.06, 0, 0.055, 0.02, glove);                                  // knuckle roll
      const thumb = ell(gloveM, 0.024, 0.042, 0.028, -sx * 0.058, -0.01, 0.025, glove); thumb.rotation.z = sx * 0.4;
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.052, 0.07, 24), white); cuff.position.set(0, -0.085, -0.01); glove.add(cuff);
      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.0525, 0.0525, 0.016, 24), trim); stripe.position.set(0, -0.085, -0.01); glove.add(stripe);
      scene.add(upper, fore, elbow, glove);
      arms[sx] = { upper, fore, elbow, glove };
    }
    scene.add(root);
    const fig = { root, torso, head, eyes, shoulders, arms, eyeM, parts: [root, ...Object.values(arms).flatMap(a => [a.upper, a.fore, a.elbow, a.glove])] };
    fighters[key] = fig;
    return fig;
  }
  function hideAll() { for (const k in fighters) fighters[k].parts.forEach(p => p.visible = false); }

  /* ---------- two-bone arm ---------- */
  const L1 = 0.3, L2 = 0.27;
  const tmp = { s: new THREE.Vector3(), d: new THREE.Vector3(), e: new THREE.Vector3(), p: new THREE.Vector3(), q: new THREE.Quaternion() };
  function placeLimb(mesh, a, b, len) {
    tmp.d.subVectors(b, a); const L = tmp.d.length() || 1e-4;
    mesh.position.copy(a); mesh.quaternion.setFromUnitVectors(UP, tmp.d.multiplyScalar(1 / L)); mesh.scale.set(1, len || L, 1);
  }
  function solveArm(arm, S, G, sx, rootQuat) {
    const d = new THREE.Vector3().subVectors(G, S); let dist = d.length(); const dir = d.clone().divideScalar(dist || 1);
    // elbow hint: down, out to the side, a little back
    const hint = new THREE.Vector3(sx * 0.6, -1, -0.25).applyQuaternion(rootQuat).normalize();
    const pole = hint.sub(dir.clone().multiplyScalar(hint.dot(dir))).normalize();
    let E;
    if (dist >= (L1 + L2) * 0.995) E = S.clone().add(dir.clone().multiplyScalar(L1));          // fully extended (or reaching past: forearm stretches)
    else { const a = (L1 * L1 - L2 * L2 + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(0, L1 * L1 - a * a)); E = S.clone().add(dir.clone().multiplyScalar(a)).add(pole.multiplyScalar(h)); }
    const wrist = G.clone().sub(dir.clone().multiplyScalar(0.07));
    placeLimb(arm.upper, S, E); placeLimb(arm.fore, E, wrist);
    arm.elbow.position.copy(E);
    arm.glove.position.copy(G);
    // glove faces along the punch, knuckles forward
    arm.glove.quaternion.setFromUnitVectors(UP, dir);
  }

  /* ---------- per-frame ---------- */
  // st: same object the 2D fighter takes (screen px): cx, cy, s, look, southpaw, crouch, tell, gloves{lead,rear}{x,y,r}, twist, lean, hx, hy, breath
  function renderProcedural(st) {
    hideAll();
    const fig = build(st.look);
    fig.parts.forEach(p => p.visible = true);
    const side = st.southpaw ? -1 : 1;
    const mPerPx = 0.6 / (0.64 * st.s);                 // head centre to waist ≈ 0.6 m
    const D = f * mPerPx;                               // distance that gives that scale
    const headW = unproject(st.cx, st.cy + (st.crouch || 0), D);
    const tw = st.twist || 0, ln = st.lean || 0;
    fig.root.position.set(headW.x, headW.y - 0.665, headW.z);
    fig.root.rotation.set(0, -side * (0.3 + tw * 0.45), -ln * 0.16);
    const br = 1 + (st.breath || 0) * 0.012; fig.torso.scale.set(br, 1, br);
    fig.head.position.set((st.hx || 0) * 0.9, 0.665 + (st.hy || 0) * -0.9, 0.01);
    fig.head.rotation.set(0.06, side * 0.25 + tw * 0.15, 0);
    fig.eyeM.emissive.setHex(st.tell ? 0x550000 : 0x000000);
    fig.root.updateMatrixWorld(true);
    // gloves: screen size gives depth
    const RG = 0.064;
    for (const k of ['lead', 'rear']) {
      const g = st.gloves[k], sx = k === 'lead' ? side : -side;
      const depth = Math.max(0.35, f * RG / Math.max(2, g.r));
      const G = unproject(g.x, g.y, depth);
      const S = new THREE.Vector3(); fig.shoulders[sx].getWorldPosition(S);
      solveArm(fig.arms[sx], S, G, sx, fig.root.quaternion);
    }
    aim_.position.copy(headW); fill.position.set(headW.x * 0.3, headW.y - 0.2, headW.z * 0.4);
    renderer.render(scene, camera);
  }

  /* ---------- realistic body model (skinned, bone-driven) ---------- */
  const MODEL = { ready: false, failed: false, tpl: null, lum: null, reg: null, height: 1, inst: {} };
  const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  async function loadModel(base) {
    try {
      const [gltf, li, ri] = await Promise.all([
        new Promise((res, rej) => new GLTFLoader().load(base + 'models/fighter.glb', res, undefined, rej)),
        loadImg(base + 'models/fighter_lum.png'), loadImg(base + 'models/fighter_reg.png')]);
      const px = img => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0); return x.getImageData(0, 0, c.width, c.height); };
      MODEL.lum = px(li); MODEL.reg = px(ri); MODEL.tpl = gltf.scene;
      MODEL.tpl.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(MODEL.tpl); MODEL.height = box.max.y - box.min.y;
      MODEL.ready = true;
    } catch (e) { console.error('model', e); MODEL.failed = true; }
  }
  function skinTone(hex) { return new THREE.Color(hex).lerp(new THREE.Color(0x8a7a74), 0.18); }
  function paintTexture(look) {
    const { lum, reg } = MODEL, n = lum.width * lum.height;
    const c = document.createElement('canvas'); c.width = lum.width; c.height = lum.height;
    const x = c.getContext('2d'), out = x.createImageData(c.width, c.height);
    const cols = [null, skinTone(look.skin), new THREE.Color(look.trunks), new THREE.Color(look.glove), new THREE.Color(look.trim), new THREE.Color(look.boots || '#e9e9e9'), new THREE.Color('#1b1b1d')]
      .map(cc => cc && cc.clone().convertLinearToSRGB());
    for (let i = 0; i < n; i++) {
      const r = reg.data[i * 4], k = lum.data[i * 4] / 127.5, cc = cols[r] || cols[1];
      out.data[i * 4] = Math.min(255, cc.r * 255 * k); out.data[i * 4 + 1] = Math.min(255, cc.g * 255 * k); out.data[i * 4 + 2] = Math.min(255, cc.b * 255 * k); out.data[i * 4 + 3] = 255;
    }
    x.putImageData(out, 0, 0);
    const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }
  function instFor(look) {
    const key = JSON.stringify(look);
    if (MODEL.inst[key]) return MODEL.inst[key];
    const obj = cloneSkinned(MODEL.tpl);
    const mat = new THREE.MeshPhysicalMaterial({ map: paintTexture(look), roughness: 0.55, metalness: 0, clearcoat: 0.22, clearcoatRoughness: 0.4, sheen: 0.3, sheenColor: new THREE.Color(0xffc8a8) });
    const bones = {};
    obj.traverse(o => { if (o.isMesh) { o.material = mat; o.frustumCulled = false; } if (o.isBone) bones[o.name.replace(/^mixamorig:?/, '').replace(/_\d+$/, '')] = o; });
    const wrap = new THREE.Group(); wrap.add(obj); wrap.scale.setScalar(1.8 / MODEL.height); scene.add(wrap);
    const bind = {}; for (const k in bones) bind[k] = bones[k].quaternion.clone();
    // the head is ours: take it from the procedural fighter and float it on the neck
    const fig = build(look); const head = fig.head; head.removeFromParent(); scene.add(head);
    wrap.updateMatrixWorld(true);
    const wp = b => b.getWorldPosition(new THREE.Vector3());
    const L1 = wp(bones.LeftArm).distanceTo(wp(bones.LeftForeArm)), L2 = wp(bones.LeftForeArm).distanceTo(wp(bones.LeftHand));
    const headLen = wp(bones.Head).distanceTo(wp(bones.HeadTop_End));
    const it = { wrap, obj, bones, bind, head, L1, L2, headLen, mat };
    MODEL.inst[key] = it; return it;
  }
  const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();
  function parentQ(b) { return b.parent.getWorldQuaternion(new THREE.Quaternion()); }
  function rotWorld(b, q) { const pq = parentQ(b); const l = pq.clone().invert().multiply(q).multiply(pq); b.quaternion.premultiply(l); b.updateMatrixWorld(true); }
  function aim(b, child, target) {
    b.updateMatrixWorld(true);
    const B = b.getWorldPosition(new THREE.Vector3()), C = child.getWorldPosition(new THREE.Vector3());
    const cur = C.sub(B).normalize(), des = target.clone().sub(B).normalize();
    rotWorld(b, new THREE.Quaternion().setFromUnitVectors(cur, des));
  }
  function renderModel(st) {
    hideAll(); for (const k in MODEL.inst) { MODEL.inst[k].wrap.visible = false; MODEL.inst[k].head.visible = false; }
    const it = instFor(st.look); it.wrap.visible = true; it.head.visible = true;
    const B = it.bones, side = st.southpaw ? -1 : 1, tw = st.twist || 0, ln = st.lean || 0;
    for (const k in B) B[k].quaternion.copy(it.bind[k]);
    it.wrap.position.set(0, 0, 0);
    it.wrap.rotation.set(0, -side * 0.38, 0);
    it.wrap.updateMatrixWorld(true);
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(it.wrap.quaternion), right = new THREE.Vector3(1, 0, 0).applyQuaternion(it.wrap.quaternion), up = new THREE.Vector3(0, 1, 0);
    // stance: knees bent, lead leg forward, hips sitting down a little
    const lead = side > 0 ? 'Left' : 'Right', rear = side > 0 ? 'Right' : 'Left';
    rotWorld(B[lead + 'UpLeg'], _q.setFromAxisAngle(right, -0.32)); rotWorld(B[lead + 'Leg'], _q.setFromAxisAngle(right, 0.38));
    rotWorld(B[rear + 'UpLeg'], _q.setFromAxisAngle(right, 0.12)); rotWorld(B[rear + 'Leg'], _q.setFromAxisAngle(right, 0.3));
    // torso: rotation through the punch, side lean, slight forward hunch
    const spines = [B.Spine, B.Spine1, B.Spine2];
    for (const sp of spines) { rotWorld(sp, _q.setFromAxisAngle(up, -side * tw * 0.17)); rotWorld(sp, _q.setFromAxisAngle(fwd, -ln * 0.06)); rotWorld(sp, _q.setFromAxisAngle(right, 0.05)); }
    // breathing
    B.Spine2.scale.setScalar(1 + (st.breath || 0) * 0.01);
    // chin tucked, head slips
    rotWorld(B.Neck, _q.setFromAxisAngle(right, 0.12));
    rotWorld(B.Neck, _q.setFromAxisAngle(fwd, -(st.hx || 0) * 2.2));
    it.wrap.updateMatrixWorld(true);
    // place the body so its head lands where the game wants it
    const mPerPx = 0.6 / (0.64 * st.s), D = f * mPerPx;
    const headW = unproject(st.cx, st.cy + (st.crouch || 0), D);
    const hc = B.Head.getWorldPosition(new THREE.Vector3()).lerp(B.HeadTop_End.getWorldPosition(new THREE.Vector3()), 0.45);
    it.wrap.position.copy(headW.clone().sub(hc)); it.wrap.position.y -= (st.hy || 0) * 0.9;
    it.wrap.updateMatrixWorld(true);
    // arms: reach each glove; if a punch reaches past full extension he steps into it
    const RG = 0.1; let lunge = 0;
    const targets = {};
    for (const k of ['lead', 'rear']) {
      const g = st.gloves[k], depth = Math.max(0.35, D * (0.075 * st.s / Math.max(2, g.r)) - 0.1);
      const restK = Math.max(0, 1 - (g.r / (0.075 * st.s) - 1) * 2);   // 1 in guard, 0 once punching
      targets[k] = unproject(g.x + (k === 'lead' ? side : -side) * 0.035 * st.s * restK, g.y + 0.085 * st.s * restK, depth);
      const sideName = k === 'lead' ? lead : rear;
      const S = B[sideName + 'Arm'].getWorldPosition(new THREE.Vector3());
      lunge = Math.max(lunge, S.distanceTo(targets[k]) - (it.L1 + it.L2) * 0.98);
    }
    if (lunge > 0) { const toCam = it.wrap.position.clone().negate().normalize(); it.wrap.position.addScaledVector(toCam, Math.min(lunge, 2.2)); it.wrap.updateMatrixWorld(true); }
    for (const k of ['lead', 'rear']) {
      const sn = k === 'lead' ? lead : rear, sx = sn === 'Left' ? 1 : -1;
      const arm = B[sn + 'Arm'], fore = B[sn + 'ForeArm'], hand = B[sn + 'Hand'];
      const S = arm.getWorldPosition(new THREE.Vector3()), G = targets[k];
      const d = Math.min(S.distanceTo(G), (it.L1 + it.L2) * 0.999), dir = G.clone().sub(S).normalize();
      const hint = new THREE.Vector3(sx * 0.6, -1, -0.3).applyQuaternion(it.wrap.quaternion).normalize();
      const pole = hint.sub(dir.clone().multiplyScalar(hint.dot(dir))).normalize();
      const a = (it.L1 * it.L1 - it.L2 * it.L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, it.L1 * it.L1 - a * a));
      const E = S.clone().addScaledVector(dir, a).addScaledVector(pole, h), W = S.clone().addScaledVector(dir, d);
      aim(arm, fore, E); aim(fore, hand, W);
      // knuckles forward
      const hd = hand.getWorldPosition(new THREE.Vector3()), tip = B[sn + 'HandIndex1'].getWorldPosition(new THREE.Vector3());
      rotWorld(hand, new THREE.Quaternion().setFromUnitVectors(tip.sub(hd).normalize(), dir));
    }
    // our head on top of the neck
    it.wrap.updateMatrixWorld(true);
    const hb = B.Head.getWorldPosition(new THREE.Vector3()), ht = B.HeadTop_End.getWorldPosition(new THREE.Vector3());
    const hq = B.Head.getWorldQuaternion(new THREE.Quaternion());
    const sc = (it.headLen / 0.26) * 1.05;
    it.head.scale.setScalar(1.15 * sc);
    it.head.position.copy(hb.clone().lerp(ht, 0.42)).addScaledVector(fwd, 0.012);
    it.head.quaternion.copy(it.wrap.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.08, side * 0.25 + tw * 0.15, -(st.hx || 0) * 1.5)));
    const fig = build(st.look); fig.eyeM.emissive.setHex(st.tell ? 0x550000 : 0x000000);
    aim2(headW);
    renderer.render(scene, camera);
  }
  function aim2(headW) { aim_.position.copy(headW); fill.position.set(headW.x * 0.3, headW.y - 0.2, headW.z * 0.4); }
  function render(st) {
    if (MODEL.ready) { try { return renderModel(st); } catch (e) { console.error(e); MODEL.ready = false; MODEL.failed = true; } }
    for (const k in MODEL.inst) { MODEL.inst[k].wrap.visible = false; MODEL.inst[k].head.visible = false; }
    renderProcedural(st);
  }
  function snapshot(target, look, southpaw) {
    const w = target.width, h = target.height, keepW = W, keepH = H;
    resize(w, h);
    const s = h * 1.05 * look.h, cx = w / 2, cy = h * 0.42, r0 = s * 0.075, side = southpaw ? -1 : 1;
    render({ cx, cy, s, look, southpaw, gloves: { lead: { x: cx + side * s * 0.11, y: cy + s * 0.1, r: r0 }, rear: { x: cx - side * s * 0.1, y: cy + s * 0.05, r: r0 } } });
    target.getContext('2d').drawImage(canvas, 0, 0, w, h);
    resize(keepW, keepH);
  }
  function clear() { hideAll(); renderer.render(scene, camera); }
  loadModel(new URL('./', document.baseURI).href);
  return { resize, render, snapshot, clear, model: MODEL };
}
