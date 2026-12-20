// AURORA POST — night-mail flight. You fly the night mail: every ring you
// thread charges your lanterns, and the lanterns you drop are the only runway
// lights the valley gets. Canvas 2D pseudo-3D chase view, all art drawn in
// code, all sound synthesized with WebAudio. No libraries, no assets, no network.
const cv = document.getElementById('game'), ctx = cv.getContext('2d');
let W = 1280, H = 720, DPR = 1;
function resize() { DPR = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * DPR; cv.height = H * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0); }
addEventListener('resize', resize); resize();
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const hash2 = (x, y) => { let h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); };
const noise2 = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), u), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u), v); };
const params = new URLSearchParams(location.search);
const SEED = parseInt(params.get('seed') || '7', 10) || 7;

// ---------- content tables (all procedural, all with real effects) ----------
const REGIONS = [
  { name: 'River Valley', ground: ['#3f7d44', '#4c8a46', '#6b9a48', '#a8a04e', '#5d8a4e', '#c2a355', '#477a52'], water: '#2a7fa8', hill: 90, coast: -1e9 },
  { name: 'Coast & Islands', ground: ['#4a8a56', '#b39a5e', '#5c9a62', '#7da656', '#4a7a5e', '#c8b06a'], water: '#1f7aa8', hill: 60, coast: 900 },
  { name: 'High Passes', ground: ['#5d7268', '#6e8268', '#7d8a6a', '#8a8a72', '#647a72', '#97a07e'], water: '#35779e', hill: 260, coast: -1e9 },
  { name: 'Dawn Archipelago', ground: ['#4f9668', '#c8a868', '#63a86a', '#8ab45e', '#57a078', '#d8bc7a'], water: '#2a8ab5', hill: 70, coast: -260 },
];
const ROUTE_NAMES = [
  'Emberford Run', 'Millpond Letters', 'Two Bridges', 'Orchard Post', 'Fog Hollow', 'Lantern Ferry', 'Cider Mill Loop', 'Valley Crown',
  'Willow Bend Post', 'Haymarket Letters', 'Stone Ford Run', 'River Crown',
  'Saltmarsh Mail', 'Gull Rock Circuit', 'Harbour Lights', 'Tide Table Run', 'Lighthouse Post', 'Shingle Bay', 'Storm Petrel', 'Island Crown',
  'Breakwater Post', 'Kelp Cove Letters', 'Foghorn Run', 'Coast Crown',
  'Pine Pass', 'Eagle Shelf', 'Glacier Post', 'Wind Gap', 'Summit Letters', 'Avalanche Alley', 'Aurora Ridge', 'Starfall Crown',
  'Cairn Post', 'Thin Air Letters', 'Serac Run', 'Pass Crown',
  'First Light Post', 'Coral Steps', 'Pearl Lagoon Run', 'Dawn Ferry', 'Sunrise Letters', 'Atoll Circuit', 'Trade Wind Post', 'Mangrove Mail',
  'Golden Hour Run', 'Reef Lanterns', 'Daybreak Post', 'Archipelago Crown'];
const WEATHERS = [
  { name: 'Clear Night', vis: 9000, turb: 0, wind: 2, rain: 0, fog: 0 },
  { name: 'Dawn Mist', vis: 4200, turb: .15, wind: 3, rain: 0, fog: .45 },
  { name: 'Crosswind', vis: 8000, turb: .35, wind: 14, rain: 0, fog: 0 },
  { name: 'Rain Squall', vis: 3800, turb: .5, wind: 9, rain: 1, fog: .3 },
  { name: 'Storm Front', vis: 2600, turb: 1, wind: 20, rain: 1, fog: .4 },
  { name: 'Snowfall', vis: 3200, turb: .3, wind: 7, rain: 2, fog: .5 },
  { name: 'Valley Fog', vis: 1700, turb: .1, wind: 2, rain: 0, fog: .85 },
  { name: 'Aurora Night', vis: 9500, turb: 0, wind: 1, rain: 0, fog: 0 },
];
const TIMES = [
  { name: 'Dawn', sky: ['#2b3a6e', '#c96f4a', '#f2b879'], sun: .35, amb: .75 },
  { name: 'Midday', sky: ['#3a7bd5', '#7db8e8', '#cfe8f7'], sun: 1, amb: 1 },
  { name: 'Dusk', sky: ['#2a2a5e', '#8a4a7a', '#e8875a'], sun: .3, amb: .7 },
  { name: 'Night', sky: ['#060b26', '#12204d', '#27406e'], sun: 0, amb: .5 },
];
const PLANES = [
  ['Moth Post', 52, .9, 100, 3, '#e8b34b'], ['Kestrel', 62, 1.15, 90, 2, '#d95f43'], ['Nightjar', 58, 1.0, 120, 3, '#5a7fd6'],
  ['Lantern Gull', 66, 1.05, 110, 4, '#e8e3d5'], ['Ember Fox', 74, 1.25, 95, 2, '#e07b2a'], ['River Otter', 60, .95, 150, 6, '#3fa08a'],
  ['Aurora Swift', 84, 1.4, 105, 3, '#7fe0c3'], ['Storm Petrel X', 78, 1.3, 130, 4, '#8a9bb5'], ['Highland Yak', 64, .8, 190, 9, '#a9805a'],
  ['Comet Mail', 96, 1.5, 100, 3, '#f2d06b'], ['Valley Queen', 88, 1.2, 170, 7, '#c65a8a'], ['Starfall Ace', 108, 1.65, 140, 5, '#ffd94d'],
].map((p, i) => ({ id: i, name: p[0], vmax: p[1], agility: p[2], fuel: p[3], cargo: p[4], color: p[5], unlock: i * 6 }));
const UPGRADES = [];
{ const kinds = [['Engine', '+top speed'], ['Propeller', '+climb'], ['Wing', '+agility'], ['Tank', '+fuel'], ['Lantern Rack', '+charge'], ['Cargo Bay', '+cargo'],
    ['Lamp Glass', '+ring score'], ['Reinforced Skid', '-scrape damage'], ['Compass', '+wind resist'], ['Flap Kit', '-stall speed'], ['Boost Coil', '+boost'], ['Mail Satchel', '+drop score']];
  for (let i = 0; i < 48; i++) { const k = kinds[i % 12], tier = 1 + Math.floor(i / 12);
    UPGRADES.push({ id: i, name: `${k[0]} ${'I II III IV'.split(' ')[tier - 1]}`, effect: k[1], tier, cost: tier * 120 + (i % 12) * 15 }); } }
const STAMPS = [];
{ const a = ['First', 'Golden', 'Midnight', 'Aurora', 'Storm', 'Silent', 'Ember', 'Harbour', 'Summit', 'River', 'Lantern', 'Comet',
    'Dawn', 'Coral', 'Pearl', 'Willow', 'Cairn', 'Foghorn', 'Trade Wind', 'Daybreak'];
  const b = ['Ring', 'Landing', 'Delivery', 'Crossing', 'Circuit', 'Postmark', 'Approach', 'Voyage', 'Thread', 'Descent', 'Ferry', 'Crown'];
  for (let i = 0; i < 240; i++) STAMPS.push({ id: i, name: `${a[i % 20]} ${b[Math.floor(i / 20) % 12]}`, need: 1 + (i % 48) }); }
const RIVALS = ['Mara Voss', 'Old Fenwick', 'Sister Lumen', 'Captain Brine', 'Yuki the Swift', 'Bram Hollow', 'Noor Alata', 'Piotr Gale'];
const ROUTES = ROUTE_NAMES.map((name, i) => {
  const region = Math.floor(i / 12), tier = i % 12, r = rng(SEED * 977 + i * 131);
  return { id: i, name, region, tier, rings: 6 + Math.min(tier, 8) + (region >= 2 ? 2 : 0), drops: 1 + (tier % 3),
    weather: (i * 5 + 2) % 8, tod: region === 3 ? [0, 0, 2, 0, 1, 0, 2, 0, 3, 0, 1, 0][tier] : [3, 0, 2, 3, 1, 3, 0, 3, 3, 0, 2, 3][tier],
    par: 150 + Math.min(tier, 9) * 22 + region * 30,
    rival: RIVALS[i % 8], rivalTime: 0, length: 5200 + Math.min(tier, 9) * 700 + region * 600, seed: 1000 + i * 77 };
});
ROUTES.forEach(rt => { rt.rivalTime = Math.round(rt.par * (0.92 + rng(rt.seed)() * 0.2)); });
const STRIPS = Array.from({ length: 12 }, (_, i) => ({ id: i, name: ['Emberford', 'Millpond', 'Gull Rock', 'Saltmarsh', 'Pine Pass', 'Eagle Shelf', 'Harbour', 'Orchard', 'Wind Gap', 'Tide Table', 'Glacier', 'Starfall'][i] + ' Strip',
  region: i % 4, weather: (i * 5) % 8, tod: i % 4, par: 90 + i * 6 }));

// ---------- persistent progress ----------
let save = { done: {}, stamps: 0, plane: 0, upgrades: [], best: {}, mode: 'campaign' };
try { const s = JSON.parse(localStorage.getItem('aurora-post') || 'null'); if (s) save = Object.assign(save, s); } catch (e) { /* fresh */ }
const persist = () => { try { localStorage.setItem('aurora-post', JSON.stringify(save)); } catch (e) { /* private mode */ } };

// ---------- audio (synth) ----------
let AC = null, muted = false;
function beep(f, d = .12, type = 'sine', g = .12, slide = 0) {
  if (muted) return; try { AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), gn = AC.createGain(); o.type = type; o.frequency.value = f;
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), AC.currentTime + d);
    gn.gain.setValueAtTime(g, AC.currentTime); gn.gain.exponentialRampToValueAtTime(.001, AC.currentTime + d);
    o.connect(gn).connect(AC.destination); o.start(); o.stop(AC.currentTime + d); } catch (e) { /* no audio */ } }
const sfx = { ring: () => { beep(880, .18, 'sine', .14); beep(1320, .25, 'sine', .1); }, drop: () => beep(520, .3, 'sine', .1, -320),
  hit: () => beep(140, .2, 'square', .12, -60), good: () => [660, 880, 1100].forEach((f, i) => setTimeout(() => beep(f, .2), i * 90)),
  stall: () => beep(980, .09, 'square', .05), click: () => beep(700, .05, 'triangle', .06) };

// ---------- game state ----------
const G = { screen: 'title', mode: 'campaign', route: ROUTES[0], strip: null, t: 0, time: 0, score: 0,
  plane: null, objectives: [], objIdx: 0, lanterns: [], cargos: [], particles: [], msg: '', msgT: 0,
  weather: WEATHERS[7], tod: TIMES[3], region: 0, grade: null, mouseSteer: false, paused: false,
  helpFrom: 'title', selRoute: 0, selPlane: save.plane || 0, daily: false, finished: false, demo: true,
  ringsHit: 0, dropsHit: 0, lanternCharge: 60, buttons: [], shake: 0, windPhase: 0 };
function newPlane(x, y, z, hdg) { const p = PLANES[G.selPlane];
  return { x, y, z, hdg, speed: 42, pitch: 0, roll: 0, throttle: .62, vs: 0, fuel: p.fuel, damage: 0,
    flaps: false, gear: false, stall: false, boost: false, cargoLeft: p.cargo, prop: 0, onGround: false }; }
