// ============================================================================
// The ground floor, in the units of the drawing it was measured from (4 cm each), and all that
// follows from it: cells for the rays, blocks for the bodies, a map for the light on the walls.
// A room is a cell; so is the hole of a door or a window, as deep as its wall.
// ============================================================================
import { min, max, abs, sqrt, hypot, cos, sin, PI } from './solids.js';
import { S } from './settings.js';
const U = S.house.unit, X = (p) => (p - 248) * U, Z = (p) => (p - 436) * U, H1 = S.house.high, H2 = S.house.shaft; export const SKY = 99;
export const at = (x, z) => [X(x), Z(z)];
// name, x from–to, z from–to, how high
const ROOMS = [['車庫', 106, 192, 334, 455], ['儲藏室', 106, 192, 458, 479], ['廁所', 195, 225, 334, 380], ['餐廳', 228, 333, 334, 380], ['客廳', 195, 333, 383, 469], ['前廊', 195, 219, 469, 482], ['玄關', 148, 219, 482, 538], ['臥室', 222, 290, 472, 538], ['廚房', 336, 390, 437, 538], ['廚房', 293, 336, 482, 538], ['樓梯', 336, 390, 334, 434, H2]];
export const STAIRS = 10;
// holes: the wall's normal; the wall from–to; the hole along the wall; from what height to what height; w: a window
const HOLES = [
  ['x', 192, 195, 420, 440, 0, 2.1], ['z', 455, 458, 116, 137, 0, 2.1], ['z', 380, 383, 201, 222, 0, 2.1], ['z', 380, 383, 237, 322, 0, 2.45], ['z', 469, 472, 228, 248, 0, 2.1], ['z', 469, 472, 265, 281, 1.5, 2.1], ['x', 333, 336, 402, 423, 0, 2.1], ['z', 434, 437, 356, 377, 0, 2.1],
  ['z', 331, 334, 120, 179, 0, .16, 'slit'], ['z', 331, 334, 203, 217, 1.4, 2.1, 'w'], ['z', 331, 334, 256, 299, .85, 2.15, 'w'], ['z', 538, 541, 163, 209, .85, 2.1, 'w'], ['x', 390, 393, 447, 467, 1.0, 2.0, 'w'], ['x', 390, 393, 490, 511, 1.0, 2.0, 'w'], ['z', 538, 541, 337, 379, 1.0, 2.0, 'w'], ['x', 390, 393, 403, 423, .9, 2.0, 'w'], ['x', 390, 393, 395, 417, 3.7, 4.8, 'w'],
];
// rooms that simply go on into one another
const JOINS = [['z', 469, 195, 219], ['z', 482, 195, 219], ['x', 336, 482, 538]];
// walls: normal; from–to; along; how high
const WALLS = [['z', 331, 334, 103, 333], ['z', 331, 334, 333, 393, H2], ['z', 380, 383, 195, 333], ['z', 434, 437, 336, 390, H2], ['z', 455, 458, 106, 192], ['z', 469, 472, 219, 290], ['z', 469, 482, 290, 333], ['z', 479, 482, 103, 195], ['z', 538, 541, 145, 393],
  ['x', 103, 106, 334, 479], ['x', 145, 148, 482, 538], ['x', 192, 195, 334, 479], ['x', 225, 228, 334, 380], ['x', 333, 336, 334, 434, H2], ['x', 333, 336, 434, 482], ['x', 219, 222, 472, 538], ['x', 290, 293, 482, 538], ['x', 390, 393, 334, 437, H2], ['x', 390, 393, 437, 538]];
