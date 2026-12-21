/* Ashvale: day/night cycle.
   One in-game day lasts DAY_LEN real seconds; the night is the shorter part of it. The sun swings east to west,
   turns orange at dawn and dusk, and at night a cool moon takes over the same directional light. Stars come out,
   and a small fixed pool of point lights follows the lamps, fires, range and furnace nearest the camera
   (a fixed count, so three.js never has to rebuild its shaders). `?t=21` in the address pins the hour for testing. */
const DAY_LEN = 20 * 60;
const FORCE_T = (() => { const m = /[?&]t=([\d.]+)/.exec(location.search); return m ? +m[1] : null })();
const hemi = scene.children.find(o => o.isHemisphereLight);
const DN = {
  skyDay: new THREE.Color(SKY), skyDusk: new THREE.Color(0xe8a27a), skyNight: new THREE.Color(0x0d1530),
  domeDay: new THREE.Color(0xffffff), domeDusk: new THREE.Color(0xffc49a), domeNight: new THREE.Color(0x1f2a52),
  hemiDay: new THREE.Color(0xe2f1ff), hemiNight: new THREE.Color(0x40508a), gndDay: new THREE.Color(0x4d5a32), gndNight: new THREE.Color(0x151a14),
  sunDay: new THREE.Color(0xfff0d0), sunDusk: new THREE.Color(0xff9a5a), moon: new THREE.Color(0x9fb4ff),
  cloudDay: new THREE.Color(0xffffff), cloudNight: new THREE.Color(0x323a58), cloudEmDay: new THREE.Color(0x8a9aa8), cloudEmNight: new THREE.Color(0x0c1018), cloudEmDusk: new THREE.Color(0xc0705a),
  c: new THREE.Color(), night: 0, hour: 12
};
// hour of day: 6:00 sunrise to 19:30 sunset takes 72% of the cycle, the night the rest
function gameHour() {
  if (FORCE_T !== null) return FORCE_T;
  if (!S.dn) return 13;
  const ph = (Date.now() / 1000 % DAY_LEN) / DAY_LEN;
  return (ph < .72 ? 6 + ph / .72 * 13.5 : 19.5 + (ph - .72) / .28 * 10.5) % 24;
}
function clockText() {
  const h = gameHour(), hh = Math.floor(h), mm = Math.floor((h - hh) * 60 / 10) * 10;
  return `${(hh + 11) % 12 + 1}:${String(mm).padStart(2, '0')} ${hh < 12 ? 'am' : 'pm'}`;
}

/* stars: a dome of points that follows the camera like the sky */
const stars = (() => {
  const pos = [];
  for (let k = 0; k < 420; k++) { const a = rd() * Math.PI * 2, e = Math.asin(.08 + rd() * .92); pos.push(Math.cos(a) * Math.cos(e) * 170, Math.sin(e) * 170, Math.sin(a) * Math.cos(e) * 170) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xeef2ff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  m.renderOrder = -1; m.visible = false; scene.add(m); return m;
})();

/* warm glows: a soft sprite on every light source, plus a few real point lights moved to the nearest ones */
const glowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,220,150,1)'); g.addColorStop(.25, 'rgba(255,170,80,.55)'); g.addColorStop(1, 'rgba(255,120,40,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
})();
const glowMat = new THREE.SpriteMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
const lightSrc = [];   // {p: Vector3, s: sprite, fire: bool}
function addGlow(p, size, fire) { const s = new THREE.Sprite(glowMat); s.position.copy(p); s.scale.set(size, size, 1); scene.add(s); lightSrc.push({ p: p.clone(), s, fire, base: size }) }
for (const o of objs) {
  if (o.kind === 'decor' && o.n === 'Lamp post') { o.mesh.updateMatrixWorld(true); addGlow(o.mesh.localToWorld(new THREE.Vector3(.26, 1.5, 0)), 1.1, false) }
  else if (o.kind === 'range') addGlow(new THREE.Vector3(o.i + .5, gy(o.i + .5, o.j + .5) + .3, o.j + .5 - .5), 1.2, true);   // mouth faces north
  else if (o.kind === 'furnace') addGlow(new THREE.Vector3(o.i + .5, gy(o.i + .5, o.j + .5) + .4, o.j + 1.05), 1.4, true);
}
const POOL = [0, 1, 2, 3].map(() => { const l = new THREE.PointLight(0xffa050, 0, 7, 2); scene.add(l); return l });
let poolT = 0, poolSrc = [];