function terrainH(x, y) { const reg = REGIONS[G.region];
  let h = noise2(x / 1400 + 9, y / 1400) * reg.hill + noise2(x / 420, y / 420 + 4) * reg.hill * .35;
  const edge = Math.max(0, Math.abs(x) - 3400) / 1800; h += edge * edge * 300; // valley walls / mountains
  if (G.region === 3) { const isl = noise2(x / 1100 + 51, y / 1100 + 7) + noise2(x / 380 + 3, y / 380) * .28;
    h = isl > .78 ? (isl - .78) * 620 + 4 : -7 - (0.78 - isl) * 26; } // dawn archipelago: islands in open sea
  if (G.region === 1 && x > reg.coast) h = Math.min(h, -6 - (x - reg.coast) / 60); // sea
  if (G.region === 1) { const isl = noise2(x / 900 + 30, y / 900); if (x > reg.coast && isl > .72) h = Math.max(h, (isl - .72) * 220); }
  const riverX = Math.sin(y / 1100) * 700; if (G.region === 0 || G.region === 2) { if (Math.abs(x - riverX) < 90) h = Math.min(h, 2); }
  const rw = G.objectives && G.objectives.find(o => o.type === 'runway');
  if (rw) { const d = Math.hypot(x - rw.x, y - (rw.y + rw.len / 2));
    if (d < 1500) h = lerp(rw.z, h, clamp((d - 560) / 940, 0, 1)); } // flattened strip + approach
  return h; }
function buildRoute(route, mode) {
  const r = rng(route.seed + SEED), objs = []; let x = 0, y = 0, hdg = 0;
  const n = route.rings, step = route.length / (n + 2);
  for (let i = 0; i < n; i++) { hdg += (r() - .5) * .55; hdg = clamp(hdg, -.7, .7);
    x += Math.sin(hdg) * step; y += Math.cos(hdg) * step;
    objs.push({ type: 'ring', x, y, z: 150 + r() * 190 + G.region * 60, r: 34 - Math.min(10, route.tier), done: false, hdg }); }
  for (let i = 0; i < route.drops; i++) { const at = objs[Math.floor((i + 1) * n / (route.drops + 1))];
    objs.splice(objs.indexOf(at) + 1, 0, { type: i % 2 ? 'lantern' : 'cargo', x: at.x + (r() - .5) * 500, y: at.y + 260, z: 0, r: 95, done: false }); }
  hdg = clamp(hdg, -.4, .4); const rx = x + Math.sin(hdg) * step * 1.15, ry = y + Math.cos(hdg) * step * 1.15;
  objs.push({ type: 'runway', x: rx, y: ry, z: Math.max(4, terrainH(rx, ry)), hdg, len: 640, wid: 46, done: false });
  return objs;
}
function startFlight(route, mode) {
  G.route = route; G.mode = mode; G.region = route.region; G.weather = WEATHERS[route.weather]; G.tod = TIMES[route.tod];
  G.objectives = mode === 'landing' ? [{ type: 'runway', x: 0, y: 2600, z: 6, hdg: 0, len: 640, wid: 46, done: false }]
    : buildRoute(route, mode);
  G.objIdx = 0; G.score = 0; G.time = 0; G.ringsHit = 0; G.dropsHit = 0; G.lanternCharge = 55;
  G.lanterns = []; G.cargos = []; G.particles = []; G.grade = null; G.finished = false; G.paused = false; G.demo = false;
  G.plane = newPlane(0, -500, 240 + G.region * 70, 0);
  if (mode === 'landing') { G.plane = newPlane(140, 900, 300, -.06); G.plane.speed = 40; }
  if (mode === 'free') { G.objectives = buildRoute(route, mode); }
  G.screen = 'fly'; say(mode === 'landing' ? 'Final approach — gear G, flaps F, land in the lit zone' : 'Thread the ring ahead — it charges your lanterns');
}
function say(m) { G.msg = m; G.msgT = 4; }
function currentObj() { return G.objectives[G.objIdx] || null; }
function distTo(o) { const p = G.plane; return Math.hypot(o.x - p.x, o.y - p.y, (o.z || 0) - p.z); }

// ---------- physics ----------
const keys = {};
addEventListener('keydown', e => { keys[e.key.toLowerCase()] = true; onKey(e.key); if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.preventDefault(); });
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
let mouse = { x: W / 2, y: H / 2 };
addEventListener('mousemove', e => { mouse = { x: e.clientX, y: e.clientY }; });
addEventListener('mousedown', e => { for (const b of G.buttons) if (e.clientX >= b.x && e.clientX <= b.x + b.w && e.clientY >= b.y && e.clientY <= b.y + b.h) { sfx.click(); b.fn(); return; } });

function step(dt) {
  G.t += dt; if (G.msgT > 0) G.msgT -= dt;
  const p = G.plane; if (!p) return;
  if (G.screen !== 'fly' && !G.demo) return;
  if (G.paused) return;
  const spec = PLANES[G.selPlane], up = save.upgrades.length;
  let pitchIn = 0, rollIn = 0;
  if (G.demo) { // autopilot for title backdrop: gentle S-turns over the valley
    const o = currentObj(); if (o) { const want = Math.atan2(o.x - p.x, o.y - p.y);
      let d = want - p.hdg; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
      rollIn = clamp(d * 1.6, -.8, .8); pitchIn = clamp(((o.z || 220) - p.z) / 160, -.5, .5); }
    p.throttle = .66;
  } else {
    if (keys['arrowup']) pitchIn -= 1; if (keys['arrowdown']) pitchIn += 1;
    if (keys['arrowleft'] || keys['a']) rollIn -= 1; if (keys['arrowright'] || keys['d']) rollIn += 1;
    if (G.mouseSteer) { rollIn = clamp((mouse.x - W / 2) / (W / 3), -1, 1); pitchIn = clamp((mouse.y - H / 2) / (H / 3), -1, 1); }
    if (keys['w'] || keys['shift']) p.throttle = clamp(p.throttle + dt * .55, 0, 1);
    if (keys['s'] || keys['control']) p.throttle = clamp(p.throttle - dt * .55, 0, 1);
  }
  p.boost = !G.demo && keys[' '] && G.lanternCharge > 0;
  if (p.boost) G.lanternCharge = Math.max(0, G.lanternCharge - dt * 16);
  const stallSpeed = (p.flaps ? 19 : 26) - Math.min(4, up * .2);
  p.stall = p.speed < stallSpeed && !p.onGround;
  p.roll = lerp(p.roll, rollIn * .95, dt * 3.2);
  p.pitch = lerp(p.pitch, pitchIn * .34 - (p.stall ? .4 : 0), dt * 2.6);
  p.hdg += Math.sin(p.roll) * dt * .62 * spec.agility * clamp(p.speed / 45, .4, 1.3);
  const vmax = spec.vmax + up * .8 + (p.boost ? 26 : 0);
  const target = p.throttle * vmax - Math.sin(p.pitch) * 34 - (p.flaps ? 5 : 0) - (p.gear ? 3 : 0);
  p.speed += clamp(target - p.speed, -dt * 14, dt * 9);
  p.speed = clamp(p.speed, 6, vmax + 30);
  G.windPhase += dt; const gust = Math.sin(G.windPhase * .7) * G.weather.wind + Math.sin(G.windPhase * 2.3) * G.weather.turb * 7;
  p.vs = Math.sin(p.pitch) * p.speed * .62 - (p.stall ? 13 : 0) + Math.sin(G.windPhase * 3.1) * G.weather.turb * 4;
  p.x += (Math.sin(p.hdg) * p.speed + gust * .35) * dt;
  p.y += Math.cos(p.hdg) * p.speed * dt;
  p.z += p.vs * dt; p.prop += dt * (6 + p.throttle * 40);
  p.fuel = Math.max(0, p.fuel - dt * (0.22 + p.throttle * .5));
  if (p.fuel <= 0) p.throttle = Math.min(p.throttle, .12);
  if (p.stall && Math.floor(G.t * 2) !== Math.floor((G.t - dt) * 2)) sfx.stall();
  const ground = terrainH(p.x, p.y);
  const rw = G.objectives.find(o => o.type === 'runway');
  const onStrip = rw && Math.abs((p.x - rw.x) * Math.cos(rw.hdg) - (p.y - rw.y) * Math.sin(rw.hdg)) < rw.wid / 2 + 6
    && ((p.x - rw.x) * Math.sin(rw.hdg) + (p.y - rw.y) * Math.cos(rw.hdg)) > -40
    && ((p.x - rw.x) * Math.sin(rw.hdg) + (p.y - rw.y) * Math.cos(rw.hdg)) < rw.len;
  if (p.z <= ground + 3 || (onStrip && p.z <= rw.z + 3)) {
    if (onStrip && p.gear && p.vs > -9 && p.speed < 58) { land(rw); return; }
    if (!G.demo) { p.damage += Math.max(8, -p.vs * 2.2); sfx.hit(); G.shake = .5; say('Terrain scrape! Damage ' + Math.round(p.damage) + '%');
      p.z = ground + 26; p.pitch = Math.max(p.pitch, .18); p.speed *= .82;
      if (p.damage >= 100) { G.screen = 'crash'; sfx.hit(); return; } }
    else p.z = ground + 60;
  }
  p.z = clamp(p.z, 2, 1400);
  // falling lanterns / cargo
  for (const L of G.lanterns) { L.z -= dt * 7; L.x += gust * dt * .5; if (L.z < terrainH(L.x, L.y) + 2) L.z = terrainH(L.x, L.y) + 2; }
  for (const C of G.cargos) if (!C.landed) { C.z -= dt * 26; C.x += Math.sin(p.hdg) * dt * 4; if (C.z <= terrainH(C.x, C.y) + 2) { C.landed = true; scoreDrop(C); } }
  G.particles = G.particles.filter(q => (q.life -= dt) > 0);
  for (const q of G.particles) { q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; }
  if (G.demo) { const o = currentObj(); if (o && distTo(o) < 90) { G.objIdx = (G.objIdx + 1) % Math.max(1, G.objectives.length - 1); }
    if (p.y > 9000) { p.y = -500; p.x = 0; G.objIdx = 0; } return; }
  G.time += dt;
  checkObjectives();
}
function burst(x, y, z, col) { for (let i = 0; i < 26; i++) { const a = Math.random() * TAU, s = 8 + Math.random() * 22;
  G.particles.push({ x, y, z, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: (Math.random() - .3) * 18, life: .9, col }); } }
function checkObjectives() {
  const o = currentObj(), p = G.plane; if (!o) return;
  if (o.type === 'ring') { const d = distTo(o);
    if (d < o.r + 14) { o.done = true; G.ringsHit++; G.objIdx++; G.lanternCharge = clamp(G.lanternCharge + 34, 0, 100);
      const pts = 300 + Math.round(p.speed * 4); G.score += pts; burst(o.x, o.y, o.z, '#ffd94d'); sfx.ring();
      say('Ring threaded +' + pts + ' — lanterns charged ' + Math.round(G.lanternCharge) + '%'); }
    else if ((o.x - p.x) * Math.sin(p.hdg) + (o.y - p.y) * Math.cos(p.hdg) < -260) { o.done = true; G.objIdx++; say('Ring missed — next objective marked'); } }
  if ((o.type === 'cargo' || o.type === 'lantern') && Math.hypot(o.x - p.x, o.y - p.y) < 60 && !o.hinted) { o.hinted = true; say(o.type === 'cargo' ? 'Press Q to drop the mail cargo in the circle' : 'Press E to drop a lantern in the circle'); }
}
function scoreDrop(C) { const o = currentObj();
  if (o && (o.type === 'cargo' || o.type === 'lantern') && Math.hypot(o.x - C.x, o.y - C.y) < o.r) {
    o.done = true; G.objIdx++; G.dropsHit++; G.score += 500; sfx.good(); say('Delivery on target +500 — the village lights up'); }
  else say('Cargo down outside the circle'); }
function dropLantern() { const p = G.plane; if (G.lanternCharge < 12) { say('Lanterns need charge — thread a ring first'); return; }
  G.lanternCharge -= 12; G.lanterns.push({ x: p.x, y: p.y, z: p.z - 4 }); sfx.drop();
  const o = currentObj(); if (o && o.type === 'lantern' && Math.hypot(o.x - p.x, o.y - p.y) < o.r + 130) {
    o.done = true; G.objIdx++; G.dropsHit++; G.score += 500; sfx.good(); say('Lantern dropped +500 — runway lights grow'); } }
