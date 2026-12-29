// ============================================================================
// Vectors, and convex solids from nothing but their corners
// ============================================================================
export const { sin, cos, abs, min, max, sqrt, PI, hypot, exp } = Math;
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => mul(a, 1 / (hypot(...a) || 1));
export const clamp = (x, a, b) => max(a, min(b, x));
// faces (corners anticlockwise seen from outside), planes, edges; and for a body of density 1 its mass and its
// moment of inertia, which for a Platonic solid is the same about every axis
export function hull(V) {
  const F = [], E = [], D = [], e = 1e-6; let vol = 0, turn = 0;
  for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) for (let k = j + 1; k < V.length; k++) {
    let n = cross(sub(V[j], V[i]), sub(V[k], V[i])); if (hypot(...n) < 1e-9) continue; n = unit(n); let d = dot(n, V[i]);
    const s = V.map((v) => dot(n, v) - d); if (s.some((x) => x > e) && s.some((x) => x < -e)) continue;
    if (s.some((x) => x > e)) { n = mul(n, -1); d = -d; }
    if (F.some((f) => dot(f.n, n) > .9999)) continue;
    const at = V.map((_, m) => m).filter((m) => abs(s[m]) < e), c = mul(at.reduce((a, m) => add(a, V[m]), [0, 0, 0]), 1 / at.length), x = unit(sub(V[at[0]], c)), y = cross(n, x), a = (m) => Math.atan2(dot(sub(V[m], c), y), dot(sub(V[m], c), x));
    F.push({ n, d, at: at.sort((p, q) => a(p) - a(q)) });
  }
  for (const f of F) f.at.forEach((a, i) => {
    const b = f.at[(i + 1) % f.at.length]; if (a < b) { const d = unit(sub(V[b], V[a])); let k = D.findIndex((q) => abs(dot(q, d)) > .9999); if (k < 0) k = D.push(d) - 1; E.push([a, b, k]); }
    if (i > 1) { const p = V[f.at[0]], q = V[f.at[i - 1]], r = V[a], v = dot(p, cross(q, r)) / 6, s = add(add(p, q), r); vol += v; turn += v / 20 * (dot(p, p) + dot(q, q) + dot(r, r) + dot(s, s)); }
  });
  return { V, F, E, D, vol, turn: turn * 2 / 3, r: max(...V.map((v) => hypot(...v))) };
}
const g = (1 + sqrt(5)) / 2, signs = (...v) => v.flatMap(([a, b, c]) => [1, -1].flatMap((x) => [1, -1].flatMap((y) => [1, -1].map((z) => [a * x, b * y, c * z])))).filter((p, i, A) => A.findIndex((q) => hypot(...sub(p, q)) < 1e-9) == i), turns = ([a, b, c]) => [[a, b, c], [b, c, a], [c, a, b]];
const PLATO = [[[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]], signs([1, 1, 1]), signs(...turns([1, 0, 0])), signs([1, 1, 1], ...turns([0, 1 / g, g])), signs(...turns([0, 1, g]))];
export const plato = (i, r) => hull(PLATO[i].map((v) => mul(unit(v), r)));
