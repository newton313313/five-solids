// ============================================================================
// Rigid bodies: a few convex solids in a house of blocks. 240 steps a second; contacts from
// separating axes and clipped faces; impulses with friction, solved in turn.
// ============================================================================
import { hull, plato, add, sub, mul, dot, cross, unit, clamp, hypot, abs, max, min, sqrt, sin, cos } from './solids.js';
import { S } from './settings.js';
import { nearest } from './pet.js';
import { blocks, windows, cells, outside } from './plan.js';
const R = Math.random, H = 1 / 240, NEAR = .004, SLOP = .0006;
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qunit = (q) => { const l = hypot(...q); return q.map((x) => x / l); };
export const qaxis = (n, a) => [...mul(n, sin(a / 2)), cos(a / 2)];
// the turn that brings a to b
export const qfrom = (a, b) => { const d = dot(a, b); if (d < -.99999) return qaxis(unit(cross(a, abs(a[0]) < .7 ? [1, 0, 0] : [0, 1, 0])), Math.PI); return qunit([...cross(a, b), 1 + d]); };
export const qrot = (q, v) => { const t = mul(cross(q, v), 2); return add(add(v, t, q[3]), cross(q, t)); };
export { qmul };
function place(b) { // corners, normals and edges where they are now
  const { h, p, q } = b; b.V = h.V.map((v) => add(p, qrot(q, v))); b.N = h.F.map((f) => qrot(q, f.n)); b.O = h.F.map((f, i) => f.d + dot(b.N[i], p)); b.D = h.D.map((d) => qrot(q, d));
}
const still = (V, p) => { const h = hull(V), b = { h, p, q: [0, 0, 0, 1], v: [0, 0, 0], w: [0, 0, 0], im: 0, ii: 0, r: h.r }; place(b); return b; };
const WORLD = { p: [0, 0, 0], v: [0, 0, 0], w: [0, 0, 0], im: 0, ii: 0 };
// the walls, ceilings and steps, each a solid that does not move
export const HOUSE = blocks.map((b) => { const c = b.lo.map((x, k) => (x + b.hi[k]) / 2), V = b.foot.flatMap(([x, z]) => [b.y0, b.y1].map((y) => [x - c[0], y - c[1], z - c[2]])); return Object.assign(still(V, c), { lo: b.lo, hi: b.hi, box: b.foot.length == 4 && b.foot[0][1] == b.foot[1][1] }); });
const PIPE = still([0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => [-1.4, 1.4].map((y) => [.022 * cos(i * Math.PI / 4), y, .022 * sin(i * Math.PI / 4)])), [S.pipe[0], 1.4, S.pipe[1]]);