function dropCargo() { const p = G.plane; if (p.cargoLeft <= 0) { say('Cargo bay empty'); return; }
  p.cargoLeft--; G.cargos.push({ x: p.x, y: p.y, z: p.z - 4, landed: false }); sfx.drop(); say('Mail cargo away!'); }
function land(rw) { const p = G.plane;
  const along = (p.x - rw.x) * Math.sin(rw.hdg) + (p.y - rw.y) * Math.cos(rw.hdg);
  const zone = along < rw.len * .3 ? 40 : along < rw.len * .55 ? 28 : 14;
  const soft = clamp(35 + p.vs * 4, 0, 35), slow = clamp(25 - Math.max(0, p.speed - 30) * .8, 0, 25);
  const total = Math.round(zone + soft + slow);
  const grade = total >= 88 ? 'S' : total >= 72 ? 'A' : total >= 52 ? 'B' : 'C';
  G.grade = { grade, total, zone, soft: Math.round(soft), slow: Math.round(slow), vs: p.vs, speed: p.speed, along: Math.round(along) };
  G.score += total * 12; G.finished = true; p.onGround = true; sfx.good();
  const medal = G.time <= G.route.par ? 'Gold' : G.time <= G.route.par * 1.25 ? 'Silver' : G.time <= G.route.par * 1.6 ? 'Bronze' : '—';
  G.grade.medal = medal; G.grade.beatRival = G.time < G.route.rivalTime;
  if (G.mode === 'campaign' || G.mode === 'daily') { save.done[G.route.id] = grade;
    save.best[G.route.id] = Math.max(save.best[G.route.id] || 0, G.score);
    save.stamps = Math.min(240, Object.keys(save.done).length * 5 + G.ringsHit); persist(); }
  G.screen = 'grade';
}

// ---------- rendering ----------
function project(x, y, z) { const p = G.plane, dx = x - p.x, dy = y - p.y;
  const fwd = dx * Math.sin(p.hdg) + dy * Math.cos(p.hdg), lat = dx * Math.cos(p.hdg) - dy * Math.sin(p.hdg);
  if (fwd < 8) return null; const F = H * 1.05, camZ = p.z + 14;
  let sx = W / 2 + lat / fwd * F, sy = H * .52 - (z - camZ) / fwd * F + p.pitch * H * .55;
  const ca = Math.cos(-p.roll * .55), sa = Math.sin(-p.roll * .55), ox = sx - W / 2, oy = sy - H * .52;
  return { x: W / 2 + ox * ca - oy * sa, y: H * .52 + ox * sa + oy * ca, fwd, s: F / fwd }; }
function shade(hex, f) { const n = parseInt(hex.slice(1), 16);
  const r = clamp(((n >> 16) & 255) * f, 0, 255), g = clamp(((n >> 8) & 255) * f, 0, 255), b = clamp((n & 255) * f, 0, 255);
  return `rgb(${r|0},${g|0},${b|0})`; }
