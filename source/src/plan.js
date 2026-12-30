// ============================================================================
// The house, and the house with two rooms on top of it, in the units of the drawing it was measured from (4 cm each; upstairs 243 is added to
// z, so that both floors lie above one another), and all that follows from it: cells for the rays,
// blocks for the bodies, a map for the light on the walls.
// A room is a cell; so is the hole of a door or a window, as deep as its wall.
// ============================================================================
import { min, max, abs, sqrt, hypot, cos, sin, PI } from './solids.js';
import { S } from './settings.js';
const { unit: U, high: H1, up: F2, top: H2, roof, rail, storey, slab, rim, air } = S.house, X = (p) => (p - 248) * U, Z = (p) => (p - 436) * U; export const SKY = 99;
const F3 = H2 + roof, C3 = F3 + storey, F4 = C3 + slab, C4 = F4 + storey, F5 = C4 + slab, FLOORS = [0, F2, F3, F4, F5];
// name, x from–to, z from–to, floor and ceiling; bit: only a piece of the room behind it, sill: not to be walked through, sky: faces that are open
const ROOMS = [['車庫', 106, 192, 334, 455], ['儲藏室', 106, 192, 458, 479], ['廁所', 195, 225, 334, 380], ['餐廳', 228, 333, 334, 380], ['客廳', 195, 333, 383, 469], ['前廊', 195, 219, 469, 482], ['玄關', 148, 219, 482, 538], ['臥室', 222, 290, 472, 538], ['廚房', 336, 390, 437, 538], ['廚房', 293, 336, 482, 538], ['樓梯', 336, 390, 334, 392, 0, H2], ['樓梯間', 336, 390, 392, 434],
  ...[['走廊', 333, 390, 395, 421], ['走廊', 336, 363, 392, 395, { bit: 1, sill: 1, low: 1 }], ['走廊', 363, 390, 392, 395, { bit: 1 }], ['走廊', 303, 333, 334, 421], ['走廊', 303, 323, 421, 538], ['更衣間', 326, 390, 424, 470], ['浴室', 326, 390, 473, 538], ['廁所', 244, 300, 334, 361], ['淋浴間', 185, 241, 334, 361], ['兒童房', 185, 300, 364, 480], ['前室', 185, 248, 483, 507], ['西式房間', 106, 182, 334, 413], ['寢室', 106, 182, 416, 538], ['寢室', 185, 300, 510, 538], ['寢室', 251, 300, 483, 510], ['陽台', 71, 103, 334, 538, { high: F3 }]].map(([n, a, b, c, d, more]) => [n, a, b, c, d, F2 + (more?.low || 0), more?.high || H2, more])];
