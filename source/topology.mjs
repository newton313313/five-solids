// The house with two rooms as a thick body, and what its topology is: Betti numbers by counting.
// b0: pieces; b2: closed hollows, by flooding the air; b1 from the Euler number, V – E + F – C = b0 – b1 + b2.
import { bing } from './src/plan.js';
const flat = (x) => Math.round(x * 1e6) / 1e6;
export function betti(solid) { // boxes of concrete, and boxes cut out of them first
  const all = [...solid, ...solid.flatMap((s) => s.holes || [])], G = [0, 1, 2].map((k) => [...new Set(all.flatMap((b) => [flat(b.lo[k]), flat(b.hi[k])]))].sort((a, b) => a - b)), n = G.map((g) => g.length - 1), N = n.map((x) => x + 2);
  const inside = (b, p) => p.every((x, k) => x > b.lo[k] && x < b.hi[k]), full = (i, j, k) => { if (Math.min(i, j, k) < 0 || i >= n[0] || j >= n[1] || k >= n[2]) return false; const p = [i, j, k].map((a, m) => (G[m][a] + G[m][a + 1]) / 2); return solid.some((s) => inside(s, p) && !(s.holes || []).some((h) => inside(h, p))); };
  // every corner, edge, face and block that belongs to it, as a point of a grid twice as fine
  const has = new Set(), body = []; for (let i = 0; i < n[0]; i++) for (let j = 0; j < n[1]; j++) for (let k = 0; k < n[2]; k++) if (full(i, j, k)) { body.push([i, j, k]); for (let a = 0; a < 27; a++) has.add([2 * i + a % 3, 2 * j + (a / 3 | 0) % 3, 2 * k + (a / 9 | 0)].join()); }
  let chi = 0; for (const c of has) chi += c.split(',').reduce((s, x) => s + (x & 1), 0) & 1 ? -1 : 1;
  const flood = (is, steps) => { const seen = new Set(); let parts = 0; for (let i = -1; i <= n[0]; i++) for (let j = -1; j <= n[1]; j++) for (let k = -1; k <= n[2]; k++) { if (!is(i, j, k) || seen.has([i, j, k].join())) continue; parts++; const q = [[i, j, k]]; seen.add(q[0].join()); for (const c of q) for (const s of steps) { const d = c.map((x, m) => x + s[m]); if (d.some((x, m) => x < -1 || x > n[m]) || !is(...d) || seen.has(d.join())) continue; seen.add(d.join()); q.push(d); } } return parts; };
  const near = [], six = []; for (let a = 0; a < 27; a++) { const s = [a % 3 - 1, (a / 3 | 0) % 3 - 1, (a / 9 | 0) - 1], l = s.reduce((t, x) => t + Math.abs(x), 0); if (l) near.push(s); if (l == 1) six.push(s); }
  const b0 = flood(full, near), b2 = flood((...c) => !full(...c), six) - 1; return { chi, b: [b0, b0 + b2 - chi, b2] };
}
const { BOX, LOW, UPP, RISING, SINKING, TUBE3, TUBE4, PROP3, PROP4 } = bing, base = { lo: [BOX.lo[0], RISING.lo[1], BOX.lo[2]], hi: [BOX.hi[0], BOX.lo[1], BOX.hi[2]], holes: [RISING] };
const shell = [base, { ...BOX, holes: [LOW, UPP, RISING, SINKING] }, { ...TUBE3, holes: [RISING] }, { ...TUBE4, holes: [SINKING] }];
export const kinds = { 'as it is': [...shell, PROP3, PROP4], 'without support walls': shell, 'with one support wall': [...shell, PROP3], 'with a window in the front': [base, { ...BOX, holes: [LOW, UPP, RISING, SINKING, { lo: [-4, 6.8, BOX.lo[2]], hi: [-3, 7.8, LOW.lo[2]] }] }, ...shell.slice(2), PROP3, PROP4] };
if (process.argv[1]?.endsWith('topology.mjs')) for (const k in kinds) { const { chi, b } = betti(kinds[k]); console.log(k.padEnd(28), 'Euler number', chi, ' Betti numbers', b.join(', ')); }