export const SHUTTER = [X(120), X(179), 2.3], DOOR = [Z(502), Z(522), 2.05], TILES = X(183);
// ---------------------------------------------------------------- cells
const turn = (n, a, b, u, v, y0, y1) => n == 'x' ? [[X(a), y0, Z(u)], [X(b), y1, Z(v)]] : [[X(u), y0, Z(a)], [X(v), y1, Z(b)]];
export const cells = [...ROOMS.map(([name, a, b, c, d, h = H1]) => ({ name, room: 1, lo: [X(a), 0, Z(c)], hi: [X(b), h, Z(d)], out: [] })), ...HOLES.map(([n, a, b, u, v, y0, y1, w]) => { const [lo, hi] = turn(n, a, b, u, v, y0, y1); return { w, n: n == 'x' ? 0 : 2, lo, hi, out: [], hole: 1 }; })];
const rect = (k, lo, hi) => k ? [lo[0], lo[1], hi[0], hi[1]] : [lo[2], lo[1], hi[2], hi[1]], near = (a, b) => abs(a - b) < 1e-6;
const within = (r, k, c) => { const q = rect(k, c.lo, c.hi); return r[0] > q[0] - 1e-6 && r[1] > q[1] - 1e-6 && r[2] < q[2] + 1e-6 && r[3] < q[3] + 1e-6; };
export const windows = [];
cells.forEach((h, i) => { if (!h.hole) return; const k = h.n, r = rect(k, h.lo, h.hi); let n = 0; h.sides = [];
  cells.forEach((c, j) => { if (!c.room || !within(r, k, c)) return; if (near(c.hi[k], h.lo[k])) { c.out.push([2 * k + 1, i, r]); h.out.push([2 * k, j, r]); h.sides.push(j); n++; } if (near(c.lo[k], h.hi[k])) { c.out.push([2 * k, i, r]); h.out.push([2 * k + 1, j, r]); h.sides.push(j); n++; } });
  if (n != (h.w ? 1 : 2)) throw Error('hole ' + i + ' leads to ' + n + ' rooms');
  if (h.w) { const s = h.out[0][0] ^ 1; h.out.push([s, SKY, r]); h.dir = s & 1 ? 1 : -1; const c = h.lo.map((x, a) => (x + h.hi[a]) / 2), e = h.lo.map((x, a) => a == k ? 0 : (h.hi[a] - x) / 2); c[k] = s & 1 ? h.lo[k] : h.hi[k]; windows.push({ i, c, e, s, room: h.sides[0], slit: h.w == 'slit' }); } });
