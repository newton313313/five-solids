// The house with two rooms becomes a point, the way Hatcher tells it (Algebraic Topology, p. 4): thicken the
// walls, and what you have is a ball of clay with two fingers pushed in and the rooms hollowed out from there.
// Here it runs backwards: each room lets its air out through its own tunnel, a ball is left, the ball shrinks.
import { bing } from './plan.js'; import { HEAD } from './shaders.js';
const { BOX, LOW, UPP, RISING, SINKING, TUBE3, PROP3 } = bing, near = (a, b) => Math.abs(a - b) < 1e-6;
// both rooms in one frame: m from the wall that the tunnels share towards the room's own way in, w to the back, v from its closed end to the tunnel's open one
const XC = (PROP3.lo[0] + PROP3.hi[0]) / 2, ZC = (LOW.lo[2] + LOW.hi[2]) / 2, SLAB = BOX.hi[1] - UPP.hi[1], Y0 = LOW.lo[1] - SLAB, YC = (Y0 + BOX.hi[1]) / 2;
const n = (x) => { const s = (+x.toFixed(4)).toString(); const t = /[.e]/.test(s) ? s : s + '.'; return x < 0 ? `(${t})` : t; }; // minus a minus would become -- when the spaces go
const HALF = (PROP3.hi[0] - PROP3.lo[0]) / 2, DEEP = LOW.hi[2] - ZC, HIGH = LOW.hi[1] - LOW.lo[1], TUBE = XC - TUBE3.lo[0], SIDE = TUBE3.hi[2] - ZC, IN = [SINKING.lo[0] - XC, SINKING.hi[0] - XC, SINKING.hi[2] - ZC];
if (![near(RISING.hi[0] - XC, -IN[0]), near(RISING.lo[0] - XC, -IN[1]), near(UPP.hi[1] - UPP.lo[1], HIGH), near(IN[0], HALF)].every(Boolean)) throw Error('the two rooms are no longer mirror images');
export const CENTRE = [(BOX.lo[0] + BOX.hi[0]) / 2, YC, ZC], BALL = 3.4;
// How far the clay is from a point, below 0 inside it. Plain numbers only, so that the tests can run the very same lines.
//   THICK: how much thicker the walls are. a: how far round its tunnel the air of a room still reaches (2π: up to the support wall);
//   k: 1 when it is no wider than its tunnel; h: how far the tunnel has filled up. ROUND: 1 for a ball. SIZE: of all of it
export const FIELD = `
float box(float x, float y, float z, float x0, float y0, float z0, float x1, float y1, float z1) { float a = abs(x - (x0 + x1) * .5) - (x1 - x0) * .5, b = abs(y - (y0 + y1) * .5) - (y1 - y0) * .5, c = abs(z - (z0 + z1) * .5) - (z1 - z0) * .5, p = max(a, 0.), q = max(b, 0.), r = max(c, 0.); return sqrt(p * p + q * q + r * r) + min(max(a, max(b, c)), 0.); }
float smax(float a, float b, float r) { float h = max(r - abs(a - b), 0.); return max(a, b) + h * h / r * .25; }
float room(float m, float v, float w, float m0, float m1, float a, float k, float h) {
  float u = 7.4 * h, d = box(m, v, w, m0 + (${n(IN[0])} - m0) * k, u, -${n(DEEP)} + ${n(DEEP - IN[2])} * k, m1 + (${n(IN[1])} - m1) * k, ${n(HIGH)}, ${n(DEEP)} - ${n(DEEP - IN[2])} * k);
  d = max(d, -box(m, v, w, -${n(TUBE)}, -9., -${n(SIDE)}, ${n(HALF)}, 9., ${n(SIDE)})); d = max(d, -box(m, v, w, -${n(HALF)}, -9., 0., ${n(HALF)}, 9., 9.));
  float s = 1.5707963 - atan(w, m); if (s < 0.) s += 6.2831853; d = smax(d, sqrt(m * m + w * w) * sin(max(min(s - a, 1.57), -1.57)), .12);
  return min(d, box(m, v, w, ${n(IN[0])}, u, -${n(IN[2])}, ${n(IN[1])}, 12., ${n(IN[2])}));
}
float lower(float x, float y, float z) { return room(x - ${n(XC)}, y - ${n(LOW.lo[1])}, z - ${n(ZC)}, ${n(LOW.lo[0] - XC)}, ${n(LOW.hi[0] - XC)}, LA, LK, LH) + THICK; }
float upper(float x, float y, float z) { return room(${n(XC)} - x, ${n(UPP.hi[1])} - y, z - ${n(ZC)}, ${n(XC - UPP.hi[0])}, ${n(XC - UPP.lo[0])}, UA, UK, UH) + THICK; }
float clay(float x, float y, float z) {
  float X = (x - ${n(CENTRE[0])}) / SIZE, Y = (y - ${n(CENTRE[1])}) / SIZE, Z = (z - ${n(CENTRE[2])}) / SIZE, f = 1. - ROUND, a = ${n((BOX.hi[0] - BOX.lo[0]) / 2)} * f, b = ${n(YC - Y0)} * f, c = ${n(BOX.hi[2] - ZC)} * f, d = box(X, Y, Z, -a, -b, -c, a, b, c) - THICK * f - ${n(BALL)} * ROUND;
  if (ROUND > 0.) return d * SIZE; float r = .01 + THICK * .8;
  return smax(smax(d, -lower(x, y, z), r), -upper(x, y, z), r);
}`;
export const CLAY = HEAD + `
layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1; layout(location = 2) out vec4 o2;
uniform float THICK, UA, UK, UH, LA, LK, LH, ROUND, SIZE, CUTZ; uniform vec3 SK; // CUTZ: what lies before this plane is left out, for the eye only
${FIELD}
float at(vec3 p) { return clay(p.x, p.y, p.z); }
float seen(vec3 p) { return max(at(p), CUTZ - p.z); }
void main() {
  vec3 d = dir(gl_FragCoord.xy + J.xy), p, n; float t = 0., s = 1., face = 0.; bool hit = false; o2 = vec4(0);
  if (E.z < CUTZ) { t = d.z > 0. ? (CUTZ - E.z) / d.z : 1e3; if (t < 60. && at(E + d * t) < 0.) { hit = true; face = 1.; } }
  for (int i = 0; i < 160 && !hit && t < 40.; i++) { p = E + d * t; if (p.z < CUTZ - .001) break; s = at(p); if (s < .0007 * t * .3 + .0004) { hit = true; break; } t += s * .8; }
  if (!hit) { o0 = vec4(SK * mix(.36, .60, smoothstep(-.5, .5, d.y)), 0); o1 = vec4(0, 40, 256, 12); return; }
  p = E + d * t; float wet = clamp(THICK / .13, 0., 1.), e = .004 * max(SIZE, .05); vec3 earth = vec3(.46, .17, .075), c = mix(vec3(.50, .50, .49), earth * 1.12, wet);
  if (face > .5) { n = vec3(0, 0, -1); float k = -at(p); c = mix(vec3(.20, .20, .205), earth * .62, wet) * mix(.35, 1., smoothstep(.0, .035, k)); }
  else { vec2 k = vec2(1, -1); n = normalize(k.xyy * at(p + k.xyy * e) + k.yyx * at(p + k.yyx * e) + k.yxy * at(p + k.yxy * e) + k.xxx * at(p + k.xxx * e));
    if (ROUND == 0.) { float a = lower(p.x, p.y, p.z), b = upper(p.x, p.y, p.z); c = mix(c, vec3(.13, .30, .62), smoothstep(.05, .02, a)); c = mix(c, vec3(.78, .50, .08), smoothstep(.05, .02, b)); } }
  // one lamp behind the eye's left shoulder, and the open air
  vec3 l = normalize(vec3(-.42, .62, -.66)), q = p + n * .012; float lamp = max(dot(n, l), 0.), air = 0., w = .5;
  if (lamp > 0.) { float r = .03; for (int i = 0; i < 48 && r < 12.; i++) { vec3 z = q + l * r; if (z.z < CUTZ) break; s = at(z); lamp *= clamp(.5 + 9. * s / r, 0., 1.); if (lamp < .01) break; r += clamp(s, .03, .6); } }
  for (float i = 1.; i < 6.; i++) { float r = .11 * i * i * .5; air += w * max(r - max(at(p + n * r), CUTZ - p.z - n.z * r), 0.) / r; w *= .72; } air = clamp(1. - air * .85, 0., 1.);
  o0 = vec4(c * SK * (lamp * .42 + (.17 + .12 * n.y) * air + .02), 0); o1 = vec4(0, t, 256, 12);
}`;
// ---------------------------------------------------------------- the story: how long, what happens, what to say
const T = 2 * Math.PI, S = Math.PI, FRONT = LOW.lo[2] - ZC + .22; // just inside the front wall, also when that is thick
export const STEPS = [
  [3, {}, '有兩個房間的房子', '前牆只是為了讓你看見才拿掉，其實還在。藍是下室，黃是上室。'],
  [3, { THICK: .13 }, '把牆加厚', '厚牆隨時可以壓回薄牆，所以縮不縮得成一點，答案不會變。'],
  [6, { UA: S }, '填上室（黃）', '沿著管道繞一圈，從支撐牆的一側開始推。黏土往空的地方擠，沒有撕開，也沒有封住洞口。'],
  [6, { LA: S }, '填下室（藍）', '一樣的做法。沒有支撐牆的話，這裡會是一整圈，推不完。'],
  [3, { cut: 0 }, '換個地方切開看', '形狀沒有動，只是從正中間切。兩個房間各剩下靠近自己入口的一半。'],
  [4, { UK: 1 }, '上室縮進自己的管道', '現在黃色只是從下面戳進來的一個指洞。'],
  [4, { LK: 1 }, '下室縮進自己的管道', '藍色只是從上面戳進來的一個指洞。這就是書上說的：用手指戳黏土球。'],
  [4, { UH: 1, LH: 1 }, '把手指抽出來', '指洞變淺，最後填平。'],
  [2.5, { cut: -9 }, '一整塊，沒有洞', '兩個房間都不見了，但從頭到尾沒有撕開，也沒有黏上任何地方。'],
  [3, { ROUND: 1 }, '揉成球', '加厚的房子和實心球是同一種形狀。'],
  [4, { SIZE: .016 }, '縮成一點', '球可以縮成一點，所以有兩個房間的房子也可以。'],
  [2, {}, '一點', '往回拉，就是書上的順序：從一顆球挖出整棟房子。'],
];
export const CUT_AT = (p) => ZC + p.cut, LONG = STEPS.reduce((s, [d]) => s + d, 0), START = { THICK: 0, UA: T, UK: 0, UH: 0, LA: T, LK: 0, LH: 0, ROUND: 0, SIZE: 1, cut: FRONT };
export function pose(t) { // after t seconds
  const p = { ...START }; let i = 0; for (; i < STEPS.length; i++) { const [d, to] = STEPS[i], u = Math.min(1, Math.max(0, t / d)), e = u * u * (3 - 2 * u); for (const k in to) p[k] = k == 'SIZE' ? p[k] * (to[k] / p[k]) ** e : p[k] + (to[k] - p[k]) * e; if (t <= d || i == STEPS.length - 1) break; t -= d; }
  return { p, i };
}