function updateDayNight(dt) {
  const h = gameHour(); DN.hour = h;
  // sun elevation: up through the day, a shallow negative arc at night
  const el = h >= 6 && h < 19.5 ? Math.sin(Math.PI * (h - 6) / 13.5) : -Math.sin(Math.PI * (((h - 19.5) % 24 + 24) % 24) / 10.5) * .6;
  const day = Math.min(1, Math.max(0, (el + .06) / .34)), night = 1 - day; DN.night = night;
  const dusk = Math.max(0, 1 - Math.abs(el) / .3) * (1 - night * .5);
  const c = DN.c;
  // sky, fog, dome, clouds, stars
  c.copy(DN.skyNight).lerp(DN.skyDay, day).lerp(DN.skyDusk, dusk * .55); scene.background.copy(c); scene.fog.color.copy(c);
  sky.material.color.copy(DN.domeNight).lerp(DN.domeDay, day).lerp(DN.domeDusk, dusk * .6);
  const cm = clouds[0] && clouds[0].children[0].material;
  if (cm) { cm.color.copy(DN.cloudNight).lerp(DN.cloudDay, day); cm.emissive.copy(DN.cloudEmNight).lerp(DN.cloudEmDay, day).lerp(DN.cloudEmDusk, dusk * .5) }
  stars.visible = night > .05; stars.material.opacity = Math.pow(night, 1.5) * .9; stars.position.copy(camera.position);
  // ambient
  hemi.intensity = .3 + .32 * day; hemi.color.copy(DN.hemiNight).lerp(DN.hemiDay, day); hemi.groundColor.copy(DN.gndNight).lerp(DN.gndDay, day);
  // sun by day, moon by night (same light, so shadows keep working)
  const sunUp = el > -.02, p = sunUp ? (h - 6) / 13.5 : (((h - 19.5) % 24 + 24) % 24) / 10.5, a = Math.PI * p, e = Math.max(.25, Math.abs(el));
  sun.position.set(ct.x + Math.cos(a) * 16, ct.y + 4 + e * 18, ct.z + 6 - Math.sin(a) * 2); sun.target.position.copy(ct);
  if (sunUp) { sun.color.copy(DN.sunDay).lerp(DN.sunDusk, dusk); sun.intensity = .1 + .52 * day }
  else { sun.color.copy(DN.moon); sun.intensity = .17 * Math.min(1, -el / .15) }
  // lamps and fires
  const glow = Math.min(1, Math.max(0, (night - .25) / .5));
  glowMat.opacity = glow * .85;
  for (const L of lightSrc) { const f = L.fire ? 1 + Math.sin(clk * 11 + L.p.x) * .08 : 1; L.s.scale.setScalar(L.base * f) }
  poolT -= dt;
  if (poolT <= 0) {
    poolT = .3;
    const fires = objs.filter(o => o.kind === 'fire').map(o => ({ p: new THREE.Vector3(o.i + .5, gy(o.i + .5, o.j + .5) + .45, o.j + .5), fire: true }));
    poolSrc = lightSrc.concat(fires).sort((x, y) => x.p.distanceToSquared(ct) - y.p.distanceToSquared(ct)).slice(0, POOL.length);
  }
  POOL.forEach((l, k) => { const s = poolSrc[k]; if (!s || glow <= 0) { l.intensity = 0; return } l.position.copy(s.p); l.intensity = glow * (s.fire ? 1.5 + Math.sin(clk * 13 + k) * .25 : 1.2) });
}