export const STAIRS = 10, HALL = 11, LAND = 12;
// holes: the wall's normal; the wall from–to; the hole along the wall; from what height to what height; w: a window, air: over the wall of the balcony, and its open faces
const HOLES = [
  ['x', 192, 195, 420, 440, 0, 2.1], ['z', 455, 458, 116, 137, 0, 2.1], ['z', 380, 383, 201, 222, 0, 2.1], ['z', 380, 383, 237, 322, 0, 2.45], ['z', 469, 472, 228, 248, 0, 2.1], ['z', 469, 472, 265, 281, 1.5, 2.1], ['x', 333, 336, 402, 423, 0, 2.1], ['z', 434, 437, 356, 377, 0, 2.1],
  ['z', 331, 334, 120, 179, 0, .16, 'slit'], ['z', 331, 334, 203, 217, 1.4, 2.1, 'w'], ['z', 331, 334, 256, 299, .85, 2.15, 'w'], ['z', 538, 541, 163, 209, .85, 2.1, 'w'], ['x', 390, 393, 447, 467, 1.0, 2.0, 'w'], ['x', 390, 393, 490, 511, 1.0, 2.0, 'w'], ['z', 538, 541, 337, 379, 1.0, 2.0, 'w'], ['x', 390, 393, 403, 423, .9, 2.0, 'w'],
  ...[['x', 182, 185, 338, 359, 0, 2.1], ['z', 361, 364, 276, 295, 0, 2.1], ['z', 413, 416, 133, 171, 0, 2.3], ['x', 182, 185, 484, 505, 0, 2.1], ['z', 480, 483, 222, 243, 0, 2.1], ['x', 182, 185, 513, 538, 0, 2.3], ['x', 300, 303, 518, 537, 0, 2.1], ['z', 421, 424, 336, 357, 0, 2.1], ['z', 470, 473, 347, 368, 0, 2.1], ['x', 103, 106, 426, 447, 0, 2.1], ['x', 103, 106, 390, 408, .9, 2.1], ['x', 103, 106, 474, 512, .6, 2.1],
    ['z', 331, 334, 138, 160, .9, 2.1, 'w'], ['z', 331, 334, 193, 231, 1.3, 2.1, 'w'], ['z', 331, 334, 308, 330, .9, 2.1, 'w'], ['z', 331, 334, 353, 375, 1.0, 2.1, 'w'], ['x', 390, 393, 396, 418, .8, 2.0, 'w'], ['z', 538, 541, 124, 145, .9, 2.1, 'w'], ['z', 538, 541, 217, 260, .9, 2.1, 'w'],
    ['x', 68, 71, 331, 541, rail, F3 - F2, 'air', [0, 3, 4, 5]], ['z', 331, 334, 71, 103, rail, F3 - F2, 'air', [0, 3, 4]], ['z', 538, 541, 71, 103, rail, F3 - F2, 'air', [0, 3, 5]]].map(([n, a, b, u, v, y0, y1, ...w]) => [n, a, b, u, v, F2 + y0, F2 + y1, ...w]),
];
// windows in the roof, for the two rooms that have none: x from–to, z from–to. They are not in the drawing; without them it is night in there
const ROOF = [[232, 254, 378, 400], [350, 366, 498, 514]];
// rooms that simply go on into one another; from what height to what height
const JOINS = [['z', 469, 195, 219], ['z', 482, 195, 219], ['x', 336, 482, 538], ['z', 392, 336, 390], ['z', 392, 336, 363, F2 + 1, H2], ['z', 392, 363, 390, F2, H2], ['x', 363, 392, 395, F2 + 1, H2], ['z', 395, 336, 363, F2 + 1, H2], ['z', 395, 363, 390, F2, H2], ['x', 333, 395, 421, F2, H2], ['z', 421, 303, 323, F2, H2], ['z', 510, 251, 300, F2, H2]];
// walls: normal; from–to; along; from what height to what height
const WALLS = [['z', 331, 334, 103, 393], ['z', 380, 383, 195, 333], ['z', 434, 437, 336, 390], ['z', 455, 458, 106, 192], ['z', 469, 472, 219, 290], ['z', 469, 482, 290, 333], ['z', 479, 482, 103, 195], ['z', 538, 541, 145, 393],
  ['x', 103, 106, 334, 479], ['x', 145, 148, 482, 538], ['x', 192, 195, 334, 479], ['x', 225, 228, 334, 380], ['x', 333, 336, 334, 482], ['x', 219, 222, 472, 538], ['x', 290, 293, 482, 538], ['x', 390, 393, 334, 538],
  ...[['z', 331, 334, 103, 393], ['z', 538, 541, 103, 393], ['x', 103, 106, 334, 538], ['x', 390, 393, 334, 538], ['x', 182, 185, 334, 538], ['z', 361, 364, 185, 300], ['x', 241, 244, 334, 361], ['x', 300, 303, 334, 538], ['x', 333, 336, 334, 395], ['z', 413, 416, 106, 182], ['z', 480, 483, 185, 300], ['x', 248, 251, 483, 510], ['z', 507, 510, 185, 248], ['z', 421, 424, 323, 390], ['x', 323, 326, 424, 538], ['z', 470, 473, 326, 390],
    ['z', 392, 395, 336, 363, 1], ['x', 68, 71, 331, 541, rail], ['z', 331, 334, 71, 103, rail], ['z', 538, 541, 71, 103, rail]].map(([n, a, b, u, v, h]) => [n, a, b, u, v, F2, h ? F2 + h : H2])];