function drawSky() { const tod = G.tod, g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, tod.sky[0]); g.addColorStop(.5, tod.sky[1]); g.addColorStop(.74, tod.sky[2]); g.addColorStop(1, tod.sky[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // warm horizon glow (dawn/dusk/night valley light) so terrain silhouettes read
  const hg = ctx.createRadialGradient(W / 2, H * .62, 40, W / 2, H * .62, W * .62);
  hg.addColorStop(0, tod.name === 'Midday' ? 'rgba(255,250,220,.35)' : 'rgba(255,170,90,.42)');
  hg.addColorStop(1, 'rgba(255,170,90,0)'); ctx.fillStyle = hg; ctx.fillRect(0, 0, W, H);
  const r = rng(SEED + 5);
  if (tod.name === 'Night' || tod.name === 'Dusk' || G.weather.name === 'Aurora Night') {
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 240; i++) { ctx.globalAlpha = .3 + r() * .7; const sz = r() > .92 ? 3 : 2; ctx.fillRect(r() * W, r() * H * .55, sz, sz); }
    ctx.globalAlpha = 1;
    // AURORA CURTAINS: three waving ribbons with vertical rays, green -> teal -> violet
    const auroraA = G.weather.name === 'Aurora Night' || tod.name === 'Night' ? 1 : .45;
    for (let band = 0; band < 3; band++) {
      const baseY = 34 + band * 58, amp = 44 - band * 8, phase = G.t * .22 + band * 2.1;
      const top = [], bot = [];
      for (let x = -40; x <= W + 40; x += 18) {
        const wave = Math.sin(x / 300 + phase) * amp + Math.sin(x / 113 + phase * 1.7) * 15;
        top.push([x, baseY + wave]); bot.push([x, baseY + wave + 118 - band * 22 + Math.sin(x / 170 + phase) * 26]);
      }
      const grad = ctx.createLinearGradient(0, baseY - amp, 0, baseY + 150);
      const cols = [['rgba(70,255,170,', 'rgba(60,220,255,', 'rgba(170,110,255,'],
                    ['rgba(90,255,200,', 'rgba(90,190,255,', 'rgba(200,130,255,'],
                    ['rgba(120,255,215,', 'rgba(140,170,255,', 'rgba(220,150,255,']][band];
      grad.addColorStop(0, cols[0] + (.34 * auroraA) + ')');
      grad.addColorStop(.55, cols[1] + (.22 * auroraA) + ')');
      grad.addColorStop(1, cols[2] + '0)');
      ctx.beginPath(); top.forEach((pt, i) => i ? ctx.lineTo(pt[0], pt[1]) : ctx.moveTo(pt[0], pt[1]));
      for (let i = bot.length - 1; i >= 0; i--) ctx.lineTo(bot[i][0], bot[i][1]);
      ctx.closePath(); ctx.fillStyle = grad; ctx.fill();
      // vertical rays inside the curtain
      ctx.save(); ctx.clip(); ctx.lineWidth = 11; ctx.lineCap = 'round';
      for (let x = -40; x <= W + 40; x += 34) {
        if (hash2(Math.floor(x / 34), band * 7 + 3) < .3) continue;
        const wave = Math.sin(x / 300 + phase) * amp + Math.sin(x / 113 + phase * 1.7) * 15;
        const rayA = (.035 + .055 * (0.5 + 0.5 * Math.sin(x / 61 + G.t * .9 + band))) * auroraA;
        ctx.strokeStyle = 'rgba(190,255,225,' + rayA.toFixed(3) + ')';
        ctx.beginPath(); ctx.moveTo(x, baseY + wave - 6); ctx.lineTo(x + 14, baseY + wave + 128 - band * 22); ctx.stroke();
      }
      ctx.restore();
      // bright lower edge of the curtain
      ctx.beginPath(); bot.forEach((pt, i) => i ? ctx.lineTo(pt[0], pt[1]) : ctx.moveTo(pt[0], pt[1]));
      ctx.strokeStyle = 'rgba(150,255,210,' + (.5 * auroraA) + ')'; ctx.lineWidth = 3; ctx.stroke();
    }
    // moon with halo
    const mx2 = W * .865, my2 = H * .115;
    const mg = ctx.createRadialGradient(mx2, my2, 8, mx2, my2, 92);
    mg.addColorStop(0, 'rgba(250,242,214,.5)'); mg.addColorStop(1, 'rgba(250,242,214,0)');
    ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(mx2, my2, 92, 0, TAU); ctx.fill();
    ctx.fillStyle = '#f7efda'; ctx.beginPath(); ctx.arc(mx2, my2, 27, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(210,200,175,.55)';
    for (const [ox, oy, rr] of [[-8, -4, 6], [7, 8, 5], [2, -12, 4]]) { ctx.beginPath(); ctx.arc(mx2 + ox, my2 + oy, rr, 0, TAU); ctx.fill(); }
  } else {
    const sx2 = W * .82, sy2 = H * (tod.name === 'Midday' ? .15 : .32);
    const sg = ctx.createRadialGradient(sx2, sy2, 10, sx2, sy2, 150);
    sg.addColorStop(0, 'rgba(255,240,195,.85)'); sg.addColorStop(1, 'rgba(255,240,195,0)');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sx2, sy2, 150, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,240,200,.98)'; ctx.beginPath(); ctx.arc(sx2, sy2, 36, 0, TAU); ctx.fill();
  }
  // distant snow-capped mountain silhouettes (parallax, two ridges)
  for (const [par, col, base, snow] of [[.1, 'rgba(52,72,122,.72)', .545, 'rgba(225,238,252,.85)'], [.22, 'rgba(34,54,88,.92)', .585, 'rgba(240,248,255,.95)']]) {
    const off = (G.plane ? G.plane.hdg * 900 * par : 0), pts = [];
    for (let x = 0; x <= W; x += 32) pts.push([x, H * base - (noise2((x + off) / 280, par * 40) * 138 + 30) * (G.region === 2 ? 1.4 : 1)]);
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, H);
    pts.forEach(pt => ctx.lineTo(pt[0], pt[1])); ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
    ctx.fillStyle = snow;
    for (let i = 1; i < pts.length - 1; i++) if (pts[i][1] < pts[i - 1][1] && pts[i][1] < pts[i + 1][1] && pts[i][1] < H * base - 78) {
      ctx.beginPath(); ctx.moveTo(pts[i][0], pts[i][1]);
      ctx.lineTo(pts[i][0] - 17, pts[i][1] + 19); ctx.lineTo(pts[i][0] - 6, pts[i][1] + 14);
      ctx.lineTo(pts[i][0] + 4, pts[i][1] + 20); ctx.lineTo(pts[i][0] + 17, pts[i][1] + 17); ctx.closePath(); ctx.fill(); }
  }
}
function drawTerrain() { const p = G.plane, reg = REGIONS[G.region], amb = G.tod.amb;
  const rows = []; for (let d = 55; d < G.weather.vis; d *= 1.17) rows.push(d);
  const cols = 25, span = d => Math.max(680, d * 1.14);
  const grid = rows.map(d => { const row = [];
    for (let c = 0; c <= cols; c++) { const lat = (c / cols - .5) * 2 * span(d);
      const x = p.x + Math.sin(p.hdg) * d + Math.cos(p.hdg) * lat, y = p.y + Math.cos(p.hdg) * d - Math.sin(p.hdg) * lat;
      row.push({ x, y, z: terrainH(x, y), d, lat }); } return row; });
  for (let ri = grid.length - 2; ri >= 0; ri--) for (let c = 0; c < cols; c++) {
    const a = grid[ri][c], b = grid[ri][c + 1], d2 = grid[ri + 1][c + 1], e = grid[ri + 1][c];
    const pa = project(a.x, a.y, a.z), pb = project(b.x, b.y, b.z), pd = project(d2.x, d2.y, d2.z), pe = project(e.x, e.y, e.z);
    if (!pa || !pb || !pd || !pe) continue;
    const mx = (a.x + d2.x) / 2, my = (a.y + d2.y) / 2, mz = (a.z + d2.z) / 2;
    const riverX = Math.sin(my / 1100) * 700;
    let col, water = false;
    if (mz < 0 || ((G.region === 1 || G.region === 3) && mz <= 1)) { col = reg.water; water = true; }
    else if ((G.region === 0 || G.region === 2) && Math.abs(mx - riverX) < 95) { col = reg.water; water = true; }
    else if (mz > 400) col = '#e8eff7'; else if (mz > 265) col = '#7d8d80';
    else if (mz < 9 && (G.region === 1 || G.region === 3)) col = '#d9bd7f'; // sandy shore
    else { const fx = Math.floor(mx / 430), fy = Math.floor(my / 430);
      col = reg.ground[Math.floor(hash2(fx, fy) * reg.ground.length) % reg.ground.length];
      const fh = hash2(fx * 3 + 1, fy * 3);
      if (fh > .88) col = '#a87f4c'; else if (fh > .8) col = '#7fae4e'; } // ploughed / young crop fields
    const fogF = clamp(1 - a.d / G.weather.vis, .1, 1);
    const slope = clamp(1 + (a.z - e.z) / 260, .72, 1.22); // sun-facing slope shading
    let f = (amb * .62 + .5) * (.62 + .38 * fogF) * slope;
    if (water) f *= 1.12 + (hash2(Math.floor(mx / 180), Math.floor(my / 180)) > .82 ? .38 : 0); // water glints
    ctx.fillStyle = shade(col, f);
    ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.lineTo(pd.x, pd.y); ctx.lineTo(pe.x, pe.y); ctx.closePath(); ctx.fill();
  }
  // RIVER RIBBON: bright winding water with pale banks (valley / passes)
  if (G.region === 0 || G.region === 2) {
    const y0 = Math.floor((p.y - 300) / 200) * 200;
    for (const [wid, col] of [[122, 'rgba(226,208,160,.5)'], [82, shade(reg.water, 1.08)], [30, 'rgba(170,220,245,.6)']]) {
      ctx.strokeStyle = col; ctx.lineCap = 'round';
      for (let yy = y0; yy < p.y + 7200; yy += 200) {
        const p1 = project(Math.sin(yy / 1100) * 700, yy, 3), p2 = project(Math.sin((yy + 200) / 1100) * 700, yy + 200, 3);
        if (!p1 || !p2) continue; ctx.lineWidth = clamp(wid * p1.s, 1, 90);
        ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke(); }
    }
    // lantern-lit bridges across the river
    for (let yy = Math.floor((p.y - 300) / 1700) * 1700 + 900; yy < p.y + 7000; yy += 1700) {
      const rx = Math.sin(yy / 1100) * 700;
      const b1 = project(rx - 150, yy, 14), b2 = project(rx + 150, yy, 14);
      if (!b1 || !b2 || b1.fwd > 5600) continue;
      ctx.strokeStyle = '#8a6a4a'; ctx.lineWidth = clamp(11 * b1.s, 2, 14);
      ctx.beginPath(); ctx.moveTo(b1.x, b1.y); ctx.quadraticCurveTo((b1.x + b2.x) / 2, Math.min(b1.y, b2.y) - clamp(26 * b1.s, 3, 26), b2.x, b2.y); ctx.stroke();
      for (let i = 0; i <= 4; i++) { const lx = rx - 150 + i * 75, lp = project(lx, yy, 26 + Math.sin(i / 4 * Math.PI) * 16);
        if (!lp) continue; ctx.fillStyle = 'rgba(255,200,100,.4)'; ctx.beginPath(); ctx.arc(lp.x, lp.y, clamp(lp.s * 8, 2, 14), 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffe2a0'; ctx.beginPath(); ctx.arc(lp.x, lp.y, clamp(lp.s * 3, 1.2, 5), 0, TAU); ctx.fill(); }
    }
  }
  // VALLEY ROAD with lantern dots, offset from the river
  if (G.region !== 3) {
    const y0 = Math.floor((p.y - 300) / 200) * 200;
    ctx.strokeStyle = 'rgba(214,192,150,.8)'; ctx.lineCap = 'round';
    for (let yy = y0; yy < p.y + 6800; yy += 200) {
      const rx = yy => Math.sin(yy / 1100) * 700 + 430 + Math.sin(yy / 640) * 90;
      const p1 = project(rx(yy), yy, terrainH(rx(yy), yy) + 2), p2 = project(rx(yy + 200), yy + 200, terrainH(rx(yy + 200), yy + 200) + 2);
      if (!p1 || !p2) continue; ctx.lineWidth = clamp(17 * p1.s, 1, 20);
      ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke(); }
    for (let yy = Math.floor((p.y - 300) / 340) * 340; yy < p.y + 6200; yy += 340) {
      const rx = Math.sin(yy / 1100) * 700 + 452 + Math.sin(yy / 640) * 90;
      const lp = project(rx, yy, terrainH(rx, yy) + 9); if (!lp || lp.fwd > 5200) continue;
      ctx.fillStyle = 'rgba(255,200,100,.42)'; ctx.beginPath(); ctx.arc(lp.x, lp.y, clamp(lp.s * 8, 2, 15), 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffe6ae'; ctx.beginPath(); ctx.arc(lp.x, lp.y, clamp(lp.s * 3, 1.2, 5.5), 0, TAU); ctx.fill(); }
  }
  // villages (lit houses), tree clusters, lighthouse on the coast
  const cell = 460, cx0 = Math.floor(p.x / cell), cy0 = Math.floor(p.y / cell);
  for (let ix = cx0 - 7; ix <= cx0 + 7; ix++) for (let iy = cy0 - 6; iy <= cy0 + 12; iy++) {
    const h = hash2(ix, iy); if (h < .5) continue;
    const x = ix * cell + h * 300, y = iy * cell + hash2(iy, ix) * 300, z = terrainH(x, y);
    if (z < 2) continue; const pr = project(x, y, z); if (!pr || pr.fwd > 5600) continue;
    if (h > .88) { // village: house blocks with warm windows + glow
      for (let i = 0; i < 13; i++) { const lx = x + (hash2(ix * 9 + i, iy) - .5) * 300, ly = y + (hash2(iy * 9 + i, ix) - .5) * 300;
        const lz = terrainH(lx, ly); if (lz < 2) continue; const lp = project(lx, ly, lz); if (!lp) continue;
        const hw = clamp(lp.s * 26, 2, 30), hh = clamp(lp.s * 17, 1.6, 20);
        ctx.fillStyle = shade('#e8dcc4', amb * .7 + .45); ctx.fillRect(lp.x - hw / 2, lp.y - hh, hw, hh);
        ctx.fillStyle = shade('#9a4a3a', amb * .7 + .45);
        ctx.beginPath(); ctx.moveTo(lp.x - hw * .62, lp.y - hh); ctx.lineTo(lp.x, lp.y - hh * 1.55); ctx.lineTo(lp.x + hw * .62, lp.y - hh); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,205,105,.95)';
        const ws = clamp(lp.s * 4.5, 1.1, 5);
        ctx.fillRect(lp.x - hw * .3, lp.y - hh * .68, ws, ws); ctx.fillRect(lp.x + hw * .14, lp.y - hh * .68, ws, ws);
        ctx.fillStyle = 'rgba(255,200,100,.28)'; ctx.beginPath(); ctx.arc(lp.x, lp.y - hh * .5, clamp(lp.s * 15, 2.5, 24), 0, TAU); ctx.fill(); }
    } else if (pr.fwd < 3000) { // conifer cluster
      const n = 3 + Math.floor(h * 6);
      for (let i = 0; i < n; i++) { const lx = x + (hash2(ix * 7 + i, iy * 3) - .5) * 190, ly = y + (hash2(iy * 7 + i, ix * 3) - .5) * 190;
        const lz = terrainH(lx, ly); if (lz < 2) continue; const lp = project(lx, ly, lz); if (!lp) continue;
        const s2 = clamp(lp.s * (20 + hash2(i, ix) * 13), 2.5, 38);
        ctx.fillStyle = shade('#5a4230', amb + .2); ctx.fillRect(lp.x - s2 * .05, lp.y - s2 * .22, s2 * .1, s2 * .22);
        ctx.fillStyle = shade(i % 3 ? '#1f5c38' : '#2a7044', amb * .75 + .5);
        for (let tier = 0; tier < 3; tier++) { const tw = s2 * (.46 - tier * .11), ty = lp.y - s2 * (.18 + tier * .27);
          ctx.beginPath(); ctx.moveTo(lp.x, ty - s2 * .34); ctx.lineTo(lp.x - tw, ty); ctx.lineTo(lp.x + tw, ty); ctx.closePath(); ctx.fill(); } }
    }
  }
  if (G.region === 1 || G.region === 3) { // lighthouse with sweeping beam
    const lx = G.region === 1 ? 1150 : -620, ly = Math.floor((p.y + 2400) / 5200) * 5200 + 1600;
    const lz = Math.max(terrainH(lx, ly), 4), lp = project(lx, ly, lz);
    if (lp && lp.fwd < 7000) { const s2 = clamp(lp.s, .12, 1.5);
      ctx.fillStyle = 'rgba(255,240,190,.20)';
      const ba = Math.sin(G.t * .55) * .8;
      ctx.beginPath(); ctx.moveTo(lp.x, lp.y - 118 * s2);
      ctx.lineTo(lp.x + Math.sin(ba - .16) * 520 * s2, lp.y - 118 * s2 - Math.cos(ba - .16) * 60 * s2);
      ctx.lineTo(lp.x + Math.sin(ba + .16) * 520 * s2, lp.y - 118 * s2 - Math.cos(ba + .16) * 60 * s2);
      ctx.closePath(); ctx.fill();
      for (let i = 0; i < 5; i++) { ctx.fillStyle = i % 2 ? '#c94f42' : '#f2ead8';
        const w2 = (30 - i * 3.4) * s2; ctx.fillRect(lp.x - w2 / 2, lp.y - (i + 1) * 23 * s2, w2, 23 * s2); }
      ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(lp.x, lp.y - 118 * s2, 9 * s2 + 2, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,233,168,.35)'; ctx.beginPath(); ctx.arc(lp.x, lp.y - 118 * s2, 30 * s2 + 5, 0, TAU); ctx.fill(); }
  }
  // soft high clouds (light, never dark blobs at the horizon)
  for (let i = 0; i < 13; i++) { const cx = p.x + (hash2(i, 77) - .5) * 7600 + Math.sin(G.t * .01 + i) * 200,
      cy = p.y + hash2(i, 78) * 6800 - 600, cz = 920 + hash2(i, 79) * 360;
    const pr = project(cx, cy, cz); if (!pr) continue; const s2 = clamp(pr.s * 240, 22, 250);
    ctx.fillStyle = G.tod.name === 'Night' ? 'rgba(185,205,245,.09)' : 'rgba(255,255,255,.55)';
    for (const [ox, oy, rr] of [[0, 0, 1], [-.7, .16, .68], [.7, .13, .74], [-.3, -.14, .6], [.35, -.12, .62]]) {
      ctx.beginPath(); ctx.ellipse(pr.x + ox * s2, pr.y + oy * s2 * .3, s2 * rr, s2 * .24 * rr, 0, 0, TAU); ctx.fill(); } }
}
function drawRunway(rw) { const c = Math.cos(rw.hdg), s = Math.sin(rw.hdg);
  const pt = (along, lat, z = 0) => project(rw.x + s * along + c * lat, rw.y + c * along - s * lat, rw.z + z);
  const a = pt(0, -rw.wid / 2), b = pt(0, rw.wid / 2), d = pt(rw.len, rw.wid / 2), e = pt(rw.len, -rw.wid / 2);
  if (!a || !b || !d || !e) return;
  // approach light line reaching toward the pilot (sequenced flashers)
  for (let al = -420; al < 0; al += 60) { const lp = pt(al, 0, 2); if (!lp) continue;
    const flash = ((G.t * 2.2 + al / 60) % 7 + 7) % 7 < 1.4;
    ctx.fillStyle = flash ? 'rgba(255,255,240,.95)' : 'rgba(255,225,170,.75)';
    ctx.beginPath(); ctx.arc(lp.x, lp.y, clamp(lp.s * (flash ? 5 : 3.2), 1.6, 9), 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,220,150,.3)'; ctx.beginPath(); ctx.arc(lp.x, lp.y, clamp(lp.s * 10, 3, 20), 0, TAU); ctx.fill(); }
  // apron glow under the strip so it reads from far away
  ctx.fillStyle = 'rgba(255,196,100,.16)';
  const ga = pt(-26, -rw.wid / 2 - 30), gb = pt(-26, rw.wid / 2 + 30), gd = pt(rw.len + 26, rw.wid / 2 + 30), ge = pt(rw.len + 26, -rw.wid / 2 - 30);
  if (ga && gb && gd && ge) { ctx.beginPath(); ctx.moveTo(ga.x, ga.y); ctx.lineTo(gb.x, gb.y); ctx.lineTo(gd.x, gd.y); ctx.lineTo(ge.x, ge.y); ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = '#3d4454'; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(d.x, d.y); ctx.lineTo(e.x, e.y); ctx.closePath(); ctx.fill();
  // touchdown zone (lit amber) + threshold bar (green) + far end (red)
  const z1 = pt(rw.len * .06, -rw.wid / 2), z2 = pt(rw.len * .06, rw.wid / 2), z3 = pt(rw.len * .3, rw.wid / 2), z4 = pt(rw.len * .3, -rw.wid / 2);
  if (z1 && z2 && z3 && z4) { ctx.fillStyle = 'rgba(255,180,60,.6)'; ctx.beginPath(); ctx.moveTo(z1.x, z1.y); ctx.lineTo(z2.x, z2.y); ctx.lineTo(z3.x, z3.y); ctx.lineTo(z4.x, z4.y); ctx.closePath(); ctx.fill(); }
  ctx.strokeStyle = '#4dff88'; ctx.lineWidth = clamp(7 * a.s, 2.5, 10);
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.strokeStyle = '#ff5544'; ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(d.x, d.y); ctx.stroke();
  // piano-key threshold markings + centreline dashes + edge lines
  ctx.strokeStyle = 'rgba(255,255,255,.95)';
  for (let i = -3; i <= 3; i++) { const p1 = pt(14, i * rw.wid / 8.4), p2 = pt(64, i * rw.wid / 8.4);
    if (p1 && p2) { ctx.lineWidth = clamp(4.4 * p1.s, 1.4, 7); ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke(); } }
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(e.x, e.y); ctx.moveTo(b.x, b.y); ctx.lineTo(d.x, d.y); ctx.stroke();
  ctx.lineWidth = 2.4;
  for (let al = 92; al < rw.len - 30; al += 70) { const p1 = pt(al, 0), p2 = pt(al + 36, 0); if (p1 && p2) { ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke(); } }
  // edge + threshold lanterns (the lights the valley gets) — big warm halos
  for (let al = 0; al <= rw.len; al += 58) for (const lat of [-rw.wid / 2 - 5, rw.wid / 2 + 5]) {
    const lp = pt(al, lat, 3); if (!lp) continue; const r = clamp(lp.s * 3.6, 1.8, 8);
    ctx.fillStyle = 'rgba(255,190,80,.4)'; ctx.beginPath(); ctx.arc(lp.x, lp.y, r * 3, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffe2a0'; ctx.beginPath(); ctx.arc(lp.x, lp.y, r, 0, TAU); ctx.fill(); }
  // windsock beside the threshold
  const wp = pt(46, rw.wid / 2 + 42, 0);
  if (wp && wp.fwd < 3200) { const s2 = clamp(wp.s, .12, .95);
    ctx.strokeStyle = '#e8e2d2'; ctx.lineWidth = 3 * s2 + 1;
    ctx.beginPath(); ctx.moveTo(wp.x, wp.y); ctx.lineTo(wp.x, wp.y - 52 * s2); ctx.stroke();
    const wa = Math.sin(G.t * 2.4) * .25 + G.weather.wind / 60;
    ctx.fillStyle = '#ff8a3c'; ctx.beginPath();
    ctx.moveTo(wp.x, wp.y - 52 * s2); ctx.lineTo(wp.x + Math.cos(wa) * 44 * s2, wp.y - 52 * s2 + Math.sin(wa) * 20 * s2 + 6 * s2);
    ctx.lineTo(wp.x, wp.y - 40 * s2); ctx.closePath(); ctx.fill(); }
  // PAPI-style glide lights: white = high, red = low
  const p = G.plane, dist = Math.max(1, Math.hypot(rw.x - p.x, rw.y - p.y)), ideal = dist * .052 + rw.z;
  for (let i = 0; i < 4; i++) { const lp = pt(10, -rw.wid / 2 - 16 - i * 9, 3); if (!lp) continue;
    const white = p.z > ideal + (i - 1.5) * 9;
    ctx.fillStyle = white ? '#ffffff' : '#ff4444'; ctx.beginPath(); ctx.arc(lp.x, lp.y, clamp(lp.s * 4, 2.2, 7), 0, TAU); ctx.fill(); }
}
function drawObjectives() { const o = currentObj();
  for (const ob of G.objectives) { if (ob.type === 'runway') drawRunway(ob); }
  // upcoming rings faint in the distance so the route reads ahead
  for (const ob of G.objectives) { if (ob.type !== 'ring' || ob === o || ob.done) continue;
    const pr = project(ob.x, ob.y, ob.z); if (!pr || pr.fwd > 6500) continue;
    const r = clamp(ob.r * pr.s, 3, 300);
    ctx.strokeStyle = 'rgba(255,217,77,.4)'; ctx.lineWidth = clamp(r * .09, 1.6, 8);
    ctx.beginPath(); ctx.arc(pr.x, pr.y, r, 0, TAU); ctx.stroke(); }
  for (const L of G.lanterns) { const pr = project(L.x, L.y, L.z); if (!pr) continue;
    ctx.fillStyle = 'rgba(255,190,80,.42)'; ctx.beginPath(); ctx.arc(pr.x, pr.y, clamp(pr.s * 10, 3, 24), 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffe2a0'; ctx.beginPath(); ctx.arc(pr.x, pr.y, clamp(pr.s * 3.2, 1.5, 7), 0, TAU); ctx.fill(); }
  for (const C of G.cargos) { const pr = project(C.x, C.y, C.z); if (!pr) continue;
    ctx.fillStyle = '#c98a4b'; const s = clamp(pr.s * 7, 2, 16); ctx.fillRect(pr.x - s / 2, pr.y - s / 2, s, s * .7); }
  for (const q of G.particles) { const pr = project(q.x, q.y, q.z); if (!pr) continue;
    ctx.fillStyle = q.col; ctx.globalAlpha = clamp(q.life, 0, 1); ctx.beginPath(); ctx.arc(pr.x, pr.y, 3.4, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
  if (!o) return;
  if (o.type === 'ring') { const pr = project(o.x, o.y, o.z);
    if (pr) { const r = clamp(o.r * pr.s, 6, 420), pulse = 1 + Math.sin(G.t * 4) * .035;
      // light pillar so the ring is findable from far away
      ctx.fillStyle = 'rgba(255,210,90,.13)';
      ctx.beginPath(); ctx.moveTo(pr.x - r * .16, pr.y + r); ctx.lineTo(pr.x + r * .16, pr.y + r);
      ctx.lineTo(pr.x + r * .05, pr.y - r * 3.4); ctx.lineTo(pr.x - r * .05, pr.y - r * 3.4); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,190,60,.4)'; ctx.lineWidth = clamp(r * .2, 4, 30);
      ctx.beginPath(); ctx.arc(pr.x, pr.y, r * pulse, 0, TAU); ctx.stroke();
      ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = clamp(r * .085, 2.4, 13);
      ctx.beginPath(); ctx.arc(pr.x, pr.y, r * pulse, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,250,225,.95)'; ctx.lineWidth = clamp(r * .03, 1.2, 5);
      ctx.beginPath(); ctx.arc(pr.x, pr.y, r * pulse, 0, TAU); ctx.stroke();
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + G.t * .8;
        const bx = pr.x + Math.cos(a) * r, by = pr.y + Math.sin(a) * r;
        ctx.fillStyle = 'rgba(255,220,120,.45)'; ctx.beginPath(); ctx.arc(bx, by, clamp(r * .1, 3, 13), 0, TAU); ctx.fill();
        ctx.fillStyle = '#fff6d8'; ctx.beginPath(); ctx.arc(bx, by, clamp(r * .05, 2, 7), 0, TAU); ctx.fill(); } } }
  if (o.type === 'cargo' || o.type === 'lantern') { const pr = project(o.x, o.y, terrainH(o.x, o.y) + 4);
    if (pr) { const r = clamp(o.r * pr.s, 8, 380);
      ctx.fillStyle = 'rgba(255,215,110,.14)'; ctx.beginPath(); ctx.ellipse(pr.x, pr.y, r, r * .34, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = o.type === 'cargo' ? '#7fe0c3' : '#ffd94d'; ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.ellipse(pr.x, pr.y, r, r * .34, 0, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(pr.x, pr.y, r * .55, r * .19, 0, 0, TAU); ctx.stroke();
      // corner lanterns around the drop circle
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU;
        ctx.fillStyle = '#ffe2a0'; ctx.beginPath();
        ctx.arc(pr.x + Math.cos(a) * r, pr.y + Math.sin(a) * r * .34, clamp(r * .045, 2, 7), 0, TAU); ctx.fill(); }
      ctx.fillStyle = 'rgba(255,220,120,.95)'; ctx.font = 'bold 17px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(o.type === 'cargo' ? 'DROP MAIL  Q' : 'DROP LANTERN  E', pr.x, pr.y - r * .4 - 8); } }
}
function drawPlane() { const p = G.plane, spec = PLANES[G.selPlane];
  const cx = W / 2, cy = H * .685 + Math.sin(G.t * 2.1) * 3, s = Math.min(W, H) / 880;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(p.roll * .72); ctx.transform(1, 0, -.045, 1, 0, 0); ctx.scale(s, s);
  // soft shadow-glow under the plane (lantern light pool)
  ctx.fillStyle = 'rgba(255,196,100,.13)'; ctx.beginPath(); ctx.ellipse(0, 118, 240, 42, 0, 0, TAU); ctx.fill();
  if (p.boost) { const bg = ctx.createRadialGradient(0, 92, 4, 0, 92, 96);
    bg.addColorStop(0, 'rgba(255,225,160,.85)'); bg.addColorStop(1, 'rgba(255,160,60,0)');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.ellipse(0, 96, 34, 88, 0, 0, TAU); ctx.fill(); }
  const col = spec.color, dark = shade(col, .58), mid = shade(col, .85), light = shade(col, 1.22);
  // ---- main wings: swept, dihedral, shaded top, stripe + roundel, nav lights ----
  const wing = (dir) => {
    const tipY = -34 + p.roll * dir * -16;
    const wg = ctx.createLinearGradient(dir * 20, 0, dir * 330, 0);
    wg.addColorStop(0, light); wg.addColorStop(.55, col); wg.addColorStop(1, dark);
    ctx.fillStyle = wg; ctx.beginPath();
    ctx.moveTo(dir * 24, -34);                       // root leading edge
    ctx.quadraticCurveTo(dir * 190, -52 + tipY * .4, dir * 332, tipY);   // leading edge sweep
    ctx.quadraticCurveTo(dir * 344, tipY + 14, dir * 330, tipY + 30);    // rounded tip
    ctx.lineTo(dir * 40, 30);                        // trailing edge
    ctx.quadraticCurveTo(dir * 26, 4, dir * 24, -34); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(30,24,18,.35)'; ctx.lineWidth = 2.4; ctx.stroke();
    // aileron hinge line + tip stripe
    ctx.strokeStyle = 'rgba(30,24,18,.4)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(dir * 196, tipY + 26); ctx.lineTo(dir * 324, tipY + 24); ctx.stroke();
    ctx.fillStyle = shade(col, .5); ctx.beginPath();
    ctx.moveTo(dir * 288, tipY + 2); ctx.lineTo(dir * 332, tipY + 2); ctx.lineTo(dir * 330, tipY + 30); ctx.lineTo(dir * 288, tipY + 28); ctx.closePath(); ctx.fill();
    // roundel
    ctx.fillStyle = '#f4ecd8'; ctx.beginPath(); ctx.arc(dir * 232, tipY + 12, 17, 0, TAU); ctx.fill();
    ctx.fillStyle = '#c94f42'; ctx.beginPath(); ctx.arc(dir * 232, tipY + 12, 10.5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffd94d'; ctx.beginPath(); ctx.arc(dir * 232, tipY + 12, 4.6, 0, TAU); ctx.fill();
    // nav light with halo (red left / green right) + white strobe blink
    const nl = dir < 0 ? '#ff5544' : '#3dff88';
    ctx.fillStyle = nl + '55'; ctx.beginPath(); ctx.arc(dir * 334, tipY + 16, 17, 0, TAU); ctx.fill();
    ctx.fillStyle = nl; ctx.beginPath(); ctx.arc(dir * 334, tipY + 16, 7, 0, TAU); ctx.fill();
    if ((G.t * 1.4) % 1 < .09) { ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.beginPath(); ctx.arc(dir * 334, tipY + 16, 11, 0, TAU); ctx.fill(); }
    // wing strut down to fuselage
    ctx.strokeStyle = shade(col, .45); ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(dir * 150, tipY + 30); ctx.lineTo(dir * 34, 58); ctx.stroke();
  };
  wing(-1); wing(1);
  // ---- fuselage: tapered teardrop, warm top light, belly shade ----
  const fg = ctx.createLinearGradient(-52, 0, 52, 0);
  fg.addColorStop(0, dark); fg.addColorStop(.34, col); fg.addColorStop(.52, light); fg.addColorStop(.72, col); fg.addColorStop(1, dark);
  ctx.fillStyle = fg; ctx.beginPath();
  ctx.moveTo(0, -118);                                   // nose
  ctx.bezierCurveTo(40, -104, 54, -52, 50, 6);
  ctx.bezierCurveTo(46, 58, 30, 96, 12, 110);
  ctx.quadraticCurveTo(0, 117, -12, 110);
  ctx.bezierCurveTo(-30, 96, -46, 58, -50, 6);
  ctx.bezierCurveTo(-54, -52, -40, -104, 0, -118); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(30,24,18,.4)'; ctx.lineWidth = 2.4; ctx.stroke();
  // cheatline stripe along the fuselage
  ctx.strokeStyle = '#c94f42'; ctx.lineWidth = 7; ctx.beginPath();
  ctx.moveTo(-49, 22); ctx.quadraticCurveTo(0, 40, 49, 22); ctx.stroke();
  // ---- tail over the rear fuselage: stabilizer + fin with stripe ----
  ctx.fillStyle = mid; ctx.beginPath();
  ctx.moveTo(-126, 84); ctx.quadraticCurveTo(0, 66, 126, 84); ctx.lineTo(110, 110); ctx.quadraticCurveTo(0, 96, -110, 110); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(30,24,18,.35)'; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.fillStyle = '#c94f42';
  ctx.beginPath(); ctx.moveTo(-126, 84); ctx.lineTo(-96, 80); ctx.lineTo(-92, 102); ctx.lineTo(-110, 110); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(126, 84); ctx.lineTo(96, 80); ctx.lineTo(92, 102); ctx.lineTo(110, 110); ctx.closePath(); ctx.fill();
  const finG = ctx.createLinearGradient(-16, 0, 20, 0); finG.addColorStop(0, dark); finG.addColorStop(.55, light); finG.addColorStop(1, mid);
  ctx.fillStyle = finG; ctx.beginPath();
  ctx.moveTo(-13, 112); ctx.quadraticCurveTo(-17, 58, -8, 26); ctx.quadraticCurveTo(0, 12, 10, 24);
  ctx.quadraticCurveTo(19, 58, 15, 112); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(30,24,18,.4)'; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.fillStyle = '#c94f42'; ctx.beginPath();
  ctx.moveTo(-14, 62); ctx.lineTo(17, 58); ctx.lineTo(18, 76); ctx.lineTo(-13, 80); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff3c4'; ctx.font = 'bold 20px system-ui'; ctx.textAlign = 'center'; ctx.fillText('✉', 1, 50);
  // engine cowling + exhausts
  ctx.fillStyle = shade(col, .42); ctx.beginPath(); ctx.ellipse(0, -102, 33, 24, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(40,36,34,.9)';
  for (const dx of [-40, 40]) { ctx.beginPath(); ctx.ellipse(dx, -66, 7, 15, dx < 0 ? .35 : -.35, 0, TAU); ctx.fill(); }
  // canopy: glass teardrop with frame + pilot silhouette + lit panel
  const cg = ctx.createLinearGradient(-26, -78, 26, -6);
  cg.addColorStop(0, '#bfe4ff'); cg.addColorStop(.45, '#3d6ea8'); cg.addColorStop(1, '#16283f');
  ctx.fillStyle = cg; ctx.beginPath();
  ctx.moveTo(0, -80); ctx.bezierCurveTo(27, -72, 31, -34, 24, -2);
  ctx.quadraticCurveTo(0, 10, -24, -2); ctx.bezierCurveTo(-31, -34, -27, -72, 0, -80); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = shade(col, .4); ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = 'rgba(24,20,26,.88)'; ctx.beginPath(); ctx.arc(0, -38, 12.5, 0, TAU); ctx.fill(); // pilot head
  ctx.beginPath(); ctx.ellipse(0, -16, 17, 13, 0, 0, TAU); ctx.fill();                              // shoulders
  ctx.fillStyle = '#e8dcc4'; ctx.beginPath(); ctx.arc(0, -38, 12.5, Math.PI * 1.08, Math.PI * 1.92); ctx.fill(); // cap
  ctx.strokeStyle = 'rgba(230,245,255,.85)'; ctx.lineWidth = 5; ctx.beginPath();
  ctx.moveTo(-17, -66); ctx.quadraticCurveTo(-22, -40, -16, -16); ctx.stroke();                     // glass glint
  for (let i = 0; i < 5; i++) { ctx.fillStyle = ['#ffd94d', '#7fe0c3', '#ff9a5a', '#9fd0ff', '#ffd94d'][i];
    ctx.beginPath(); ctx.arc(-20 + i * 10, 6, 3.6, 0, TAU); ctx.fill(); }
  // cabin windows (warm lit) + mail sacks on the sides
  for (const dir of [-1, 1]) {
    ctx.fillStyle = '#ffe2a0'; ctx.beginPath(); ctx.ellipse(dir * 38, 34, 8.5, 11, dir * .18, 0, TAU); ctx.fill();
    ctx.strokeStyle = shade(col, .4); ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#a87f4c'; ctx.beginPath(); ctx.ellipse(dir * 47, 66, 19, 15, dir * .35, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(60,42,24,.6)'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.strokeStyle = '#6e5230'; ctx.beginPath(); ctx.moveTo(dir * 34, 56); ctx.lineTo(dir * 60, 76); ctx.stroke();
  }
  // lantern rack under the tail, lit by charge
  for (let i = 0; i < 4; i++) { const lit = G.lanternCharge > i * 25, lx = -36 + i * 24;
    if (lit) { ctx.fillStyle = 'rgba(255,210,90,.4)'; ctx.beginPath(); ctx.arc(lx, 104, 17, 0, TAU); ctx.fill(); }
    ctx.fillStyle = lit ? '#ffd94d' : '#5a5a4a'; ctx.beginPath(); ctx.arc(lx, 104, 8, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(60,42,24,.7)'; ctx.lineWidth = 2; ctx.stroke(); }
  // ---- propeller: translucent blur disc + two blades + spinner ----
  ctx.fillStyle = 'rgba(225,235,248,.16)'; ctx.beginPath(); ctx.ellipse(0, -116, 86, 17, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(235,242,252,.55)'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.ellipse(0, -116, 86, 17, 0, 0, TAU); ctx.stroke();
  const pa = p.prop % Math.PI;
  ctx.strokeStyle = 'rgba(52,48,52,.75)'; ctx.lineWidth = 11; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-Math.cos(pa) * 80, -116 - Math.sin(pa) * 14); ctx.lineTo(Math.cos(pa) * 80, -116 + Math.sin(pa) * 14); ctx.stroke();
  ctx.fillStyle = '#c94f42'; ctx.beginPath(); ctx.ellipse(0, -118, 13, 17, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); ctx.ellipse(-4, -126, 4.4, 7, -.3, 0, TAU); ctx.fill();
  if (p.gear) { ctx.strokeStyle = '#2a2e38'; ctx.lineWidth = 7;
    for (const dx of [-66, 66]) { ctx.beginPath(); ctx.moveTo(dx * .55, 44); ctx.lineTo(dx, 104); ctx.stroke();
      ctx.fillStyle = '#191d26'; ctx.beginPath(); ctx.ellipse(dx, 114, 14, 18, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#8a93a5'; ctx.beginPath(); ctx.arc(dx, 114, 6, 0, TAU); ctx.fill(); } }
  if (p.flaps) { ctx.fillStyle = shade(col, .48);
    ctx.beginPath(); ctx.moveTo(-196, 8); ctx.lineTo(-58, 26); ctx.lineTo(-58, 42); ctx.lineTo(-196, 24); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(196, 8); ctx.lineTo(58, 26); ctx.lineTo(58, 42); ctx.lineTo(196, 24); ctx.closePath(); ctx.fill(); }
  ctx.restore();
}

function panel(x, y, w, h, a = .62) { ctx.fillStyle = `rgba(8,14,34,${a})`; ctx.strokeStyle = 'rgba(255,210,110,.55)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill(); ctx.stroke(); }
function text(str, x, y, size = 18, col = '#fff', align = 'left', bold = true) {
  ctx.font = `${bold ? 'bold ' : ''}${size}px system-ui, sans-serif`; ctx.textAlign = align;
  ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillText(str, x + 2, y + 2); ctx.fillStyle = col; ctx.fillText(str, x, y); }
function button(x, y, w, h, label, fn, hot = false) { G.buttons.push({ x, y, w, h, fn });
  ctx.fillStyle = hot ? 'rgba(255,180,60,.92)' : 'rgba(16,28,58,.88)'; ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill(); ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 7, 19, hot ? '#2a1c05' : '#ffe9b8', 'center'); }
function fmtTime(s) { return Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'); }
function drawHUD() { const p = G.plane, o = currentObj();
  // top-left instruments (big numbers)
  panel(16, 14, 300, 132);
  text('ALT  ' + Math.round(p.z * 3.28) + ' ft', 32, 50, 30, '#ffe9b8');
  text('SPD  ' + Math.round(p.speed * 1.94) + ' kt', 32, 88, 30, '#bfe8ff');
  text('V/S  ' + (p.vs >= 0 ? '+' : '') + Math.round(p.vs * 196) + ' fpm', 32, 122, 21, p.vs < -6 ? '#ff9a7a' : '#cfe8d8');
  // compass strip top-centre
  panel(W / 2 - 210, 14, 420, 58);
  const hdgDeg = ((p.hdg * 180 / Math.PI) % 360 + 360) % 360;
  for (let base = Math.floor((hdgDeg - 56) / 15) * 15; base <= hdgDeg + 56; base += 15) { const d = base - hdgDeg; if (Math.abs(d) > 60) continue; const deg = ((base % 360) + 360) % 360;
    const label = deg === 0 ? 'N' : deg === 90 ? 'E' : deg === 180 ? 'S' : deg === 270 ? 'W' : deg % 30 === 0 ? String(deg / 10) : '·';
    text(label, W / 2 + d * 3.1, 52, deg % 90 === 0 ? 24 : 16, deg % 90 === 0 ? '#ffd94d' : '#cfe0ff', 'center'); }
  ctx.fillStyle = '#ffd94d'; ctx.beginPath(); ctx.moveTo(W / 2 - 8, 16); ctx.lineTo(W / 2 + 8, 16); ctx.lineTo(W / 2, 28); ctx.closePath(); ctx.fill();
  text('HDG ' + String(Math.round(hdgDeg)).padStart(3, '0') + '°', W / 2, 94, 19, '#ffe9b8', 'center');
  // top-right: score / route / time
  panel(W - 316, 14, 300, 150);
  text('SCORE ' + G.score, W - 32, 50, 28, '#ffd94d', 'right');
  text(G.route.name + ' · ' + G.weather.name, W - 32, 80, 17, '#e8efff', 'right');
  text(fmtTime(G.time) + '  ·  PAR ' + fmtTime(G.route.par) + '  ·  RIVAL ' + fmtTime(G.route.rivalTime), W - 32, 104, 16, '#cfe0ff', 'right');
  const total = G.objectives.length, done = G.objIdx;
  ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(W - 292, 134, 260, 12);
  ctx.fillStyle = '#7fe0c3'; ctx.fillRect(W - 292, 134, 260 * (total ? done / total : 0), 12);
  text('ROUTE PROGRESS ' + done + '/' + total, W - 292, 128, 14, '#cfe8d8');
  // bottom-left gauges: fuel + lantern charge + damage
  panel(16, H - 128, 310, 112);
  const bar = (y, label, frac, col) => { text(label, 32, y + 6, 16, '#e8efff');
    ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.fillRect(118, y - 9, 190, 15);
    ctx.fillStyle = col; ctx.fillRect(118, y - 9, 190 * clamp(frac, 0, 1), 15); };
  bar(H - 96, 'FUEL', p.fuel / PLANES[G.selPlane].fuel, p.fuel < 25 ? '#ff6644' : '#7fe0c3');
  bar(H - 64, 'LANTERN', G.lanternCharge / 100, '#ffd94d');
  bar(H - 32, 'HULL', 1 - p.damage / 100, p.damage > 55 ? '#ff6644' : '#9fd0ff');
  text('THR ' + Math.round(p.throttle * 100) + '%' + (p.flaps ? '  FLAPS' : '') + (p.gear ? '  GEAR' : '') + '  CARGO ' + p.cargoLeft, 32, H - 140, 17, '#ffe9b8');
  // minimap bottom-right
  const mx = W - 196, my = H - 196, ms = 180; panel(mx - 8, my - 26, ms + 16, ms + 36);
  text('MAP · ' + REGIONS[G.region].name, mx + ms / 2, my - 8, 14, '#ffe9b8', 'center');
  ctx.save(); ctx.beginPath(); ctx.rect(mx, my, ms, ms); ctx.clip();
  ctx.fillStyle = G.region === 1 ? '#17557e' : '#22402e'; ctx.fillRect(mx, my, ms, ms);
  const sc = ms / 9000, ox = mx + ms / 2 - p.x * sc, oy = my + ms - 24 + p.y * sc;
  ctx.strokeStyle = 'rgba(120,200,255,.8)'; ctx.lineWidth = 5; ctx.beginPath();
  for (let yy = -600; yy < 9000; yy += 400) { const rx = Math.sin(yy / 1100) * 700;
    yy === -600 ? ctx.moveTo(ox + rx * sc, oy - yy * sc) : ctx.lineTo(ox + rx * sc, oy - yy * sc); } ctx.stroke();
  for (const ob of G.objectives) { ctx.fillStyle = ob.done ? '#5a7a5a' : ob === o ? '#ffd94d' : '#e8efff';
    ctx.beginPath(); ctx.arc(ox + ob.x * sc, oy - ob.y * sc, ob === o ? 6 : 4, 0, TAU); ctx.fill(); }
  ctx.fillStyle = '#fff'; ctx.save(); ctx.translate(mx + ms / 2, my + ms - 24); ctx.rotate(p.hdg);
  ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill(); ctx.restore(); ctx.restore();
  // objective arrow + distance
  if (o) { const want = Math.atan2(o.x - p.x, o.y - p.y); let d = want - p.hdg;
    while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
    const ax = W / 2 + Math.sin(d) * 150, ay = 128 + (1 - Math.cos(d)) * 26;
    ctx.save(); ctx.translate(ax, ay); ctx.rotate(d); ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(13, 12); ctx.lineTo(0, 4); ctx.lineTo(-13, 12); ctx.closePath(); ctx.fill(); ctx.restore();
    const label = o.type === 'ring' ? 'NEXT RING' : o.type === 'runway' ? 'LANDING STRIP' : o.type === 'cargo' ? 'MAIL DROP' : 'LANTERN DROP';
    text(label + '  ' + Math.round(distTo(o)) + ' m', W / 2, 172, 21, '#ffe9b8', 'center'); }
  if (p.stall) { panel(W / 2 - 170, H * .3, 340, 54, .8); text('⚠ STALL — nose down, add throttle', W / 2, H * .3 + 36, 22, '#ff7755', 'center'); }
  if (G.msgT > 0) { panel(W / 2 - 330, H - 176, 660, 44, .72); text(G.msg, W / 2, H - 147, 19, '#fff3c4', 'center'); }
  // weather overlay
  if (G.weather.rain) { ctx.strokeStyle = G.weather.rain === 2 ? 'rgba(255,255,255,.8)' : 'rgba(170,205,255,.45)'; ctx.lineWidth = 1.6;
    const r = rng(Math.floor(G.t * 24)); ctx.beginPath();
    for (let i = 0; i < 130; i++) { const x = r() * W, y = r() * H;
      if (G.weather.rain === 2) { ctx.moveTo(x, y); ctx.lineTo(x + 3, y + 3); } else { ctx.moveTo(x, y); ctx.lineTo(x - 7, y + 26); } } ctx.stroke(); }
  if (G.weather.fog > 0) { const fg = ctx.createLinearGradient(0, H * .3, 0, H);
    fg.addColorStop(0, `rgba(210,220,235,${G.weather.fog * .35})`); fg.addColorStop(1, `rgba(210,220,235,${G.weather.fog * .12})`);
    ctx.fillStyle = fg; ctx.fillRect(0, 0, W, H); }
}
function drawWorld() { ctx.save(); if (G.shake > 0) { ctx.translate((Math.random() - .5) * G.shake * 22, (Math.random() - .5) * G.shake * 22); G.shake -= .016; }
  drawSky(); drawTerrain(); drawObjectives(); drawPlane(); ctx.restore(); }

function drawTitle() { drawWorld();
  panel(W / 2 - 460, 20, 920, 146, .5);
  text('AURORA POST', W / 2, 92, 78, '#ffd94d', 'center');
  text('You fly the night mail: every ring you thread charges your lanterns,', W / 2, 126, 20, '#fff3c4', 'center');
  text('and the lanterns you drop are the only runway lights the valley gets.', W / 2, 152, 20, '#fff3c4', 'center');
  panel(W / 2 - 556, 174, 1112, 48, .8);
  text('48 ROUTES  ·  4 REGIONS  ·  12 AIRCRAFT  ·  8 WEATHERS  ·  240 STAMPS  ·  48 UPGRADES', W / 2, 206, 26, '#7fe0c3', 'center');
  const bw = 196, gap = 14, x0 = W / 2 - (bw * 5 + gap * 4) / 2, y = H - 88;
  button(x0, y, bw, 56, '▶ CAMPAIGN', () => { G.screen = 'map'; }, true);
  button(x0 + (bw + gap), y, bw, 56, 'TIME TRIAL', () => startFlight(ROUTES[G.selRoute], 'timetrial'));
  button(x0 + (bw + gap) * 2, y, bw, 56, 'LANDING ×12', () => startLanding(0));
  button(x0 + (bw + gap) * 3, y, bw, 56, 'FREE FLIGHT', () => startFlight(ROUTES[G.selRoute], 'free'));
  button(x0 + (bw + gap) * 4, y, bw, 56, 'DAILY ROUTE', () => { const d = new Date(); startFlight(ROUTES[(d.getDate() + d.getMonth() * 3) % 48], 'daily'); });
  panel(W / 2 - 430, H - 128, 860, 32, .62);
  text('M route map · H hangar · ? help · stamps ' + (save.stamps || 0) + '/240 · routes done ' + Object.keys(save.done).length + '/48', W / 2, H - 106, 17, '#e8efff', 'center');
}
function startLanding(i) { const st = STRIPS[i % 12];
  startFlight({ id: 100 + i, name: st.name, region: st.region, weather: st.weather, tod: st.tod, par: st.par, rivalTime: st.par, rings: 0, drops: 0, length: 2600, seed: 500 + i, tier: i % 8 }, 'landing'); }
function drawMap() { drawSky(); panel(28, 18, W - 56, H - 36, .93);
  text('ROUTE MAP — 48 night-mail routes · 4 regions', 56, 62, 34, '#ffd94d');
  text('Click a route to fly it. Grades and best scores are saved in your logbook.  Stamps ' + (save.stamps || 0) + '/240 · done ' + Object.keys(save.done).length + '/48', 56, 90, 17, '#e8efff', 'left', false);
  const colW = (W - 112 - 36) / 4;
  REGIONS.forEach((reg, ri) => { const x = 56 + ri * (colW + 12);
    text(reg.name.toUpperCase(), x + colW / 2, 122, 20, '#7fe0c3', 'center');
    for (let i = 0; i < 12; i++) { const rt = ROUTES[ri * 12 + i], y = 132 + i * 40;
      const done = save.done[rt.id];
      G.buttons.push({ x, y, w: colW, h: 36, fn: () => { G.selRoute = rt.id; startFlight(rt, 'campaign'); } });
      ctx.fillStyle = rt.id === G.selRoute ? 'rgba(255,180,60,.3)' : 'rgba(255,255,255,.07)';
      ctx.strokeStyle = 'rgba(255,210,110,.4)'; ctx.beginPath(); ctx.roundRect(x, y, colW, 36, 8); ctx.fill(); ctx.stroke();
      text((rt.id + 1) + '. ' + rt.name, x + 10, y + 16, 15.5, '#fff');
      text(rt.rings + ' rings · ' + rt.drops + ' drops · ' + WEATHERS[rt.weather].name + ' · par ' + fmtTime(rt.par), x + 10, y + 31, 12, '#cfe0ff', 'left', false);
      ctx.fillStyle = done ? '#ffd94d' : '#54627e'; ctx.beginPath(); ctx.arc(x + colW - 19, y + 18, 10, 0, TAU); ctx.fill();
      if (done) text(done, x + colW - 19, y + 23.5, 14, '#2a1c05', 'center'); } });
  button(56, H - 76, 200, 48, '← TITLE', () => { G.screen = 'title'; G.demo = true; });
  button(W - 256, H - 76, 200, 48, 'HANGAR →', () => { G.screen = 'hangar'; });
}
function drawHangar() { drawSky(); panel(36, 24, W - 72, H - 48, .85);
  text('HANGAR — 12 aircraft · 48 upgrades/contracts', 64, 74, 34, '#ffd94d');
  text('Aircraft unlock with logbook stamps (' + (save.stamps || 0) + '/240). Click to select. Upgrades owned: ' + save.upgrades.length + '/48', 64, 104, 18, '#e8efff', 'left', false);
  const cw = (W - 160) / 4;
  PLANES.forEach((pl, i) => { const x = 64 + (i % 4) * (cw + 12), y = 122 + Math.floor(i / 4) * 132;
    const locked = (save.stamps || 0) < pl.unlock && i > 2;
    G.buttons.push({ x, y, w: cw, h: 120, fn: () => { if (!locked) { G.selPlane = i; save.plane = i; persist(); say(pl.name + ' selected'); } } });
    ctx.fillStyle = i === G.selPlane ? 'rgba(255,180,60,.3)' : 'rgba(255,255,255,.07)';
    ctx.strokeStyle = 'rgba(255,210,110,.45)'; ctx.beginPath(); ctx.roundRect(x, y, cw, 120, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = pl.color; ctx.beginPath(); ctx.ellipse(x + cw / 2, y + 34, 52, 15, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + cw / 2, y + 30, 13, 26, 0, 0, TAU); ctx.fill();
    text(pl.name + (locked ? ' 🔒' + pl.unlock : ''), x + cw / 2, y + 72, 19, '#fff', 'center');
    text('SPD ' + pl.vmax + ' · AGI ' + pl.agility.toFixed(2) + ' · FUEL ' + pl.fuel + ' · CARGO ' + pl.cargo, x + cw / 2, y + 96, 15, '#cfe0ff', 'center', false); });
  const uy = 122 + 3 * 132 + 8;
  text('UPGRADES: ' + UPGRADES.slice(0, 6).map(u => u.name + ' (' + u.effect + ')').join(' · ') + ' … +42 more contracts in the logbook', 64, uy + 18, 16, '#ffe9b8', 'left', false);
  button(64, H - 84, 200, 50, '← TITLE', () => { G.screen = 'title'; G.demo = true; });
  button(W - 264, H - 84, 200, 50, 'ROUTE MAP →', () => { G.screen = 'map'; });
}
function drawHelp() { drawSky(); panel(W / 2 - 430, 40, 860, H - 80, .88);
  text('HOW TO FLY THE NIGHT MAIL', W / 2, 96, 34, '#ffd94d', 'center');
  const lines = ['W / S or Shift / Ctrl — throttle      ↑ ↓ — pitch      ← → or A / D — bank & turn',
    'Mouse steer: press M in flight to toggle (plane follows the pointer)',
    'SPACE — lantern boost (drains lantern charge)   E — drop lantern   Q — drop mail cargo',
    'F — flaps (lower stall speed, slower)      G — landing gear (required to land)',
    'Thread glowing rings to charge lanterns; drop lanterns/cargo in the marked circles.',
    'Land in the amber touchdown zone, slow and gentle, for an S grade.',
    'Watch the stall warning, fuel, wind gusts and the PAPI glide lights (white = high, red = low).',
    'Modes: Campaign 48 routes in 4 regions · Time Trial vs rival pilot · 12 Landing Challenges · Free Flight · Daily.',
    'P pause · R restart · Esc title · N mute'];
  lines.forEach((l, i) => text(l, W / 2, 150 + i * 44, 19, '#eef4ff', 'center', false));
  button(W / 2 - 110, H - 120, 220, 52, 'BACK', () => { G.screen = G.helpFrom; if (G.helpFrom === 'title') G.demo = true; }, true);
}
function drawGrade() { drawWorld(); drawHUD(); const g = G.grade;
  panel(W / 2 - 330, 120, 660, 380, .9);
  text('LANDED — GRADE ' + g.grade, W / 2, 190, 54, '#ffd94d', 'center');
  text(G.route.name + ' · medal ' + g.medal + (g.beatRival ? ' · beat rival ' + G.route.rival + '!' : ' · rival ' + G.route.rival + ' ' + fmtTime(G.route.rivalTime)), W / 2, 228, 19, '#e8efff', 'center', false);
  const rows = [['Touchdown zone', g.zone + ' / 40'], ['Softness (' + Math.round(g.vs * 196) + ' fpm)', g.soft + ' / 35'],
    ['Speed at touchdown (' + Math.round(g.speed * 1.94) + ' kt)', g.slow + ' / 25'], ['Rings threaded', G.ringsHit], ['Deliveries', G.dropsHit],
    ['Time', fmtTime(G.time) + ' (par ' + fmtTime(G.route.par) + ')'], ['SCORE', G.score]];
  rows.forEach((r, i) => { text(r[0], W / 2 - 260, 272 + i * 30, 19, '#cfe0ff'); text(String(r[1]), W / 2 + 260, 272 + i * 30, 19, '#ffe9b8', 'right'); });
  button(W / 2 - 330, 520, 200, 54, 'NEXT ROUTE', () => startFlight(ROUTES[(G.route.id + 1) % 48], 'campaign'), true);
  button(W / 2 - 100, 520, 200, 54, 'FLY AGAIN (R)', () => startFlight(G.route, G.mode));
  button(W / 2 + 130, 520, 200, 54, 'ROUTE MAP', () => { G.screen = 'map'; });
}
function drawCrash() { drawWorld(); panel(W / 2 - 320, 170, 640, 300, .9);
  text('DOWN IN THE VALLEY', W / 2, 250, 46, '#ff8866', 'center');
  text('The mail sacks survived. The lanterns will guide you home.', W / 2, 292, 19, '#e8efff', 'center', false);
  text('Score ' + G.score + ' · rings ' + G.ringsHit + ' · time ' + fmtTime(G.time), W / 2, 330, 20, '#ffe9b8', 'center');
  button(W / 2 - 220, 380, 200, 54, 'RETRY (R)', () => startFlight(G.route, G.mode), true);
  button(W / 2 + 20, 380, 200, 54, 'ROUTE MAP', () => { G.screen = 'map'; });
}
function drawPause() { drawWorld(); drawHUD(); panel(W / 2 - 240, 190, 480, 300, .92);
  text('PAUSED', W / 2, 262, 44, '#ffd94d', 'center');
  button(W / 2 - 150, 300, 300, 52, 'RESUME (P)', () => { G.paused = false; }, true);
  button(W / 2 - 150, 364, 300, 52, 'RESTART (R)', () => startFlight(G.route, G.mode));
  button(W / 2 - 150, 428, 300, 52, 'QUIT TO MAP', () => { G.paused = false; G.screen = 'map'; });
}
function onKey(k) { const key = k.toLowerCase();
  if (key === 'n') { muted = !muted; say(muted ? 'Sound off' : 'Sound on'); }
  if (G.screen === 'title') {
    if (key === 'enter') G.screen = 'map';
    if (key === 'm') G.screen = 'map'; if (key === 'h') G.screen = 'hangar';
    if (key === '?' || key === '/') { G.helpFrom = 'title'; G.screen = 'help'; } return; }
  if (G.screen === 'map' || G.screen === 'hangar' || G.screen === 'help') {
    if (key === 'escape') { G.screen = 'title'; G.demo = true; }
    if (key === 'h') G.screen = 'hangar'; if (key === 'm') G.screen = 'map'; return; }
  if (G.screen === 'grade' || G.screen === 'crash') {
    if (key === 'r') startFlight(G.route, G.mode);
    if (key === 'enter' && G.screen === 'grade') startFlight(ROUTES[(G.route.id + 1) % 48], 'campaign');
    if (key === 'escape') G.screen = 'map'; return; }
  if (G.screen === 'fly') {
    if (key === 'p') G.paused = !G.paused;
    if (key === 'r') startFlight(G.route, G.mode);
    if (key === 'escape') { G.screen = 'map'; }
    if (key === 'e') dropLantern(); if (key === 'q') dropCargo();
    if (key === 'f') { G.plane.flaps = !G.plane.flaps; say('Flaps ' + (G.plane.flaps ? 'down — stall speed lower' : 'up')); }
    if (key === 'g') { G.plane.gear = !G.plane.gear; say('Gear ' + (G.plane.gear ? 'down — ready to land' : 'up')); }
    if (key === 'm') { G.mouseSteer = !G.mouseSteer; say('Mouse steering ' + (G.mouseSteer ? 'ON' : 'OFF')); }
    if (key === '?' || key === '/') { G.helpFrom = 'fly'; G.screen = 'help'; } }
}

// ---------- boot / screenshot states / loop ----------
function setupDemo() { G.region = 0; G.weather = WEATHERS[7]; G.tod = TIMES[3]; G.route = ROUTES[7];
  G.objectives = [
    { type: 'ring', x: 30, y: 780, z: 348, r: 42, done: false },
    { type: 'ring', x: 330, y: 1450, z: 340, r: 38, done: false },
    { type: 'cargo', x: -260, y: 1150, z: 0, r: 95, done: false },
    { type: 'runway', x: 370, y: 1380, z: 6, hdg: .1, len: 680, wid: 70, done: false }];
  G.objIdx = 0; G.demo = true; G.screen = 'title';
  G.plane = newPlane(-40, -60, 238, .05); G.plane.speed = 50; G.plane.roll = .16; G.lanternCharge = 80; G.score = 0; G.time = 0;
  G.lanterns = [{ x: -150, y: 520, z: 70 }, { x: 190, y: 880, z: 42 }]; }
setupDemo();
const shot = params.get('shot');
if (shot === 'title') { /* demo scene as-is */ }
else if (shot === 'map') { G.screen = 'map'; G.demo = false; G.selRoute = 7; }
else if (shot === 'hangar') { G.screen = 'hangar'; G.demo = false; }
else if (shot === 'ring') { startFlight(ROUTES[7], 'campaign'); G.weather = WEATHERS[7];
  G.objectives = [{ type: 'ring', x: 10, y: 650, z: 308, r: 40, done: false },
    { type: 'ring', x: 360, y: 1400, z: 340, r: 38, done: false },
    { type: 'cargo', x: -300, y: 1150, z: 0, r: 95, done: false },
    { type: 'runway', x: 350, y: 1280, z: 6, hdg: .08, len: 680, wid: 70, done: false }];
  G.objIdx = 0; G.plane = newPlane(-40, 0, 240, .04); G.plane.speed = 54; G.plane.throttle = .95; G.plane.roll = .14;
  G.score = 1450; G.time = 96; G.lanternCharge = 82; G.ringsHit = 3;
  G.lanterns = [{ x: -60, y: 700, z: 60 }, { x: 80, y: 900, z: 30 }]; say('Ring ahead — thread it to charge your lanterns'); }
else if (shot === 'landing') { startFlight(ROUTES[7], 'campaign'); G.weather = WEATHERS[7];
  G.objectives = [{ type: 'runway', x: -540, y: 1080, z: 6, hdg: .12, len: 700, wid: 70, done: false }];
  G.objIdx = 0; G.plane = newPlane(-95, 0, 152, .1); G.plane.speed = 33; G.plane.throttle = .8; G.plane.roll = .07;
  G.plane.gear = true; G.plane.flaps = true; G.plane.pitch = -.12; G.score = 3280; G.time = 171; G.lanternCharge = 64;
  G.lanterns = [{ x: -180, y: 700, z: 30 }, { x: -260, y: 880, z: 20 }, { x: -120, y: 1050, z: 14 }];
  say('Final approach — amber zone, gear down, PAPI two white two red'); }
let last = performance.now();
function frame(now) { const dt = clamp((now - last) / 1000, 0, .05); last = now;
  G.buttons = [];
  if (G.screen === 'fly' || G.demo) step(dt);
  if (G.screen === 'title') drawTitle();
  else if (G.screen === 'map') drawMap();
  else if (G.screen === 'hangar') drawHangar();
  else if (G.screen === 'help') drawHelp();
  else if (G.screen === 'grade') drawGrade();
  else if (G.screen === 'crash') drawCrash();
  else if (G.paused) drawPause();
  else { drawWorld(); drawHUD(); }
  requestAnimationFrame(frame); }
requestAnimationFrame(frame);
window.__game = () => { const p = G.plane, o = currentObj();
  return { screen: G.screen, mode: G.mode, routes: ROUTES.length, planes: PLANES.length, weathers: WEATHERS.length,
    stamps: STAMPS.length, upgrades: UPGRADES.length, strips: STRIPS.length, regions: REGIONS.length,
    route: G.route.name, weather: G.weather.name, tod: G.tod.name, score: G.score, time: Math.round(G.time),
    alt: Math.round(p.z), speed: Math.round(p.speed), hdg: Math.round(((p.hdg * 180 / Math.PI) % 360 + 360) % 360),
    vs: Math.round(p.vs * 10) / 10, fuel: Math.round(p.fuel), throttle: Math.round(p.throttle * 100),
    lanternCharge: Math.round(G.lanternCharge), ringsHit: G.ringsHit, dropsHit: G.dropsHit,
    objType: o ? o.type : null, objIdx: G.objIdx, objectives: G.objectives.length,
    stall: p.stall, flaps: p.flaps, gear: p.gear, damage: Math.round(p.damage), cargoLeft: p.cargoLeft,
    lanterns: G.lanterns.length, cargos: G.cargos.length, grade: G.grade ? G.grade.grade : null,
    paused: G.paused, mouseSteer: G.mouseSteer, msg: G.msg, x: Math.round(p.x), y: Math.round(p.y) }; };
window.__game.debug = { start: (i = 0, mode = 'campaign') => startFlight(ROUTES[i], mode),
  landing: i => startLanding(i), set: patch => Object.assign(G.plane, patch),
  teleportToObjective: (back = 120) => { const o = currentObj(); if (o) { G.plane.x = o.x; G.plane.y = o.y - back; G.plane.z = o.z || 200; G.plane.hdg = 0; } },
  dropLantern, dropCargo, G };
document.getElementById('status').textContent = 'Aurora Post night mail flight ready';