for (const [n, a, u, v] of JOINS) { const k = n == 'x' ? 0 : 2, p = k ? Z(a) : X(a), r = k ? [X(u), 0, X(v), H1] : [Z(u), 0, Z(v), H1], A = cells.findIndex((c) => c.room && near(c.hi[k], p) && within(r, k, c)), B = cells.findIndex((c) => c.room && near(c.lo[k], p) && within(r, k, c)); if (A < 0 || B < 0) throw Error('join'); cells[A].out.push([2 * k + 1, B, r]); cells[B].out.push([2 * k, A, r]); }
windows.sort((a, b) => a.room - b.room);
// the cell that p is in, −1 for none
export const where = (p, e = 0) => cells.findIndex((c) => p.every((x, k) => x >= c.lo[k] - e && x <= c.hi[k] + e));
// the way from cell a to cell b on foot: cells to go through
export function way(a, b) { const from = { [a]: -1 }, q = [a]; for (const c of q) { if (c == b) break; for (const [, n] of cells[c].out) if (n != SKY && !(n in from) && !(cells[n].hole && (cells[n].w || cells[n].lo[1] > 0))) { from[n] = c; q.push(n); } } if (!(b in from)) return []; const r = []; for (let c = b; c != a; c = from[c]) r.unshift(c); return r; }
// ---------------------------------------------------------------- the stairs: five steps, six round the corner, five; and the landing
const C = [X(363), Z(363)], RISE = H1 / 16, steps = [];
for (let i = 0; i < 5; i++) steps.push([336, 363, 392 - (i + 1) * 5.8, 392 - i * 5.8, i + 1]);
const RAY = [[336, 363], [336, 350], [350, 334], [363, 334], [377, 334], [390, 350], [390, 363]].map(([x, z]) => [X(x) - C[0], Z(z) - C[1]]), EDGE = [[[336, 363], [336, 350]], [[336, 350], [336, 334], [350, 334]], [[350, 334], [363, 334]], [[363, 334], [377, 334]], [[377, 334], [390, 334], [390, 350]], [[390, 350], [390, 363]]];
export const stairs = []; // lo, hi, and for those round the corner two planes through C
const box = (lo, hi) => ({ lo, hi, y0: lo[1], y1: hi[1], foot: [[lo[0], lo[2]], [hi[0], lo[2]], [hi[0], hi[2]], [lo[0], hi[2]]] });
steps.forEach(([a, b, c, d, n]) => stairs.push({ ...box([X(a), 0, Z(c)], [X(b), n * RISE, Z(d)]), m: [0, 0, 0, 0] }));
EDGE.forEach((e, i) => { const u = RAY[i], v = RAY[i + 1], f = [C, ...e.map(([x, z]) => [X(x), Z(z)])], n1 = [u[1], -u[0]], n2 = [-v[1], v[0]], q = (n) => n.map((x) => x / hypot(...n)), xs = f.map((p) => p[0]), zs = f.map((p) => p[1]); stairs.push({ lo: [min(...xs), 0, min(...zs)], hi: [max(...xs), (6 + i) * RISE, max(...zs)], m: [...q(n1), ...q(n2)], foot: f, y0: 0, y1: (6 + i) * RISE }); });
for (let i = 0; i < 5; i++) stairs.push({ ...box([X(363), 0, Z(363 + i * 5.8)], [X(390), (12 + i) * RISE, Z(363 + (i + 1) * 5.8)]), m: [0, 0, 0, 0] });
stairs.push({ ...box([X(336), H1 - .18, Z(392)], [X(390), H1, Z(434)]), m: [0, 0, 0, 0] }); export const CORNER = C, LANDING = Z(392);
// ---------------------------------------------------------------- blocks for the bodies: the walls without their holes, the ceilings, the stairs
export const blocks = [];
for (const [n, a, b, u, v, h = H1] of WALLS) {
  let whole = [[u, v, 0, h]]; for (const [m, c, d, s, t, y0, y1, w] of HOLES) { if (m != n || c < a || d > b || w == 'slit') continue; whole = whole.flatMap((r) => { const [p, q, l, k] = r; if (s >= q || t <= p || y0 >= k || y1 <= l) return [r]; return [[p, s, l, k], [t, q, l, k], [max(p, s), min(q, t), l, y0], [max(p, s), min(q, t), y1, k]].filter(([p, q, l, k]) => q > p && k > l + 1e-9); }); }
  for (const [p, q, l, k] of whole) blocks.push(box(...turn(n, a, b, p, q, l, k)));
}
for (const [a, b, c, d, y] of [[103, 336, 331, 541, H1], [336, 393, 437, 541, H1], [333, 393, 331, 437, H2]]) blocks.push(box([X(a), y, Z(c)], [X(b), y + .3, Z(d)]));
blocks.push(...stairs);
// ---------------------------------------------------------------- numbers for the shaders: five rows
export const TABLE = new Float32Array(256 * 6 * 4), put = (i, r, ...v) => TABLE.set(v, (r * 256 + i) * 4);
let j = 0; cells.forEach((c, i) => { put(2 * i, 0, ...c.lo, j); put(2 * i + 1, 0, ...c.hi, c.out.length); for (const [s, n, r] of c.out) { put(2 * j, 1, s, n); put(2 * j + 1, 1, ...r); j++; } const f = windows.findIndex((w) => w.room == i); put(i, 5, max(f, 0), windows.filter((w) => w.room == i).length, c.w ? c.sides[0] : -1); });
stairs.forEach((s, i) => { put(3 * i, 3, ...s.lo, 0); put(3 * i + 1, 3, ...s.hi, 0); put(3 * i + 2, 3, ...s.m); }); windows.forEach((w, i) => { put(2 * i, 4, ...w.c, w.s); put(2 * i + 1, 4, ...w.e, 0); });
// the light on the walls: every face of every cell has its patch in one picture
const GRAIN = S.house.grain, faces = []; cells.forEach((c, i) => { for (let s = 0; s < 6; s++) { const k = s >> 1, u = k ? 0 : 2, v = k == 1 ? 2 : 1, n = (a) => max(2, Math.ceil((c.hi[a] - c.lo[a]) / GRAIN) + 1); faces.push({ i, s, k, u, v, a: n(u), b: n(v) }); } });
export const LW = 256; let x = 0, y = 0, tall = 0; for (const f of [...faces].sort((p, q) => q.b - p.b || q.a - p.a)) { if (x + f.a > LW) { x = 0; y += tall; tall = 0; } f.x = x; f.y = y; x += f.a; tall = max(tall, f.b); put(f.i * 6 + f.s, 2, f.x, f.y, f.a, f.b); } export const LH = y + tall;
export const MAP = new Float32Array(LW * LH * 4); // where each of its points is, and on which face; below 0: there is a hole
for (const f of faces) { const c = cells[f.i]; for (let b = 0; b < f.b; b++) for (let a = 0; a < f.a; a++) { const p = [0, 0, 0], e = .012, q = (k, t) => max(c.lo[k] + e, min(c.hi[k] - e, c.lo[k] + (c.hi[k] - c.lo[k]) * t)); p[f.k] = f.s & 1 ? c.hi[f.k] - .004 : c.lo[f.k] + .004; p[f.u] = q(f.u, a / (f.a - 1)); p[f.v] = q(f.v, b / (f.b - 1)); const hole = c.out.find(([s, , r]) => s == f.s && p[f.u] > r[0] && p[f.v] > r[1] && p[f.u] < r[2] && p[f.v] < r[3]); MAP.set([...p, (f.i * 8 + f.s + 1) * (hole ? hole[1] == SKY || cells[hole[1]].w ? -1000 : -1 : 1)], ((f.y + b) * LW + f.x + a) * 4); } }
// ---------------------------------------------------------------- a round thing of radius r, from y0 to y1, kept out of the blocks: where to, and what pushed
export function shove(p, r, y0, y1, up) {
  const n = []; let [x, , z] = p; for (let k = 0; k < 3; k++) { let any = 0; for (const b of blocks) {
    if (b.y1 <= y0 + up || b.y0 >= y1 || x < b.lo[0] - r || x > b.hi[0] + r || z < b.lo[2] - r || z > b.hi[2] + r) continue; const F = b.foot, c = [F.reduce((s, q) => s + q[0], 0) / F.length, F.reduce((s, q) => s + q[1], 0) / F.length]; let inside = -1e9, m, best = 1e9, w;
    F.forEach((a, i) => { const q = F[(i + 1) % F.length], e = [q[0] - a[0], q[1] - a[1]], l = hypot(...e); let o = [e[1] / l, -e[0] / l]; if ((c[0] - a[0]) * o[0] + (c[1] - a[1]) * o[1] > 0) o = [-o[0], -o[1]]; const s = (x - a[0]) * o[0] + (z - a[1]) * o[1]; if (s > inside) { inside = s; m = o; } const t = max(0, min(1, ((x - a[0]) * e[0] + (z - a[1]) * e[1]) / l / l)), d = [x - a[0] - e[0] * t, z - a[1] - e[1] * t], h = hypot(...d); if (h < best) { best = h; w = d; } });
    const deep = inside > 0 ? r - best : r - inside; if (deep <= 1e-6) continue; const o = inside > 0 ? [w[0] / best, w[1] / best] : m; x += o[0] * deep; z += o[1] * deep; n.push([o[0], 0, o[1]]); any = 1; } if (!any) break; }
  return [[x, p[1], z], n];
}
// how high the ground is under p for feet at y
export function ground(p, y, up) { let g = 0; for (const s of stairs) if (s.y1 <= y + up && s.y1 > g) { const F = s.foot; let a = 0, b = 0; F.forEach((q, i) => { const w = F[(i + 1) % F.length], c = (w[0] - q[0]) * (p[2] - q[1]) - (w[1] - q[1]) * (p[0] - q[0]); if (c > 1e-9) a = 1; if (c < -1e-9) b = 1; }); if (!(a && b)) g = s.y1; } return g; }
// outside the house?
export const outside = (p) => p[0] < X(103) - .02 || p[0] > X(393) + .02 || p[2] < Z(331) - .02 || p[2] > Z(541) + .02 || p[0] < X(145) - .02 && p[2] > Z(482) + .02;