export const SHUTTER = [X(120), X(179), 2.3], DOOR = [Z(502), Z(522), 2.05], TILES = X(183);
// ---------------------------------------------------------------- cells
const part = (a, b, c, d, y0, y1) => ({ lo: [X(a), y0, Z(c)], hi: [X(b), y1, Z(d)] });
// what is left of a box when others are taken out of it
function pieces({ lo, hi }, holes) {
  let all = [[lo, hi]]; for (const h of holes) all = all.flatMap(([lo, hi]) => { if (lo.some((x, k) => h.lo[k] >= hi[k] - 1e-6 || h.hi[k] <= x + 1e-6)) return [[lo, hi]]; const r = []; lo = [...lo]; hi = [...hi]; for (const k of [0, 2, 1]) { if (h.lo[k] > lo[k] + 1e-6) { const q = [...hi]; q[k] = h.lo[k]; r.push([[...lo], q]); lo[k] = h.lo[k]; } if (h.hi[k] < hi[k] - 1e-6) { const q = [...lo]; q[k] = h.hi[k]; r.push([q, [...hi]]); hi[k] = h.hi[k]; } } return r; });
  return all.map(([lo, hi]) => ({ lo, hi }));
}
// The house with two rooms (Hatcher, Algebraic Topology, p. 4): a box with a floor in the middle. The
// only way into the lower room is a tunnel from the roof through the upper one, the only way into the
// upper room a tunnel from below through the lower one. The tunnels share a wall, and in its plane
// a support wall goes from each of them to the back.
const BOX = part(103, 282, 421, 541, F3, F5), LOW = part(106, 279, 424, 538, F3, C3), UPP = part(106, 279, 424, 538, F4, C4);
const RISING = part(148, 178, 466, 496, H2, F4), SINKING = part(181, 211, 466, 496, C3, F5); // the tunnels, inside
const TUBE3 = part(145, 181, 463, 499, F3, C3), TUBE4 = part(178, 214, 463, 499, F4, C4), PROP3 = part(178, 181, 499, 538, F3, C3), PROP4 = part(178, 181, 499, 538, F4, C4);
export const bing = { BOX, LOW, UPP, RISING, SINKING, TUBE3, TUBE4, PROP3, PROP4 };
// its light comes from panels in the ceilings, since a window would be one more hole: x from–to, z from–to, height
const PANELS = [C3, C4].flatMap((y) => [[232, 262, 432, 444, y], [116, 136, 432, 444, y], [232, 262, 510, 522, y], [116, 136, 510, 522, y]]);
// low walls round the roofs, with a gap where the ladder is
const RAILS = [part(103, 393, 331, 334, F3, F3 + rail), part(390, 393, 334, 541, F3, F3 + rail), part(282, 390, 538, 541, F3, F3 + rail), part(103, 282, 538, 541, F5, F5 + rim), part(279, 282, 421, 538, F5, F5 + rim), part(103, 106, 421, 538, F5, F5 + rim), part(106, 221, 421, 424, F5, F5 + rim), part(239, 279, 421, 424, F5, F5 + rim)];
// air: 2 belongs to the lower room, 3 to the upper, 4 to the outside. cut: the front wall, for eyes that may look through it
const more = [[LOW, [TUBE3, PROP3], '3 樓　下室', 2], [UPP, [TUBE4, PROP4], '4 樓　上室', 3], [RISING, [], '通往上室的管道', 3], [SINKING, [], '通往下室的管道', 2], [part(103, 393, 331, 541, F3, air), [BOX, ...RAILS], '屋頂', 4], [part(71, 103, 334, 538, F3, air), [], '屋頂', 4], [part(-80, 480, 100, 331, F3, air), [], '', 5], [part(106, 279, 421, 424, F3, C3), [], '', 0], [part(106, 279, 421, 424, F4, C4), [], '', 0]]
  .flatMap(([b, h, name, zone]) => pieces(b, h).map((c) => ({ ...c, name, zone, cut: !zone, room: 1, bit: 1, sill: 1, auto: 1, out: [] })));
