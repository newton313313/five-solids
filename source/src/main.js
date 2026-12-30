// ============================================================================
// The room, the walk, the hands
// ============================================================================
import { sin, cos, abs, min, max, sqrt, PI, hypot, exp, add, sub, mul, dot, cross, unit, clamp } from './solids.js';
import { world, ray, HOUSE, qmul, qaxis, qrot } from './physics.js';
import { BAKE, SMOOTH, LOOK, TRACE, KEEP, MIX, CALM, OPEN, FULL_V, SHOW_F, SHOW_V } from './shaders.js';
import { S } from './settings.js';
import * as sound from './sound.js';
import { pet } from './pet.js';
import { CLAY, STEPS, LONG, CUT_AT, CENTRE, pose } from './clay.js';
import { TABLE, WIDE, MAP, LW, LH, cells, where, shove, ground, LADDERS, FENCE } from './plan.js';
const $ = (s) => document.querySelector(s), cv = $('canvas'), gl = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
const ok = gl && gl.getExtension('EXT_color_buffer_float') && (gl.getExtension('OES_texture_float_linear'), 1);
if (!ok) document.body.textContent = '這個瀏覽器的 WebGL2 不夠新，請換 Chrome、Edge、Safari 或 Firefox 的新版本。'; else requestAnimationFrame(() => setTimeout(game)); // first the title, then the work
function game() {
// ---------------------------------------------------------------- shaders and targets
const program = (f) => { const v = f == SHOW_F ? SHOW_V : FULL_V;
  const p = gl.createProgram(); // all are begun before the first is asked for, so that they are made at the same time
  [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(([t, s]) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (DEV && !gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); });
  gl.linkProgram(p); return p;
}, ready = (p) => {
  if (DEV && !gl.getProgramParameter(p, gl.LINK_STATUS)) console.error("link", gl.getProgramInfoLog(p)); gl.useProgram(p); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const { name, type } = gl.getActiveUniform(p, i), k = name.replace('[0]', ''), at = gl.getUniformLocation(p, name); u[k] = type == gl.FLOAT_MAT3 ? (v) => gl.uniformMatrix3fv(at, false, v) : type == gl.FLOAT_VEC4 ? (v) => gl.uniform4fv(at, v) : type == gl.FLOAT_VEC3 ? (v) => gl.uniform3fv(at, v) : type == gl.FLOAT_VEC2 ? (v) => gl.uniform2fv(at, v) : type == gl.FLOAT ? (v) => gl.uniform1f(at, v) : (v) => gl.uniform1i(at, v); }
  return { p, u };
};
const [bake, smooth, see, trace, keep, blend, calm, open, show] = [BAKE, SMOOTH, LOOK, TRACE, KEEP, MIX, CALM, OPEN, SHOW_F].map(program).map(ready);
gl.bindVertexArray(gl.createVertexArray());
// the plan as numbers, and the light on the walls
const table = (f, w, h, d) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, f, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); if (d) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.FLOAT, d); return { t }; };
const PL = table(gl.RGBA32F, WIDE, 6, TABLE), AT0 = table(gl.RGBA32F, LW, LH, MAP), patch = () => { const t = table(gl.RGBA16F, LW, LH), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.t, 0); gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]); return { f, t: t.t, w: LW, h: LH }; };
let lit = [patch(), patch()], LM = patch(), baked = 0;
let w = 0, h = 0, T, frames = 0;
function size(a, b) {
  if (a == w && b == h) return; if (T) for (const t of T.all) { gl.deleteTexture(t.t); } if (T) T.fb.forEach((f) => gl.deleteFramebuffer(f)); w = a; h = b; frames = 0;
  T = { all: [], fb: [] };
  const tex = (f, filter = gl.NEAREST, mip) => { const t = gl.createTexture(), m = mip ? Math.floor(Math.log2(max(w, h))) + 1 : 1; gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, m, f, w, h); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : filter], [gl.TEXTURE_MAG_FILTER, filter]]) gl.texParameteri(gl.TEXTURE_2D, k, v); const o = { t }; T.all.push(o); return o; };
  const to = (...c) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); c.forEach((x, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x.t, 0)); gl.drawBuffers(c.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); T.fb.push(f); return { f, c }; };
  const F = gl.RGBA16F, D = gl.RGBA32F;
  T.look = to(tex(F), tex(D), tex(F)); T.raw = to(tex(F), tex(D), tex(F)); T.old = to(tex(F), tex(D)); T.now = to(tex(F), tex(D)); T.mix = to(tex(F)); T.was = to(tex(F, gl.LINEAR)); T.is = to(tex(F, gl.LINEAR)); T.end = to(tex(F, gl.LINEAR, 1));
}
function pass({ p, u }, to, tx, un) {
  gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null); gl.viewport(0, 0, to ? to.w || w : cv.width, to ? to.h || h : cv.height);
  Object.entries(tx).forEach(([k, t], i) => { if (u[k]) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t.t); u[k](i); } });
  for (const k in un) if (u[k]) u[k](un[k]); gl.drawArrays(gl.TRIANGLES, 0, 3);
}
// ---------------------------------------------------------------- the room and its light
const L = S.light, K = unit(L.from), pal = pet((what, o) => { const d = sub(o.p, me.p), l = hypot(...d); sound.voice(what, dot(d, [cos(me.yaw), 0, sin(me.yaw)]) / (l || 1), l); }), game = world(pal), B = game.B;
const planes = B.flatMap((b) => b.h.F.flatMap((f) => [...f.n, f.d]));
const even = (i, k) => (i * [.8191725, .6710436, .7548777, .5698403][k] + k * .37) % 1, mat = (q) => [[1, 0, 0], [0, 1, 0], [0, 0, 1]].flatMap((v) => qrot(q, v));
// ---------------------------------------------------------------- you
const me = { p: [S.walk.at[0], 0, S.walk.at[1]], v: [0, 0], fall: 0, on: null, cut: 0, turn: [2.75, -.27], room: '', yaw: S.walk.yaw, pitch: S.walk.pitch, bob: 0 }, keys = {}, pad = [0, 0];
let from = 0, spin = 0, turned = 0, quick = 0, seen = null, said = '', shots = 0, quality = 1;
const ahead = () => [sin(me.yaw) * cos(me.pitch), sin(me.pitch), -cos(me.yaw) * cos(me.pitch)], eye = () => [me.p[0], me.p[1] + S.walk.eye + sin(me.bob * 2) * .012, me.p[2]];
function aim() { if (me.cut) return null; // what you look at, near enough to take
  const o = eye(), d = ahead(); let [t, b] = ray(B, o, d); if (!b) [t, b] = ray(B, o, d, .05); if (min(t, pal.near(o, d)) > ray(HOUSE, o, d)[0]) return null; const near = pal.near(o, d); if (!game.held && near < t && near < S.pet.reach) return pal; return b && !b.out && t < S.hand.reach ? b : null;
}
function take() { const b = aim(); if (!b) return false; if (b == pal) { pal.stroke(); return true; } game.held = b; spin = me.yaw; turned = 0; game.hold = game.level(b); game.wake(); sound.step(); return true; }
function drop() { if (game.held) { game.held.v = mul(game.held.v, .4); game.held = null; game.wake(); } from = 0; }
function hurl(k) {
  const b = game.held; if (!b) return; const v = S.hand.slow + (S.hand.fast - S.hand.slow) * k, r = () => Math.random() * 2 - 1, d = unit(add(ahead(), [0, .10 + .06 * k, 0])), x = [cos(me.yaw), 0, sin(me.yaw)];
  b.v = add(mul(d, v), [me.v[0], 0, me.v[1]]); b.w = add(mul(x, -(1 + 5 * k) * (.6 + Math.random() * .8)), [r(), r(), r()], .8 + 1.6 * k); game.held = null; from = 0; game.wake(); sound.whoosh(v);
}
const force = () => from ? clamp((performance.now() - from - 120) / 1e3 / S.hand.charge, 0, 1) : 0;
const press = () => { if (game.held) from = performance.now(); else take(); }, release = () => { if (from) hurl(force()); };
function walk(dt) {
  if (me.cut) return; const f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) + pad[1], s = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + pad[0], l = max(1, hypot(f, s)), c = cos(me.yaw), n = sin(me.yaw), k = 1 - exp(-dt * 11);
  me.v[0] += ((n * f + c * s) / l * S.walk.speed - me.v[0]) * k; me.v[1] += ((-c * f + n * s) / l * S.walk.speed - me.v[1]) * k; if (hypot(...me.v) < .01) me.v = [0, 0];
  const up = climb(f, dt), hangs = up && me.p[1] < up.y1 - .4; if (hangs) me.v = [0, 0];
  me.p[0] += me.v[0] * dt; me.p[2] += me.v[1] * dt; const sp = hypot(...me.v), was = me.bob; me.bob = sp ? me.bob + sp * dt * 2.1 : me.bob; if (Math.floor(me.bob / PI + .25) != Math.floor(was / PI + .25) && !up) sound.step();
  for (const b of B) if (b != game.held && !b.out && b.p[1] < me.p[1] + 1.7 && b.p[1] > me.p[1] - .1) { // no walking through a block; it gives a little
    const d = [me.p[0] - b.p[0], me.p[2] - b.p[2]], q = hypot(...d) || 1, r = S.walk.wide + b.r * .72; if (q < r) { const x = d[0] / q, z = d[1] / q; me.p[0] += x * (r - q); me.p[2] += z * (r - q); const u = -(me.v[0] * x + me.v[1] * z); if (u > .3) { const g = .35 * u + b.v[0] * x + b.v[2] * z; if (g > 0) { b.v[0] -= x * g; b.v[2] -= z * g; game.wake(); } } }
  }
  { const d = [me.p[0] - pal.p[0], me.p[2] - pal.p[2]], q = hypot(...d) || 1, r = S.walk.wide + .2; if (q < r && abs(me.p[1] - pal.p[1]) < .5) { me.p[0] += d[0] / q * (r - q); me.p[2] += d[1] / q * (r - q); } }
  me.p = shove(me.p, S.walk.wide, me.p[1], me.p[1] + S.walk.tall, S.walk.step, FENCE)[0];
  if (up) return; const g = ground(me.p, me.p[1], S.walk.step); if (me.p[1] > g + S.walk.step || me.fall) { me.fall += S.body.gravity * dt; me.p[1] -= me.fall * dt; if (me.p[1] <= g) { me.p[1] = g; me.fall = 0; sound.step(); } } else { me.p[1] += (g - me.p[1]) * (1 - exp(-dt * 14)); if (abs(g - me.p[1]) < .001) me.p[1] = g; }
}
// on a ladder: forward goes up, backward or forward with the eyes down goes down, and nothing falls
function climb(f, dt) {
  const y = me.p[1], within = (l) => me.p[0] > l.box[0] && me.p[0] < l.box[2] && me.p[2] > l.box[1] && me.p[2] < l.box[3], off = (l) => hypot(me.p[0] - l.stand[0], me.p[2] - l.stand[1]);
  let l = me.on || LADDERS.find((l) => y > l.from && y < l.y1 + .05 && within(l) && ground(me.p, y, S.walk.step) < y - .3) || (f > 0 ? reach() : null); if (!l) return null;
  const way = f > .1 ? me.pitch < -.5 ? -1 : 1 : f < -.1 ? -1 : 0, low = ground(me.p, y, .02), to = clamp(y + way * S.walk.climb * dt, l.y0, l.y1); if (Math.floor(to / .3) != Math.floor(y / .3)) sound.step(); me.p[1] = to; me.fall = 0;
  if (to < l.y1 - .4 || way < 0) { const k = 1 - exp(-dt * 9); me.p[0] += (l.stand[0] - me.p[0]) * k; me.p[2] += (l.stand[1] - me.p[2]) * k; me.v = [0, 0]; }
  me.on = l; if (way < 0 && to <= l.y0 + .001 || way < 0 && low > y - .03 && low > l.y0 + .5 || (to > l.from ? !within(l) : off(l) > .8)) me.on = null; return me.on;
}
// a ladder that you stand before and look at
function reach() { return LADDERS.find((l) => me.p[1] > l.y0 - .1 && me.p[1] < l.y1 - .6 && hypot(me.p[0] - l.stand[0], me.p[2] - l.stand[1]) < .55 && sin(me.yaw) * l.n[0] - cos(me.yaw) * l.n[1] > .6); }
function hold() {
  const b = game.held; if (!b) return; const d = ahead(), x = [cos(me.yaw), 0, sin(me.yaw)], y = cross(x, d), k = force(), o = eye();
  let p = add(add(add(o, d, S.hand.near + b.r * .5 - .28 * k), x, .32), y, -.34 + .06 * k); p[1] = max(p[1], me.p[1] + b.r * .8);
  game.aim = { p, q: qmul(qaxis([0, 1, 0], spin - me.yaw + turned), game.hold), v: [me.v[0], 0, me.v[1]] };
  if (hypot(...sub(b.p, o)) > S.hand.reach + b.r + .3) drop();
}
// ---------------------------------------------------------------- a picture
let last = null;
const state = () => { const out = me.cut || me.clay, [a, b] = out ? me.turn : [me.yaw, me.pitch], d = [sin(a) * cos(b), sin(b), -cos(a) * cos(b)], x = [cos(a), 0, sin(a)], y = cross(x, d), z = (out ? 1.9 : S.walk.zoom) * min(1, w / h / .9 + .15); return { E: out ? sub(me.clay ? add(CENTRE, y, -min(1.9, 1000 / innerHeight)) : S.walk.view, mul(d, S.walk.view[3])).slice(0, 3) : eye(), B: [...x, ...y, ...d], V: [w, h, z * h / w, z], O: B.flatMap((b) => [...b.p, b.r]), X: B.flatMap((b) => mat(b.q)), Q: pal.Q.slice() }; };
let clay = null; // made when it is first wanted
function draw(rest) { // rest: nothing has moved since the last picture
  const s = state(), l = last && frames ? last : s; if (rest) shots++; else shots = 0; frames++; const n = frames % 4096;
  const c = { ...s, K, CE: max(0, where(s.E, .02)), CUT: me.cut, ZC: S.two.flat(), LD: LADDERS.flatMap((l) => [...l.at, l.y0, l.y1, ...l.n, 0, 0]), A0: S.concrete, S0: S.lighter, P: planes, J: [(even(n, 2) - .5), (even(n, 3) - .5), n, rest || quality < 1 ? 1 : 2], PX: S.pipe, SK: mul(L.skyColour, L.sky), SF: [L.soft, L.bounce, L.below, L.walls], SC: mul(L.sunColour, L.sun), AC: mul(L.airColour, L.air), DARK: L.dark, EP: l.E, BP: l.B, VP: l.V, OP: l.O, XP: l.X, QP: l.Q, C: pal.C, CH: pal.H, CX: pal.X, CM: [pal.M[0], pal.M[1], pal.M[2] * S.pet.shine, pal.M[3]], CC: [S.pet.back, S.pet.belly, S.pet.fin, S.pet.iris, S.pet.lamp].flat(), LC: S.pet.lamp, LA: pal.lamps.flatMap((p) => [...p, S.pet.light * pal.M[2] * PI]) };
  if (me.clay) { clay ||= ready(program(CLAY)); const { p } = pose(me.clay.t); pass(clay, T.look, {}, { ...c, ...p, CUTZ: CUT_AT(p) }); } else {
  for (let i = baked ? baked < 100 ? 4 : 1 : 24; i--;) { baked++; pass(bake, lit[1], { AT0, H0: lit[0], PL, LM }, { ...c, J: [0, 0, baked % 4096, 1], N: baked < 30 ? 1e3 : rest ? 3000 : 260 }); lit.reverse(); if (i % 4 == 0) pass(smooth, LM, { AT0, H0: lit[0] }, {}); }
  const [A, C, D] = T.look.c; pass(see, T.look, { PL, LM }, c); pass(trace, T.raw, { T0: A, T1: C, T2: D, PL, LM }, c);
  const [T0, T1, T2] = T.raw.c; pass(keep, T.now, { T0, T1, H0: T.old.c[0], H1: T.old.c[1] }, { ...c, N: frames < 2 ? 1 : rest ? 900 : game.asleep ? 40 : 14 });
  pass(blend, T.mix, { T0: T.now.c[0], T1: T.now.c[1], T2 }, c);
  }
  pass(calm, T.is, { T0: me.clay ? T.look.c[0] : T.mix.c[0], T1: me.clay ? T.look.c[1] : T.now.c[1], H0: T.was.c[0] }, { ...c, N: rest && shots > 12 ? 900 : 10 });
  pass(open, T.end, { T0: T.is.c[0] }, {}); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.end.c[0].t); gl.generateMipmap(gl.TEXTURE_2D);
  const p = S.print; pass(show, null, { T: T.end.c[0] }, { V: [cv.width, cv.height, p.exposure, p.adapt], Y: [p.grain, p.corners, p.glow, p.colour], F: rest ? 0 : (frames % 16) * 7 });
  [T.old, T.now] = [T.now, T.old]; [T.was, T.is] = [T.is, T.was]; last = s;
}
// ---------------------------------------------------------------- the loop
const label = $('#n'), ring = $('#r');
function tell() {
  const c = cells[where(me.p.map((x, k) => k == 1 ? x + .5 : x))]; if (c?.room && c.name != me.room) { me.room = c.name; me.until = performance.now() + 1800; }
  const b = game.held || (seen = aim()), t = b == pal ? `${S.pet.name}　摸摸牠` : b ? `${S.solids[b.i].name}　${b.h.F.length} 面 ${b.h.E.length} 稜 ${b.h.V.length} 頂點` : me.on && !me.cut ? '往前爬上去，往後或低頭往前爬下來' : !me.cut && reach() ? '梯子　往前走就會爬' : performance.now() < me.until ? me.cut ? '藍：下室和它的管道　黃：上室和它的管道' : me.room : ''; if (t != said) label.textContent = said = t;
  document.body.classList.toggle('high', me.p[1] > S.house.top);
  ring.className = game.held ? 'full' : b ? 'on' : ''; ring.style.setProperty('--k', force());
}
let before = 0, mark = '', slow = .0167, count = 0, tried = 0, fixed = 0, stop = 0;
function frame(t) {
  requestAnimationFrame(frame); if (stop) return; const dt = clamp((t - before) / 1e3, .001, .05); before = t;
  if (me.clay) story(dt); else { tick(dt); tell(); } fit();
  const s = JSON.stringify([me.p, me.yaw, me.pitch, me.cut, me.turn, me.clay?.t, w, h]) + game.asleep, rest = s == mark && (me.clay || game.asleep && !game.held && pal.still); mark = s;
  if (rest && shots > 700) return; // finished: let the machine rest
  draw(rest);
  if (dt < .05 && !rest) { // too slow: fewer pixels; but if that does not help, the screen is what is slow, so leave it
    slow += (dt - slow) * .06; if (++count > 60) { count = 0;
      if (tried && slow > tried * .93) { quality = min(1, quality / .8); fixed = 1; } tried = 0;
      if (!fixed && slow > .0195 && quality > .4) { tried = slow; quality *= .8; } else if (!fixed && slow < .0125 && quality < 1) quality = min(1, quality * 1.08);
    }
  }
}
function tick(dt) {
  walk(dt); hold(); game.step(dt); pal.tick(dt, game, me, from && force() > .15 ? { o: eye(), d: ahead() } : null);
  if (game.hits.length) { const x = [cos(me.yaw), 0, sin(me.yaw)]; game.hits.sort((a, b) => b.v - a.v).slice(0, 4).forEach((e) => { if (/pet/.test(e.k)) { if (e.v > .9) pal.hit(e.v); return; } pal.scare(e.v, e.p); const d = sub(e.p, me.p), l = hypot(...d); sound.knock(e.v, e.m, dot(d, x) / (l || 1), l); }); game.hits.length = 0; }
}
function fit() { const s = min(devicePixelRatio, 2), a = innerWidth * s | 0, b = innerHeight * s | 0; if (cv.width != a || cv.height != b) { cv.width = a; cv.height = b; } const k = quality * min(1, sqrt(2.4e6 / (a * b))); size(max(2, a * k | 0), max(2, b * k | 0)); }
// ---------------------------------------------------------------- hands on mouse, keys, glass
const look = (x, y) => { if (me.clay) { me.turn = [me.turn[0] + x, clamp(me.turn[1] + y, -1.4, 1.4)]; return; } if (me.cut) { me.turn = [clamp(me.turn[0] + x, 2.2, 4.1), clamp(me.turn[1] + y, -.56, .16)]; return; } me.yaw += x; me.pitch = clamp(me.pitch + y, -1.45, 1.45); }, locked = () => document.pointerLockElement == cv, menu = $('#m');
const begin = () => { menu.hidden = true; sound.wake(); };
menu.onclick = (e) => { begin(); if (e.pointerType != 'touch') cv.requestPointerLock?.()?.catch?.(() => {}); };
document.onpointerlockchange = () => { if (!locked() && !me.clay) { menu.hidden = false; from = 0; for (const k in keys) keys[k] = 0; } };
const F = new Map(); // fingers, or a mouse that could not be caught
cv.onpointerdown = (e) => {
  sound.wake(); if (locked()) { if (me.cut) return; if (e.button == 0) press(); if (e.button == 2) drop(); return; } if (e.button == 2) return drop();
  cv.setPointerCapture(e.pointerId); const left = !me.clay && e.pointerType == 'touch' && e.clientX < innerWidth * .4 && ![...F.values()].some((f) => f.left); F.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, left, t: performance.now(), far: 0 });
  if (!left && game.held) { const f = F.get(e.pointerId); f.wait = setTimeout(() => { if (f.far < 12 && game.held) from = performance.now(); }, 180); }
};
cv.onpointermove = (e) => {
  if (locked()) return look(clamp(e.movementX, -200, 200) * .0021, -clamp(e.movementY, -200, 200) * .0021);
  const f = F.get(e.pointerId); if (!f) return; const x = e.clientX - f.x, y = e.clientY - f.y; f.x = e.clientX; f.y = e.clientY; f.far += hypot(x, y);
  if (f.left) { pad[0] = clamp((f.x - f.x0) / 55, -1, 1); pad[1] = clamp((f.y0 - f.y) / 55, -1, 1); } else look(-x * .0045, y * .0045);
};
cv.onpointerup = cv.onpointercancel = (e) => {
  if (locked()) { if (e.button == 0) release(); return; } const f = F.get(e.pointerId); if (!f) return; F.delete(e.pointerId); clearTimeout(f.wait);
  if (me.clay) return; if (f.left) pad[0] = pad[1] = 0; if (from) return release(); if (f.far < 12 && performance.now() - f.t < 350) { if (game.held) hurl(.45); else take(); }
};
oncontextmenu = (e) => e.preventDefault();
onwheel = (e) => { turned += e.deltaY * .0022; };
onkeydown = (e) => { if (e.ctrlKey || e.metaKey) return; if (e.code == 'KeyC' && !e.repeat) return tale(!me.clay); if (me.clay) return tell_(e); keys[e.code] = 1; if (e.repeat) return; if (e.code == 'KeyE') { if (game.held) drop(); else take(); } if (e.code == 'KeyR') { from = 0; game.reset(); pal.home(); } if (e.code == 'KeyM') sound.mute(); if (e.code == 'KeyX') cut(); if (/^Arrow|Space/.test(e.code)) e.preventDefault(); };
onkeyup = (e) => { keys[e.code] = 0; }; onblur = () => { for (const k in keys) keys[k] = 0; from = 0; };
// ---------------------------------------------------------------- the house becomes a point
const bar = $('#v input'), says = $('#v p'), ends = []; STEPS.reduce((s, [d]) => (ends.push(s + d), s + d), 0); bar.max = LONG;
function tale(on) {
  if (on == !!me.clay) return; drop(); for (const k in keys) keys[k] = 0; frames = 0; document.body.classList.toggle('tale', on); me.turn = [2.75, -.27];
  if (on) { const l = locked(); me.clay = { t: 0, go: 1, l, title: !menu.hidden }; menu.hidden = true; mark_(); if (l) document.exitPointerLock(); } else { const { l, title } = me.clay; me.clay = null; menu.hidden = !title; me.until = performance.now() + 1800; if (l) cv.requestPointerLock?.()?.catch?.(() => {}); }
}
const mark_ = () => { const m = me.clay, [, , a, b] = STEPS[pose(m.t).i]; bar.value = m.t; if (says.title != a) { says.title = a; says.innerHTML = `<b>${a}</b>${b}`; } $('#p').textContent = m.go > 0 ? '暫停' : '播放'; $('#b').textContent = m.go < 0 ? '暫停' : '倒著放'; };
function story(dt) { const m = me.clay; if (!m.go) return; m.t = clamp(m.t + m.go * dt, 0, LONG); if (m.t == (m.go > 0 ? LONG : 0)) m.go = 0; mark_(); }
const play = (way) => { const m = me.clay; m.go = m.go == way ? 0 : way; if (m.go > 0 && m.t >= LONG) m.t = 0; if (m.go < 0 && m.t <= 0) m.t = LONG; mark_(); };
const hop = (way) => { const m = me.clay, all = [0, ...ends]; m.t = way > 0 ? all.find((x) => x > m.t + .01) ?? LONG : all.findLast((x) => x < m.t - .4) ?? 0; m.go = 0; mark_(); };
const tell_ = (e) => { const c = e.code; if (c == 'Escape') tale(false); if (c == 'Space' && !e.repeat) play(1); if (c == 'ArrowRight') hop(1); if (c == 'ArrowLeft') hop(-1); if (/^Arrow|Space/.test(c)) e.preventDefault(); };
bar.oninput = () => { me.clay.t = +bar.value; me.clay.go = 0; mark_(); }; $('#p').onclick = () => play(1); $('#b').onclick = () => play(-1); $('#f').onclick = () => hop(1); $('#l').onclick = () => hop(-1); $('#q').onclick = () => tale(false); $('#c').onclick = () => tale(true);
$('#o').onclick = (e) => { e.stopPropagation(); sound.wake(); tale(true); }; $('#v').onclick = () => document.activeElement.blur();
const cut = () => { drop(); me.cut = 1 - me.cut; frames = 0; me.until = performance.now() + 4e3; $('#x').textContent = me.cut ? '回去（X）' : '剖開看（X）'; }; $('#x').onclick = cut; $('#d').onclick = drop; if (matchMedia('(pointer:coarse)').matches) document.body.classList.add('touch');
gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); requestAnimationFrame((t) => { frame(t); gl.finish(); $('#s').textContent = '點一下開始'; });
if (DEV) window.kit = { MAP, game, pal, LM: () => LM, lit: () => lit, me, S, B, take, drop, hurl, press, release, tick, draw, size, gl, cv, T: () => T, get quality() { return quality; }, get shots() { return shots; }, stop(x) { stop = x; }, async snap(name, a, b, n, moving) { stop = 1; cv.width = a; cv.height = b; size(a, b); frames = 0; shots = 0; const t = performance.now(); if (!moving) game.asleep = true; for (let i = 0; i < n; i++) { if (moving) moving(i); draw(!moving && i > 0); if (i % 8 == 7) { const p = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); await new Promise((r) => setTimeout(r)); } } const p = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); const ms = (performance.now() - t) / n; draw(!moving); const q = await new Promise((r) => cv.toBlob(r, 'image/png')); await fetch('/put/' + name, { method: 'PUT', body: q }); stop = 0; return ms.toFixed(1) + ' ms'; } };
}