// which face of a is b furthest in front of
function faces(a, b, near) {
  let best = -1e9, k = 0;
  for (let i = 0; i < a.N.length; i++) { const n = a.N[i]; let s = 1e9; for (const v of b.V) { const d = n[0] * v[0] + n[1] * v[1] + n[2] * v[2]; if (d < s) s = d; } s -= a.O[i]; if (s > best) { best = s; k = i; if (s > near) break; } }
  return [best, k];
}
function touch(a, b, out) {
  const near = NEAR + hypot(...sub(a.v, b.v)) * H; // as far as they may come together in this step
  if (hypot(...sub(a.p, b.p)) > a.r + b.r + near) return;
  const [sa, ka] = faces(a, b, near); if (sa > near) return; const [sb, kb] = faces(b, a, near); if (sb > near) return;
  let se = -1e9, ne, ia, ib; const c = sub(b.p, a.p);
  for (let i = 0; i < a.D.length; i++) for (let j = 0; j < b.D.length; j++) {
    let n = cross(a.D[i], b.D[j]); const l = hypot(...n); if (l < .02) continue; n = mul(n, (dot(n, c) < 0 ? -1 : 1) / l);
    let hi = -1e9, lo = 1e9; for (const v of a.V) { const d = n[0] * v[0] + n[1] * v[1] + n[2] * v[2]; if (d > hi) hi = d; } for (const v of b.V) { const d = n[0] * v[0] + n[1] * v[1] + n[2] * v[2]; if (d < lo) lo = d; }
    if (lo - hi > se) { se = lo - hi; ne = n; ia = i; ib = j; if (se > near) return; }
  }
  if (se > max(sa, sb) + .0015) { // two edges cross: the nearest points of the two
    const pick = (o, k, s) => { let m = -1e9, r; for (const [x, y, d] of o.h.E) if (d == k) { const t = dot(add(o.V[x], o.V[y]), ne) * s; if (t > m) { m = t; r = [o.V[x], o.V[y]]; } } return r; };
    const [p, p1] = pick(a, ia, 1), [q, q1] = pick(b, ib, -1), u = sub(p1, p), v = sub(q1, q), w = sub(p, q), A = dot(u, u), B = dot(u, v), C = dot(v, v), D = dot(u, w), F = dot(v, w), k = A * C - B * B, s = clamp((B * F - C * D) / k, 0, 1), t = clamp((A * F - B * D) / k, 0, 1);
    out.push({ a, b, n: ne, s: se, p: mul(add(add(p, u, s), add(q, v, t)), .5) }); return;
  }
  const flip = sb > sa + .0005, R = flip ? b : a, I = flip ? a : b, k = flip ? kb : ka, n = R.N[k]; // clip the other's face by the sides of this one
  let m = 2, f = 0; I.N.forEach((x, i) => { const d = dot(x, n); if (d < m) { m = d; f = i; } });
  let P = I.h.F[f].at.map((i) => I.V[i]); const L = R.h.F[k].at;
  for (let i = 0; i < L.length && P.length; i++) { const o = R.V[L[i]], s = cross(sub(R.V[L[(i + 1) % L.length]], o), n), Q = []; P.forEach((x, j) => { const y = P[(j + 1) % P.length], d = dot(s, sub(x, o)), e = dot(s, sub(y, o)); if (d <= 0) Q.push(x); if (d * e < 0) Q.push(add(x, sub(y, x), d / (d - e))); }); P = Q; }
  for (const x of P) { const s = dot(n, x) - R.O[k]; if (s < near) out.push({ a, b, n: flip ? mul(n, -1) : n, s, p: add(x, n, -s / 2) }); }
}
function walls(b, out) {
  const near = NEAR + (hypot(...b.v) + hypot(...b.w) * b.r) * H, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const v of b.V) for (let k = 0; k < 3; k++) { if (v[k] < lo[k]) lo[k] = v[k]; if (v[k] > hi[k]) hi[k] = v[k]; }
  if (lo[1] < near) for (const v of b.V) if (v[1] < near) out.push({ a: WORLD, b, n: [0, 1, 0], s: v[1], p: v });
  if (b.out) return;
  for (const w of HOUSE) {
    if (lo[0] > w.hi[0] + near || hi[0] < w.lo[0] - near || lo[1] > w.hi[1] + near || hi[1] < w.lo[1] - near || lo[2] > w.hi[2] + near || hi[2] < w.lo[2] - near) continue;
    // in front of one side of a wall and nowhere near its ends, it might as well be a plane
    let k = -1; if (w.box) for (let a = 0; a < 3; a++) { const c = (a + 1) % 3, d = (a + 2) % 3; if (lo[c] > w.lo[c] - .02 && hi[c] < w.hi[c] + .02 && lo[d] > w.lo[d] - .02 && hi[d] < w.hi[d] + .02 && (b.p[a] > w.hi[a] || b.p[a] < w.lo[a])) k = a; }
    if (k < 0) { touch(w, b, out); continue; }
    const g = b.p[k] > w.hi[k] ? 1 : -1, n = [0, 0, 0], e = g > 0 ? w.hi[k] : -w.lo[k]; n[k] = g; for (const v of b.V) { const s = v[k] * g - e; if (s < near) out.push({ a: WORLD, b, n, s, p: v }); }
  }
  if (hypot(b.p[0] - PIPE.p[0], b.p[2] - PIPE.p[2]) < .6) touch(PIPE, b, out);
}
// 礫燈 is three soft balls that share one speed; from above, or with its back to a wall, it stands firm
function soft(o, b, out) {
  for (const s of o.balls) { if (hypot(...sub(s.p, b.p)) > s.r + b.r + .06) continue; const [d, n, p] = nearest(b, s.p), e = d - s.r; if (e < NEAR + hypot(...sub(b.v, o.v)) * H) out.push({ a: n[1] > .6 || o.pushed.some((m) => dot(m, n) > .3) ? { i: o.i, p: o.p, v: [o.v[0], 0, o.v[2]], w: o.w, im: 0, ii: 0 } : o, b, n, s: e, p }); }
}
export function world(pet) {
  const B = S.solids.map((o, i) => { const h = plato(i, o.r), m = h.vol * S.body.density; return { i, h, r: h.r, m, im: 1 / m, ii: 1 / (h.turn * S.body.density), p: [0, 0, 0], q: [0, 0, 0, 1], v: [0, 0, 0], w: [0, 0, 0], out: 0 }; });
  const w = { B, held: null, aim: null, still: 0, asleep: false, hits: [], wake() { w.asleep = false; w.still = 0; }, step, reset, level };
  let left = 0;
  // the turn that lays the face that is lowest now flat
  function level(b) { let k = 0; b.N.forEach((n, i) => { if (n[1] < b.N[k][1]) k = i; }); return qunit(qmul(qfrom(b.N[k], [0, -1, 0]), b.q)); }
  function reset() {
    w.held = null; B.forEach((b, i) => { const o = S.solids[i], f = b.h.F[0]; b.q = qmul(qaxis([0, 1, 0], o.yaw), qfrom(f.n, [0, -1, 0])); b.p = [o.at[0], f.d + .0005, o.at[1]]; b.v = [0, 0, 0]; b.w = [0, 0, 0]; b.out = 0; place(b); }); w.wake();
  }
  function step(dt) { if (w.asleep && !w.held) return; left = min(left + dt, .05); while (left >= H) { left -= H; once(); } }
  function once() {
    for (const b of B) {
      if (b == w.held) { // the hand pulls it to where it should be, with limited strength
        const { p, q, v } = w.aim; let d = mul(sub(p, b.p), 14); const l = hypot(...d); if (l > 7) d = mul(d, 7 / l);
        let a = sub(add(d, v), b.v); const k = hypot(...a), most = 90 * H; if (k > most) a = mul(a, most / k); b.v = add(b.v, a);
        let e = qmul(q, [-b.q[0], -b.q[1], -b.q[2], b.q[3]]); if (e[3] < 0) e = e.map((x) => -x); let t = sub(mul([e[0], e[1], e[2]], 24), b.w); const m = hypot(...t); if (m > 1.2) t = mul(t, 1.2 / m); b.w = add(b.w, t);
      } else b.v[1] -= S.body.gravity * H;
    }
    const C = [];
    B.forEach((b, i) => { walls(b, C); for (let j = i + 1; j < B.length; j++) touch(b, B[j], C); if (pet && !b.out) soft(pet, b, C); });
    for (const c of C) {
      const { a, b, n } = c; c.ra = sub(c.p, a.p); c.rb = sub(c.p, b.p); const t = unit(cross(n, abs(n[0]) < .7 ? [1, 0, 0] : [0, 1, 0])); c.t = [t, cross(n, t)]; c.f = [0, 0]; c.j = 0;
      c.mass = (d) => { const x = cross(c.ra, d), y = cross(c.rb, d); return 1 / (a.im + b.im + a.ii * dot(x, x) + b.ii * dot(y, y)); }; c.mn = c.mass(n); c.mt = c.t.map(c.mass);
      c.v0 = speed(c, n);
    }
    for (let i = 0; i < 10; i++) for (const c of C) solve(c, c.s > 0 ? c.s / H : max(-1.5, .15 * (min(0, c.s + SLOP)) / H));
    for (const b of B) { b.p = add(b.p, b.v, H); const l = hypot(...b.w); if (l > 1e-9) b.q = qunit(qmul(qaxis(mul(b.w, 1 / l), l * H), b.q)); }
    for (let i = 0; i < 4; i++) for (const c of C) solve(c, max(0, c.s) / H);
    for (const c of C) if (c.v0 < -.5 && c.j > 0) push(c, c.n, c.mn * (-speed(c, c.n) - S.body.bounce * c.v0)); // bounce
    // what can be heard: the hardest contact of each pair
    for (const c of C) if (c.v0 < -.25 && c.j > 0) { const k = (c.a.i ?? 'w') + ',' + c.b.i, e = w.hits.find((x) => x.k == k), v = -c.v0; if (!e) w.hits.push({ k, v, m: 1 / (c.a.im + c.b.im), p: c.p }); else e.v = max(e.v, v); }
    let calm = !w.held;
    for (const b of B) {
      const s = hypot(...b.v), t = hypot(...b.w), slow = s < .03 && t < .12; b.v = mul(b.v, slow ? .97 : 1 - .05 * H); b.w = mul(b.w, slow ? .97 : 1 - .35 * H); if (t > 30) b.w = mul(b.w, 30 / t);
      if (!b.out && outside(b.p)) { b.out = 1e-9; b.by = windows.filter((w) => !w.slit).sort((x, y) => hypot(...sub(x.c, b.p)) - hypot(...sub(y.c, b.p)))[0]; } // out of a window: somebody throws it back in
      if (b.out && (b.out += H) > 2.4) { const { c, s } = b.by, k = s >> 1, g = s & 1 ? 1 : -1; if (!B.some((o) => o != b && !o.out && hypot(...sub(o.p, c)) < .6)) { b.out = 0; b.p = [...c]; b.p[k] += g * .06; b.v = [0, 1.2, 0].map((x) => x + (R() - .5) * .3); b.v[k] = -g * (2.6 + R()); b.w = [0, 1, 2].map(() => R() * 6 - 3); b.q = level(b); } }
      place(b); if (!slow || b.out) calm = false;
    }
    w.still = calm ? w.still + H : 0; if (w.still > .5) { w.asleep = true; for (const b of B) { b.v = [0, 0, 0]; b.w = [0, 0, 0]; } }
  }
  const speed = (c, d) => dot(d, sub(add(c.b.v, cross(c.b.w, c.rb)), add(c.a.v, cross(c.a.w, c.ra))));
  function push(c, d, j) { const { a, b } = c; if (a.im) { a.v = add(a.v, d, -j * a.im); a.w = add(a.w, cross(c.ra, d), -j * a.ii); } b.v = add(b.v, d, j * b.im); b.w = add(b.w, cross(c.rb, d), j * b.ii); }
  function solve(c, bias) {
    let j = max(0, c.j - c.mn * (speed(c, c.n) + bias)); push(c, c.n, j - c.j); c.j = j;
    const lim = S.body.friction * c.j; let f = c.t.map((t, i) => c.f[i] - c.mt[i] * speed(c, t)); const l = hypot(...f); if (l > lim) f = f.map((x) => x * lim / l);
    c.t.forEach((t, i) => push(c, t, f[i] - c.f[i])); c.f = f;
  }
  reset(); return w;
}
// the first solid along a ray: [distance, body]; `wide` makes them easier to hit
export function ray(B, o, d, wide = 0) {
  let best = [1e9, null];
  for (const b of B) { let a = -1e9, z = 1e9; b.N.forEach((n, i) => { const k = dot(n, d), s = b.O[i] + wide - dot(n, o), t = s / k; if (abs(k) < 1e-9) { if (s < 0) a = 1e9; } else if (k < 0) a = max(a, t); else z = min(z, t); }); if (a < z && z > 0 && a < best[0]) best = [max(a, 0), b]; }
  return best;
}