const turn = (n, a, b, u, v, y0, y1) => n == 'x' ? [[X(a), y0, Z(u)], [X(b), y1, Z(v)]] : [[X(u), y0, Z(a)], [X(v), y1, Z(b)]];
export const cells = [...ROOMS.map(([name, a, b, c, d, y0 = 0, y1 = H1, more]) => ({ name, room: 1, ...more, lo: [X(a), y0, Z(c)], hi: [X(b), y1, Z(d)], out: [] })), ...more, ...HOLES.map(([n, a, b, u, v, y0, y1, w, sky]) => { const [lo, hi] = turn(n, a, b, u, v, y0, y1); return { w: w != 'air' && w, air: w == 'air', sky, sill: y0 % F2 > 0, n: n == 'x' ? 0 : 2, lo, hi, out: [], hole: 1 }; }), ...ROOF.map(([a, b, c, d]) => ({ w: 'w', n: 1, lo: [X(a), H2, Z(c)], hi: [X(b), F3, Z(d)], out: [], hole: 1, top: 1 })), ...PANELS.map(([a, b, c, d, y]) => ({ w: 'w', n: 1, ...part(a, b, c, d, y, y + .05), out: [], hole: 1, panel: 1 }))];
const rect = (k, lo, hi) => { const u = k ? 0 : 2, v = k == 1 ? 2 : 1; return [lo[u], lo[v], hi[u], hi[v]]; }, near = (a, b) => abs(a - b) < 1e-6;
const within = (r, k, c) => { const q = rect(k, c.lo, c.hi); return r[0] > q[0] - 1e-6 && r[1] > q[1] - 1e-6 && r[2] < q[2] + 1e-6 && r[3] < q[3] + 1e-6; };
export const windows = [];
cells.forEach((h, i) => { if (!h.hole) return; const k = h.n; let r = rect(k, h.lo, h.hi), n = 0; h.sides = []; if (h.air) { const b = cells.find((c) => c.name == '陽台'), q = rect(k, b.lo, b.hi); r = r.map((x, a) => a < 2 ? max(x, q[a]) : min(x, q[a])); }
  cells.forEach((c, j) => { if (!c.room || c.auto && !h.panel || !within(r, k, c)) return; if (near(c.hi[k], h.lo[k])) { c.out.push([2 * k + 1, i, r]); h.out.push([2 * k, j, r]); h.sides.push(j); n++; } if (near(c.lo[k], h.hi[k])) { c.out.push([2 * k, i, r]); h.out.push([2 * k + 1, j, r]); h.sides.push(j); n++; } });
  if (n != (h.w || h.air ? 1 : 2)) throw Error('hole ' + i + ' leads to ' + n + ' rooms');
  if (h.w) { const s = h.out[0][0] ^ 1; if (!h.top) h.out.push([s, SKY, r]); h.dir = s & 1 ? 1 : -1; const c = h.lo.map((x, a) => (x + h.hi[a]) / 2), e = h.lo.map((x, a) => a == k ? 0 : (h.hi[a] - x) / 2); c[k] = s & 1 ? h.lo[k] : h.hi[k]; windows.push({ i, c, e, s, room: h.sides[0], closed: h.w == 'slit' || h.panel }); } });
for (const [n, a, u, v, y0 = 0, y1 = H1] of JOINS) { const k = n == 'x' ? 0 : 2, p = k ? Z(a) : X(a), r = k ? [X(u), y0, X(v), y1] : [Z(u), y0, Z(v), y1], A = cells.findIndex((c) => c.room && near(c.hi[k], p) && within(r, k, c)), B = cells.findIndex((c) => c.room && near(c.lo[k], p) && within(r, k, c)); if (A < 0 || B < 0) throw Error('join ' + [n, a, u, v]); cells[A].out.push([2 * k + 1, B, r]); cells[B].out.push([2 * k, A, r]); }
// pieces of air that touch are open to one another; and those at the end of the world, to the sky
cells.forEach((a, i) => { if (a.auto) cells.forEach((b, j) => { if (i == j || b.auto && j < i || b.hole && !b.top) return; for (let k = 0; k < 3; k++) for (const [p, q, m, n] of [[a, b, i, j], [b, a, j, i]]) { if (!near(p.hi[k], q.lo[k])) continue; const u = rect(k, p.lo, p.hi), v = rect(k, q.lo, q.hi), r = [max(u[0], v[0]), max(u[1], v[1]), min(u[2], v[2]), min(u[3], v[3])]; if (r[2] - r[0] < 1e-4 || r[3] - r[1] < 1e-4) continue; const cut = a.cut || b.cut ? 1 : 0; p.out.push([2 * k + 1, n, r, cut]); q.out.push([2 * k, m, r, cut]); } }); });
cells.forEach((c) => { const ends = c.zone == 4 ? [c.lo[0], c.hi[0], 9, c.hi[1], c.lo[2], c.hi[2]].map((x, s) => near(x, [X(c.lo[0] < X(103) - 1e-6 ? 71 : 103), X(393), 0, air, Z(c.lo[0] < X(103) - 1e-6 ? 334 : 331), Z(c.lo[0] < X(103) - 1e-6 ? 538 : 541)][s]) ? s : -1).filter((s) => s >= 0) : c.zone == 5 ? [0, 1, 2, 3, 4, 5] : c.sky || []; for (const s of ends) c.out.push([s, SKY, rect(s >> 1, c.lo, c.hi)]); });
windows.sort((a, b) => a.room - b.room);
// the cell that p is in, −1 for none
export const where = (p, e = 0) => cells.findIndex((c) => !c.cut && !c.panel && p.every((x, k) => x >= c.lo[k] - e && x <= c.hi[k] + e));
// the way from cell a to cell b on foot: cells to go through
export function way(a, b) { const from = { [a]: -1 }, q = [a]; for (const c of q) { if (c == b) break; for (const [, n] of cells[c].out) if (n != SKY && !(n in from) && !(cells[n].w || cells[n].air || cells[n].sill)) { from[n] = c; q.push(n); } } if (!(b in from)) return []; const r = []; for (let c = b; c != a; c = from[c]) r.unshift(c); return r; }
// ---------------------------------------------------------------- the stairs: five steps, six round the corner, five; and the way up their middle
const C = [X(363), Z(363)], RISE = F2 / 16, steps = [];
for (let i = 0; i < 5; i++) steps.push([336, 363, 392 - (i + 1) * 5.8, 392 - i * 5.8, i + 1]);
const RAY = [[336, 363], [336, 350], [350, 334], [363, 334], [377, 334], [390, 350], [390, 363]].map(([x, z]) => [X(x) - C[0], Z(z) - C[1]]), EDGE = [[[336, 363], [336, 350]], [[336, 350], [336, 334], [350, 334]], [[350, 334], [363, 334]], [[363, 334], [377, 334]], [[377, 334], [390, 334], [390, 350]], [[390, 350], [390, 363]]];
export const stairs = []; // lo, hi, and for those round the corner two planes through C
const box = (lo, hi) => ({ lo, hi, y0: lo[1], y1: hi[1], foot: [[lo[0], lo[2]], [hi[0], lo[2]], [hi[0], hi[2]], [lo[0], hi[2]]] });
steps.forEach(([a, b, c, d, n]) => stairs.push({ ...box([X(a), 0, Z(c)], [X(b), n * RISE, Z(d)]), m: [0, 0, 0, 0] }));
EDGE.forEach((e, i) => { const u = RAY[i], v = RAY[i + 1], f = [C, ...e.map(([x, z]) => [X(x), Z(z)])], n1 = [u[1], -u[0]], n2 = [-v[1], v[0]], q = (n) => n.map((x) => x / hypot(...n)), xs = f.map((p) => p[0]), zs = f.map((p) => p[1]); stairs.push({ lo: [min(...xs), 0, min(...zs)], hi: [max(...xs), (6 + i) * RISE, max(...zs)], m: [...q(n1), ...q(n2)], foot: f, y0: 0, y1: (6 + i) * RISE }); });
for (let i = 0; i < 5; i++) stairs.push({ ...box([X(363), 0, Z(363 + i * 5.8)], [X(390), (12 + i) * RISE, Z(363 + (i + 1) * 5.8)]), m: [0, 0, 0, 0] });
export const CORNER = C, UPWAY = [[349.5, 402], [349.5, 363], [352.5, 352.5], [363, 348], [373.5, 352.5], [376.5, 363], [376.5, 402]].map(([x, z]) => [X(x), 0, Z(z)]); export { RISE };
// ---------------------------------------------------------------- blocks for the bodies: the walls without their holes, the ceilings, the stairs
export const blocks = [];
const carve = (lo, hi, holes) => { for (const p of pieces({ lo, hi }, holes)) blocks.push(box(p.lo, p.hi)); };
const open = [RISING, ...cells.filter((c) => c.hole && c.w != 'slit' && !c.panel)];
for (const [n, a, b, u, v, y0 = 0, y1 = H1] of WALLS) carve(...turn(n, a, b, u, v, y0, y1), open);
carve([X(103), H1, Z(331)], [X(393), F2, Z(541)], [cells[STAIRS]]); carve([X(68), H1, Z(331)], [X(103), F2, Z(541)], []); carve([X(103), H2, Z(331)], [X(393), F3, Z(541)], open);
for (const [b, holes] of [[BOX, [LOW, UPP, RISING, SINKING]], [TUBE3, [RISING]], [TUBE4, [SINKING]], [PROP3, []], [PROP4, []], ...RAILS.map((r) => [r, []])]) carve(b.lo, b.hi, holes);
blocks.push(...stairs);
// ---------------------------------------------------------------- numbers for the shaders: five rows
export const WIDE = 1024, TABLE = new Float32Array(WIDE * 6 * 4), put = (i, r, ...v) => TABLE.set(v, (r * WIDE + i) * 4);
let j = 0; cells.forEach((c, i) => { put(2 * i, 0, ...c.lo, j); put(2 * i + 1, 0, ...c.hi, c.out.length); for (const [s, n, r, cut = 0] of c.out) { put(2 * j, 1, s, n, cut); put(2 * j + 1, 1, ...r); j++; } const f = windows.findIndex((w) => w.room == i); put(i, 5, max(f, 0), windows.filter((w) => w.room == i).length, c.w ? c.sides[0] : -1, c.panel ? 1 : c.zone || 0); });
stairs.forEach((s, i) => { put(3 * i, 3, ...s.lo, 0); put(3 * i + 1, 3, ...s.hi, 0); put(3 * i + 2, 3, ...s.m); }); windows.forEach((w, i) => { put(2 * i, 4, ...w.c, w.s); put(2 * i + 1, 4, ...w.e, cells[w.i].panel ? 4 : 1); });
// the light on the walls: every face of every cell has its patch in one picture
const GRAIN = S.house.grain, faces = []; cells.forEach((c, i) => { for (let s = 0; s < 6; s++) { const k = s >> 1, u = k ? 0 : 2, v = k == 1 ? 2 : 1, n = (a) => max(2, Math.ceil((c.hi[a] - c.lo[a]) / GRAIN) + 1); const all = (c.hi[u] - c.lo[u]) * (c.hi[v] - c.lo[v]), free = c.out.filter((o) => o[0] == s).reduce((t, [, m, r]) => m == SKY && c.auto ? all : t + (r[2] - r[0]) * (r[3] - r[1]), 0); faces.push(c.auto && free > all * .999 ? { i, s, k, u, v, a: 2, b: 2 } : { i, s, k, u, v, a: n(u), b: n(v) }); } });
export const LW = 256; let x = 0, y = 0, tall = 0; for (const f of [...faces].sort((p, q) => q.b - p.b || q.a - p.a)) { if (x + f.a > LW) { x = 0; y += tall; tall = 0; } f.x = x; f.y = y; x += f.a; tall = max(tall, f.b); put(f.i * 6 + f.s, 2, f.x, f.y, f.a, f.b); } export const LH = y + tall;
export const MAP = new Float32Array(LW * LH * 4); // where each of its points is, and on which face; below 0: there is a hole
for (const f of faces) { const c = cells[f.i]; for (let b = 0; b < f.b; b++) for (let a = 0; a < f.a; a++) { const p = [0, 0, 0], e = .012, q = (k, t) => max(c.lo[k] + e, min(c.hi[k] - e, c.lo[k] + (c.hi[k] - c.lo[k]) * t)); p[f.k] = f.s & 1 ? c.hi[f.k] - .004 : c.lo[f.k] + .004; p[f.u] = q(f.u, a / (f.a - 1)); p[f.v] = q(f.v, b / (f.b - 1)); const hole = c.out.find(([s, , r, cut]) => s == f.s && !cut && p[f.u] > r[0] && p[f.v] > r[1] && p[f.u] < r[2] && p[f.v] < r[3]); MAP.set([...p, (f.i * 8 + f.s + 1) * (hole ? (hole[1] == SKY ? c : cells[hole[1]]).w ? -1000 : -1 : 1)], ((f.y + b) * LW + f.x + a) * 4); } }
// ---------------------------------------------------------------- a round thing of radius r, from y0 to y1, kept out of the blocks: where to, and what pushed
export function shove(p, r, y0, y1, up, more = []) {
  const n = []; let [x, , z] = p; for (let k = 0; k < 3; k++) { let any = 0; for (const b of more.length ? [...blocks, ...more] : blocks) {
    if (b.y1 <= y0 + up || b.y0 >= y1 || x < b.lo[0] - r || x > b.hi[0] + r || z < b.lo[2] - r || z > b.hi[2] + r) continue; const F = b.foot, c = [F.reduce((s, q) => s + q[0], 0) / F.length, F.reduce((s, q) => s + q[1], 0) / F.length]; let inside = -1e9, m, best = 1e9, w;
    F.forEach((a, i) => { const q = F[(i + 1) % F.length], e = [q[0] - a[0], q[1] - a[1]], l = hypot(...e); let o = [e[1] / l, -e[0] / l]; if ((c[0] - a[0]) * o[0] + (c[1] - a[1]) * o[1] > 0) o = [-o[0], -o[1]]; const s = (x - a[0]) * o[0] + (z - a[1]) * o[1]; if (s > inside) { inside = s; m = o; } const t = max(0, min(1, ((x - a[0]) * e[0] + (z - a[1]) * e[1]) / l / l)), d = [x - a[0] - e[0] * t, z - a[1] - e[1] * t], h = hypot(...d); if (h < best) { best = h; w = d; } });
    const deep = inside > 0 ? r - best : r - inside; if (deep <= 1e-6) continue; const o = inside > 0 ? [w[0] / best, w[1] / best] : m; x += o[0] * deep; z += o[1] * deep; n.push([o[0], 0, o[1]]); any = 1; } if (!any) break; }
  return [[x, p[1], z], n];
}
export const floor = (y) => FLOORS.findLast((f) => f < y + .12) || 0;
// how high the ground is under p for feet at y
export function ground(p, y, up) { let g = 0; for (const s of blocks) if (s.y1 <= y + up && s.y1 > g && p[0] >= s.lo[0] && p[0] <= s.hi[0] && p[2] >= s.lo[2] && p[2] <= s.hi[2]) { if (!s.m) { g = s.y1; continue; } const F = s.foot; let a = 0, b = 0; F.forEach((q, i) => { const w = F[(i + 1) % F.length], c = (w[0] - q[0]) * (p[2] - q[1]) - (w[1] - q[1]) * (p[0] - q[0]); if (c > 1e-9) a = 1; if (c < -1e-9) b = 1; }); if (!(a && b)) g = s.y1; } return g; }
// above the low walls outside: nothing to see, but nobody steps over them
export const FENCE = [part(68, 71, 331, 541, F2, air), part(68, 103, 331, 334, F2, air), part(68, 103, 538, 541, F2, air), part(103, 393, 331, 334, F3, air), part(103, 393, 538, 541, F3, air), part(390, 393, 331, 541, F3, air)].map(({ lo, hi }) => box(lo, hi));
// ladders: the middle, which way they are from who climbs, from what height to what height; from where on the air before them holds you, and how far it goes
export const LADDERS = [[103, 352, 1, 0, F2, F3], [230, 421, 0, 1, F3, F5], [163, 466, 0, -1, F2, F4, H2, RISING], [196, 466, 0, -1, F3, F5, C3, SINKING]].map(([x, z, nx, nz, y0, y1, from = y0 + .3, shaft]) => { const at = [X(x) - nx * .09, Z(z) - nz * .09], b = shaft ? [shaft.lo[0], shaft.lo[2], shaft.hi[0], shaft.hi[2]] : nx ? [at[0] - .62, at[1] - .42, X(x) + .05, at[1] + .42] : [at[0] - .42, at[1] - .62, at[0] + .42, Z(z) + .05]; return { at, n: [nx, nz], y0, y1, from, box: b, stand: [at[0] - nx * .36, at[1] - nz * .36] }; });
// outside the house?
export const outside = (p) => { const up = p[1] > H1 + .1; return p[0] < X(up ? 68 : 103) - .02 || p[0] > X(393) + .02 || p[2] < Z(331) - .02 || p[2] > Z(541) + .02 || !up && p[0] < X(145) - .02 && p[2] > Z(482) + .02; };
// where somebody throws back what fell out: a place, and the side that is outside
export const gates = [...windows.filter((w) => !w.closed), ...[[180, 332.5, 4], [330, 332.5, 4], [391.5, 450, 1], [336, 539.5, 5]].map(([x, z, s]) => ({ c: [X(x), F3 + rail + .4, Z(z)], s })), { c: [X(190), F5 + rim + .4, Z(539.5)], s: 5 }, ...[365, 436, 507].map((z) => ({ c: [X(69.5), F2 + rail + .4, Z(z)], s: 0 }))];
