// ============================================================================
// The picture, all of it by rays: a room is a box and a solid is a few planes, so every
// ray is exact and there is no mesh and no shadow map.
//   0 LOOK   what the eye sees, and its concrete
//   1 TRACE  how much of each light reaches it, from a few rays
//   2 KEEP   the same place in the last pictures, so that few rays are enough
//   3 MIX    smooths what is still rough within one flat face, and lights the concrete
//   4 CALM   smooth edges, from the last pictures again
//   5 SHOW   the print
// The concrete is that of atelier/kit/shaders.js.
// ============================================================================
export const HEAD = /*glsl*/`#version 300 es
precision highp float; precision highp int;
uniform vec4 R;                 // the room: half width, height, back, front
uniform vec4 G;                 // the window: middle y, z, half height, half width
uniform vec3 E; uniform mat3 B; // eye; right, up, forward
uniform vec4 V;                 // width, height, zoom x, zoom y
uniform vec4 J;                 // shift in the pixel x, y; number of this picture; rays a light
#define W R.x
#define HI R.y
#define ZB R.z
#define ZF R.w
float one(float id) { return id > 191. && id < 250. ? 192. : id; } // all of 礫燈 is one thing
vec3 dir(vec2 c) { return normalize(B * vec3((c / V.xy * 2. - 1.) / V.zw, 1)); }
`;
const SOLIDS = /*glsl*/`
uniform vec4 P[50];             // the planes of the solids, as they lie in themselves
uniform vec4 O[5];              // place, radius
uniform mat3 X[5];              // turned by
uniform float S0;                // how much lighter the solids are
uniform vec3 K, A0;             // towards the sun; colour of the concrete
uniform vec4 L[3];              // light that is not the sun's: sky, wall, – ; w: softness of the sun, –, –
uniform vec4 U[8]; uniform vec3 UN[8]; uniform vec3 UC; // where the sun falls: place and strength, which way it looks; colour
uniform float PX;               // the pipe
const int AT[6] = int[](0, 4, 10, 18, 30, 50);
float hash(vec3 p) { p = fract(p * vec3(.1031, .1130, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = p - i; f *= f * (3. - 2. * f);
  #define H(x, y) hash(vec3(i + vec2(x, y), 5.))
  return mix(mix(H(0, 0), H(1, 0), f.x), mix(H(0, 1), H(1, 1), f.x), f.y);
}
float fbm(vec2 p) { float a = 0., w = .5; for (int i = 0; i < 5; i++) { a += w * noise(p); p = p * 2.03 + p.yx * vec2(.3, -.3) + 7.; w *= .5; } return a; }
// ray against solid i: how far, and which plane
float solid(int i, vec3 o, vec3 d, out int k) {
  vec3 c = o - O[i].xyz; float b = dot(c, d), q = b * b - dot(c, c) + O[i].w * O[i].w; if (q < 0. || -b + sqrt(q) < 0.) return 1e9;
  c = c * X[i]; d = d * X[i]; float n = -1e9, f = 1e9; k = 0;
  for (int j = AT[i]; j < AT[i + 1]; j++) { float a = dot(P[j].xyz, d), s = P[j].w - dot(P[j].xyz, c), t = s / a; if (a < 0.) { if (t > n) { n = t; k = j; } } else f = min(f, t); if (n > f) return 1e9; }
  return n > 0. ? n : 1e9;
}
float pipe(vec3 o, vec3 d, float r) { vec2 c = o.xz - vec2(PX, ZB + .055), e = d.xz; float a = dot(e, e), b = dot(c, e), q = b * b - a * (dot(c, c) - r * r); if (q < 0.) return 1e9; float t = (-b - sqrt(q)) / a; return t > 0. ? t : 1e9; }
// 礫燈: tapered rods, melted together
uniform vec4 Q[48]; uniform vec4 C;  // the rods, end by end; a ball round them all
float seg(vec3 p, int i, out float h, out vec3 o) { vec4 a = Q[2 * i], b = Q[2 * i + 1]; vec3 e = b.xyz - a.xyz; o = p - a.xyz; h = clamp(dot(o, e) / dot(e, e), 0., 1.); o -= e * h; return length(o) - mix(a.w, b.w, h); }
// how near a ray comes to a rod: exact for a rod of even thickness, and needs no steps
float miss(vec3 o, vec3 d, int i, float far) { vec4 a = Q[2 * i], b = Q[2 * i + 1]; vec3 e = b.xyz - a.xyz, w = o - a.xyz; float B = dot(d, e), c = dot(e, e), D = dot(d, w), F = dot(e, w), h = clamp((F - B * D) / max(c - B * B, 1e-9), 0., 1.), t = clamp(B * h - D, 0., far); h = clamp((F + t * B) / c, 0., 1.); return length(w + d * t - e * h) - mix(a.w, b.w, h); }
bool ball(vec3 o, vec3 d, out float t0, out float t1) { vec3 c = o - C.xyz; float b = dot(c, d), q = b * b - dot(c, c) + C.w * C.w; if (q < 0.) return false; q = sqrt(q); t0 = max(-b - q, 0.); t1 = -b + q; return t1 > 0.; }
// is anything between o and o + d * t?
bool hidden(vec3 o, vec3 d, float t) { int k; for (int i = 0; i < 5; i++) if (solid(i, o, d, k) < t) return true; float a, b; if (ball(o, d, a, b) && a < t) for (int i = 0; i < 18; i++) if (miss(o, d, i, t) < -.0015) return true; return false; }
`;
export const LOOK = HEAD + SOLIDS + /*glsl*/`
layout(location = 0) out vec4 o0; // the true way the surface looks; how damp
layout(location = 1) out vec4 o1; // –; distance; which face
layout(location = 2) out vec4 o2; // colour; how open the corner is
float ridge(vec2 q, float w) { return smoothstep(w, 0., abs(fbm(q) - .5)); }

// board-marked concrete: height in mm of a wall at q metres (x along, y up), and its tone
float height(vec2 q, out float tone, float ground) {
  vec2 pan = vec2(1.24, 2.02), c = floor(q / pan), f = q - c * pan, e = min(f, pan - f);
  float id = hash(vec3(c, 3)), board = floor(f.y / .135), y = fract(f.y / .135), r = mix(.5, hash(vec3(board, c * 7.)), 1.);
  float grain = fbm(vec2(q.x * 1.7 + r * 50., f.y * 46.)), wide = fbm(q * 1.3 + 4.), fine = fbm(q * 38.);
  float seam = smoothstep(.007, .001, min(e.x, e.y)), line = smoothstep(.05, .0, min(y, 1. - y)) * (1. - ground);
  float h = (r - .5) * 1.1 * (1. - ground) + (grain - .5) * 1.4 * (1. - .7 * ground) + (fine - .5) * 1.1 + (wide - .5) * 3. - seam * 3.5 + line * (.7 * r - .5) * 2.;
  tone = .82 + .32 * (wide - .5) + .16 * (id - .5) + (.12 * (r - .5) + .22 * (grain - .5)) * (1. - ground) + .28 * (fine - .5) - .30 * seam - line * .10;
  // pores left by air, of three sizes
  for (float s = 38.; s < 210.; s *= 2.2) { vec2 g = q * s, i = floor(g); float k = hash(vec3(i, s)); vec2 d = g - i - .5 - (vec2(hash(vec3(i, 1. + s)), hash(vec3(i, 2. + s))) - .5) * .6;
    float a = smoothstep(.34 * k, .2 * k, length(d)) * step(.84 + .13 * noise(q * 2.) + .06 * ground, k); h -= a * 60. / s; tone -= a * .38; }
  // holes of the form ties
  vec2 t = abs(f - pan * .5) - pan * vec2(.27, .34); float d = length(t);
  tone -= (smoothstep(.024, .018, d) * .5 * (1. - ground) - smoothstep(.045, .02, abs(d - .026)) * .06); h -= smoothstep(.022, .017, d) * 12. * (1. - ground);
  // cracks as thin as a hair
  float k = ridge(q * vec2(.55, .8) + 11.3, .0035) * smoothstep(.45, .6, noise(q * .8 + 3.)); h -= k * 3.; tone -= k * .42;
  return h;
}

// the concrete at c on a flat face with axes u, v: tilts n, gives height and tone
float rough(vec2 c, vec3 u, vec3 v, float ground, inout vec3 n) {
  float h = 0., t0 = 0.; vec3 s = vec3(0);
  for (int i = 0; i < 3; i++) { float t = 0., x = height(c + vec2(i == 1, i == 2) * .0015, t, ground); if (i == 0) { h = x; t0 = t; } else s += (x - h) * (i == 1 ? u : v); }
  n = normalize(n - clamp(s * .001 / .0015, -.8, .8)); return max(t0, .12);
}
uniform mat3 CH; uniform vec3 CX; uniform vec4 CM; uniform vec3 CC[5]; // its head: side, up, forward; its side; fin, lids, lamps, pupils; colours: back, belly, fin, iris, lamp
int rod[24], rods = 0, part, stuff; // what is near this ray; the nearest rod; 0 skin, 1 fin, 2 eye, 3 feeler, 4 lamp
float melt(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float along(int i, float h) { return i == 0 ? h * .165 - .165 : i == 1 ? h * .15 : i == 2 ? .15 + h * .2 : i == 4 ? -.165 - h * .135 : -.30 - h * .11; } // place on the back, metres
vec3 eyeball(float s) { return Q[6].xyz + CH * vec3(s * .051, .022, .046); }
float above(int i, vec3 o) { return i == 2 ? .55 * o.y - .85 * dot(o, vec3(CX.z, 0, -CX.x)) : o.y; } // the neck stands up, so its back is behind
float shape(vec3 p) {
  float d = 1e9, f = 1e9, l = 1e9, m = 1e9, e, h; vec3 o; part = 0; stuff = 0;
  for (int j = 0; j < rods; j++) { int i = rod[j]; e = seg(p, i, h, o); if (i > 21) l = min(l, e); else if (i > 17) { if (e < f) { f = e; stuff = 3; } } else {
    if (e < m) { m = e; part = i; } d = melt(d, e, i < 3 ? .08 : i == 3 ? .045 : i < 6 ? .06 : i % 2 == 0 ? .05 : .02);
    if (i < 2) { float s = along(i, h), r = length(o) - e, y = (.026 + .075 * CM.x * (.45 + .55 * abs(cos(s * 38.)))) * smoothstep(.16, .07, s) * smoothstep(-.175, -.09, s); float g = max(abs(dot(o, CX)) - .0035 - .004 * smoothstep(.05, .0, e), e - y * smoothstep(.30, .85, above(i, o) / length(o))); if (g < f) { f = g; stuff = 1; } } } }
  if (f > d) stuff = 0; d = melt(d, f, .012);
  for (float s = -1.; s < 2.; s += 2.) { e = length(p - eyeball(s)) - .040; if (e < d) { d = e; stuff = 2; } }
  if (l < d) { d = l; stuff = 4; } return d;
}
float pet(vec3 o, vec3 d, float far) {
  float a, b; if (!ball(o, d, a, b) || a > far) return 1e9; for (int i = 0; i < 24; i++) if (miss(o, d, i, 99.) < (i < 6 ? .09 : .055)) rod[rods++] = i; if (rods == 0) return 1e9;
  b = min(b, far); for (int i = 0; i < 90 && a < b; i++) { float s = shape(o + d * a); if (s < .0003 + .0003 * a) return a; a += s * .8; } return 1e9;
}
// its skin at p; n: tilted by the grain. below 0 in gloss: it shines by itself
vec3 skin(vec3 p, vec3 d, inout vec3 n, out float gloss) {
  float h; vec3 o, l = (p - Q[6].xyz) * CH, c; seg(p, part, h, o); gloss = .06; int m = stuff; vec3 F = vec3(CX.z, 0, -CX.x), z = p - Q[1].xyz; float s = dot(z, F), a = atan(dot(z, CX), z.y), edge = 1. - abs(dot(n, d));
  if (m == 4) { gloss = -1.; return CC[4] * CM.z * mix(2.2, .8, edge * edge); }
  if (m == 2) {
    float k = l.x < 0. ? -1. : 1.; vec3 e = (p - eyeball(k)) * CH / .040, x = normalize(vec3(k * .62, .08, .78)); float r = length(e - x), t = atan(e.y - x.y, e.z - x.z), lid = mix(1.15, -.62, CM.y), y = e.y + .16 * e.z * e.z;
    if (y < lid && y > -1.05 + .30 * CM.y) { gloss = .9; float u = CM.w * .95; c = CC[3] * (.35 + .65 * smoothstep(u, 1., r)) * (.75 + .5 * noise(vec2(t * 9., r * 3.))); c = mix(c, vec3(.004, .006, .008), smoothstep(u + .06, u - .02, r)); c *= smoothstep(1.16, .98, r) * .97 + .03; vec3 b = normalize(-d + B[1] * .55 - B[0] * .45); return mix(c, vec3(1.2), smoothstep(.972, .982, dot(n, b)) + .5 * smoothstep(.990, .996, dot(n, normalize(-d - B[1] * .4 + B[0] * .3)))); }
    c = CC[0] * mix(1.5, .35, smoothstep(.10, .0, abs(y - lid))); return c;
  }
  if (m == 3) return CC[0] * mix(1.5, .35, smoothstep(.09, .22, l.y));
  float grain, w = smoothstep(.0, .13, dot(z, F) * .6 + z.y - .13), up = dot(n, normalize(mix(vec3(0, 1, 0), vec3(0, .5, 0) - F * .85, w))); vec2 q = part < 6 && part != 3 ? vec2(dot(z, CX) + .7 * s, z.y - .6 * s) : part == 3 ? vec2(l.x + .6 * l.z, l.y - .5 * l.z) : vec2(a * .03, h * .12 + float(part)); grain = fbm(q * 90.); 
  if (m == 1) { float y = length(o) - mix(Q[2 * part].w, Q[2 * part + 1].w, h), r = abs(cos(along(part, h) * 38.)); c = mix(CC[0], CC[2], smoothstep(.0, .035, y)) * (.65 + .5 * smoothstep(.15, .6, r)); return c * (1. + .5 * smoothstep(.04, .07, y)); }
  if (part == 2 || part == 3) up = mix(up, l.y / .09 + .55 - 5. * max(l.z - .03, 0.), smoothstep(-.085, .03, l.z)); if (part > 5) up = part % 2 == 0 ? mix(up, .5, smoothstep(.1, .7, h)) : .5;
  float t = smoothstep(-.42, .22, up + .5 * (fbm(q * 14. + 3.) - .5)); c = mix(CC[1], CC[0], t); c *= .72 + .56 * grain; c = mix(c, CC[0] * 3.2, .30 * smoothstep(.55, .75, fbm(q * 26. + 9.)) * t);
  if (part < 6 && part != 3) { // freckles where a sunflower has its seeds: n at an angle of n · 137.5°, at a distance of √n
    vec2 z = vec2((abs(a) - .98) * .16, s + .02); float k = 9.; for (float i = 1.; i < 60.; i++) { vec2 v = .0125 * sqrt(i) * vec2(cos(i * 2.39996), sin(i * 2.39996)); k = min(k, length(z - v) / (.0052 - .00005 * i)); }
    c = mix(c, CC[2] * 1.15, smoothstep(1.15, .8, k)); if (k < .62) { gloss = -1.; return CC[4] * CM.z * .30; }
  }
  if (part == 3 && m == 0) { // nose and mouth
    float w = abs(l.x), y = -.036 - .010 * cos(w * 95.); c *= 1. - .85 * smoothstep(.0030, .0012, abs(l.y - y)) * step(w, .026) * step(.06, l.z); c *= 1. - .85 * smoothstep(.0058, .0036, length(vec2(w - .013, (l.y + .006) * 1.4))) * step(.09, l.z); c = mix(c, CC[2], .35 * smoothstep(.024, .008, length(vec2(w - .062, l.y + .022))) * step(.03, l.z));
  }
  if (part > 5) c *= mix(1., .45, part % 2 == 1 ? smoothstep(.55, .95, h) : 0.);
  vec3 g = normalize(vec3(fbm(q * 90. + vec2(.13, 0)), fbm(q * 90. + vec2(0, .13)), 0) - vec3(grain, grain, 0) + vec3(0, 0, .35)); vec3 x = normalize(cross(n, vec3(.3, 1, .2))); n = normalize(n * g.z - x * g.x * .8 - cross(n, x) * g.y * .8);
  return c * (1. + .9 * edge * edge * edge); // down on the skin catches light at the edge
}
void main() {
  vec3 d = dir(gl_FragCoord.xy + J.xy), n; int id = 0, k; float t = 1e9, gloss = .06;
  for (int i = 0; i < 5; i++) { float s = solid(i, E, d, k); if (s < t) { t = s; id = 32 * (i + 1) + k - AT[i]; } }
  // the room, from inside
  vec3 a = (vec3(d.x < 0. ? -W : W, d.y < 0. ? 0. : HI, d.z < 0. ? ZB : ZF) - E) / d; float s = min(a.x, min(a.y, a.z));
  if (s < t) { t = s; n = s == a.x ? vec3(-sign(d.x), 0., 0.) : s == a.y ? vec3(0., -sign(d.y), 0.) : vec3(0., 0., -sign(d.z)); id = s == a.x ? d.x < 0. ? 1 : 2 : s == a.y ? d.y < 0. ? 3 : 4 : 5; }
  s = pipe(E, d, .021); { float y = E.y + d.y * s; y = min(abs(y - .42), min(abs(y - 1.75), abs(y - 3.1))); if (y < .1) { float r = pipe(E, d, .028), z = E.y + d.y * r; if (min(abs(z - .42), min(abs(z - 1.75), abs(z - 3.1))) < .016) s = r; } }
  if (s < t) { t = s; id = 6; }
  s = pet(E, d, t); if (s < t) { t = s; id = 192; }
  vec3 p = E + d * t, c = vec3(0); float ao = 1.;
  if (id == 1 && max(abs(p.y - G.x) - G.z, abs(p.z - G.y) - G.w) < 0.) { // into the window: its cheeks, or the sky
    vec2 e = (sign(d.yz) * G.zw + G.xy - p.yz) / d.yz; float c = min(e.x, e.y), x = c * -d.x;
    o0 = vec4(0); o1 = vec4(0, t, 250, 0); o2 = vec4(x < .3 ? vec3(.30, .34, .38) * 2.2 * (.4 + x / .3) : L[0].rgb, 0); return;
  }
  if (id == 192) {
    vec2 e = vec2(1, -1) * .0008; n = normalize(e.xyy * shape(p + e.xyy) + e.yyx * shape(p + e.yyx) + e.yxy * shape(p + e.yxy) + e.xxx * shape(p + e.xxx)); shape(p); c = skin(p, d, n, gloss); id += part;
    if (gloss < 0.) { o0 = vec4(0); o1 = vec4(0, t, 251, 0); o2 = vec4(c, 0); return; }
  } else if (id == 6) {
    n = normalize(vec3(p.x - PX, 0, p.z - ZB - .055)); float r = fbm(p.xy * 22. + p.z * 30. + 3.), k = smoothstep(.35, .6, r);
    c = mix(vec3(.085, .080, .076), mix(vec3(.20, .072, .026), vec3(.075, .032, .018), fbm(p.xy * 90.)), k); n = normalize(n + (vec3(r, noise(p.yy * 300.), noise(p.xy * 210.)) - .5) * .5 * k);
  } else {
    bool wall = id < 6; vec3 u, v, m = n, l = p; vec2 q; float g = 1.; int i = id / 32 - 1, f = 0;
    if (wall) {
      vec3 e = vec3(W - abs(p.x), min(p.y, HI - p.y), min(p.z - ZB, ZF - p.z)), k = 1. - .30 * exp(-e / .16) - .22 * exp(-e / .7);
      ao = (abs(n.x) > .5 ? 1. : k.x) * (abs(n.y) > .5 ? 1. : k.y) * (abs(n.z) > .5 ? 1. : k.z);
      g = abs(n.y); q = abs(n.x) > .5 ? p.zy + vec2(3, 0) : g > .5 ? p.xz + 5.3 : p.xy + vec2(.42, 0); u = abs(n.x) > .5 ? vec3(0, 0, 1) : vec3(1, 0, 0); v = g > .5 ? vec3(0, 0, 1) : vec3(0, 1, 0);
    } else { // a face of a solid: the concrete lies in its plane
      f = AT[i] + id % 32; l = (p - O[i].xyz) * X[i]; m = P[f].xyz; u = normalize(cross(m, abs(m.y) < .8 ? vec3(0, 1, 0) : vec3(1, 0, 0))); v = cross(m, u); q = vec2(dot(l, u), dot(l, v)) + vec2(float(f) * 1.24 + .62, float(i) * 2.02 + 1.01);
    }
    vec3 b = m; float near = 1.;
    if (!wall) { vec2 z = q; float wear = noise(z * 45.) * .6 + noise(z * 160.) * .4; // worn edges
      for (int j = AT[i]; j < AT[i + 1]; j++) if (j != f) { float x = P[j].w - dot(P[j].xyz, l), y = smoothstep(.0045 + .011 * wear * wear, 0., x / sqrt(max(1. - pow(dot(m, P[j].xyz), 2.), .01))); b += P[j].xyz * y * .7; near = min(near, 1. - y); } }
    n = normalize(b); c = A0 * rough(q, u, v, g, n);
    if (wall) {
      // water that ran down from the top, damp that rose from the floor, dust on the ground
      float run = smoothstep(.50, .78, fbm(vec2(q.x * 5.5, q.y * .35 + 2.))) * smoothstep(-.2, 2.6, p.y - 2. * noise(vec2(q.x * 1.8, 1))) * (1. - g);
      float damp = smoothstep(.55, .0, p.y - .55 * fbm(vec2(q.x * 2.3, 4))) * (1. - g);
      if (id == 3) { damp = smoothstep(.54, .66, fbm(q * .9 + 1.7)) * .75; float d = fbm(q * 5.) * smoothstep(.9, .0, min(W - abs(p.x), min(p.z - ZB, ZF - p.z))); c = mix(c, A0 * vec3(1.2, 1.15, 1.096), min((d * .8 + .12 * noise(q * 60.)), 1.)); }
      c *= 1. - .42 * run; c *= 1. - .40 * damp; gloss += .22 * damp; c = mix(c, c * vec3(1.04, 1., .90), run);
    } else { n = X[i] * n; c *= S0 * mix(1.12, 1., near); }
  }
  o0 = vec4(n, gloss); o1 = vec4(0, t, id, 0); o2 = vec4(c, ao);
}`;
export const TRACE = HEAD + SOLIDS + /*glsl*/`
uniform highp sampler2D T0, T1, T2; // what LOOK saw
layout(location = 0) out vec4 o0; // light that is not the sun's; the sun, not hidden
layout(location = 1) out vec4 o1; // dust in the air; distance; which face
layout(location = 2) out vec4 o2; // colour; how the sun meets the surface
uniform vec4 LA[2]; uniform vec3 LC; // its lamps: place, strength; colour
// even numbers for this pixel and this picture
float seed; float rnd() { seed += 1.; return fract(hash(vec3(gl_FragCoord.xy, seed)) + J.z * .61803399); }
// how much of the sun's disc is seen from q through the window
float window(vec3 q) {
  float t = (-W - q.x) / K.x, a = 1.; if (t < 0.) return 0.;
  for (int i = 0; i < 2; i++) { vec2 h = abs(q.yz + K.yz * t - G.xy) - G.zw; float r = L[0].w * t; vec2 s = smoothstep(vec2(r), vec2(-r), h); a = min(a, s.x * s.y); t -= .3 / K.x; }
  return a;
}
// light from place i of where the sun falls
float from(int i, vec3 p, vec3 n) { vec3 l = U[i].xyz - p; float r = dot(l, l); return max(-dot(UN[i], l), 0.) * max(dot(n, l), 0.) / (r * max(r, .12)) * U[i].w; }
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy); vec4 a0 = texelFetch(T0, at, 0), a1 = texelFetch(T1, at, 0), a2 = texelFetch(T2, at, 0); int id = int(a1.z); float t = a1.y, gloss = a0.w, ao = a2.w;
  if (id > 249) { o0 = a0; o1 = a1; o2 = a2; return; }
  seed = 0.; vec3 d = dir(gl_FragCoord.xy + J.xy), p = E + d * t, q = a0.xyz, alb = a2.rgb, g;
  if (id < 6) g = id == 1 ? vec3(1, 0, 0) : id == 2 ? vec3(-1, 0, 0) : id == 3 ? vec3(0, 1, 0) : id == 4 ? vec3(0, -1, 0) : vec3(0, 0, d.z < 0. ? 1 : -1); else if (id == 6) g = normalize(vec3(p.x - PX, 0, p.z - ZB - .055)); else if (id > 191) g = q; else { int i = id / 32 - 1; g = X[i] * P[AT[i] + id % 32].xyz; }
  p += g * (id > 191 ? .002 : .0006);
  // light that is not the sun's, first as if nothing were in its way, for the flat face and for its true shape
  float area = 4. * G.z * G.w, sk = 0., sq = 0., un = 0., uq = 0.;
  for (int i = 0; i < 4; i++) { vec3 l = vec3(-W, G.xy + (vec2(i & 1, i >> 1) - .5) * G.zw) - p; float r = dot(l, l), c = max(-l.x, 0.) / (r * r) * area / 4.; sk += c * max(dot(g, l), 0.); sq += c * max(dot(q, l), 0.); }
  for (int i = 0; i < 8; i++) { un += from(i, p, g); uq += from(i, p, q); }
  float sun = max(dot(q, K), 0.) * window(p); if (dot(g, K) <= 0.) sun = 0.;
  // then what is hidden
  float hs = 0., hu = 0., ha = 0., vis = 1., N = J.w; vec3 x = normalize(cross(K, vec3(0, 1, 0))), y = cross(K, x), tx = normalize(cross(g, abs(g.y) < .8 ? vec3(0, 1, 0) : vec3(1, 0, 0))), ty = cross(g, tx);
  for (float i = 0.; i < N; i++) {
    if (sk > 1e-5) { vec3 l = vec3(-W, G.xy + (vec2(rnd(), rnd()) * 2. - 1.) * G.zw) - p; hs += float(!hidden(p, normalize(l), length(l))); }
    float c = rnd() * un; int j = 0; for (int i = 0; i < 7; i++) { c -= from(i, p, g); if (c < 0.) break; j++; }
    if (un > 1e-5) { vec3 l = U[j].xyz - p; float r = length(l); hu += float(!hidden(p, l / r, r - .02)); }
    float z = rnd(), f = rnd() * 6.2832; vec3 l = normalize(g * sqrt(1. - z) + (tx * cos(f) + ty * sin(f)) * sqrt(z)); ha += hidden(p, l, 1.6) ? .22 : 1.;
  }
  if (sun > 0.) { vis = 0.; for (float i = 0.; i < N + 1.; i++) { float r = sqrt(rnd()) * L[0].w, f = rnd() * 6.2832; vis += float(!hidden(p, normalize(K + x * r * cos(f) + y * r * sin(f)), 99.)); } vis /= N + 1.; }
  // damp concrete mirrors the window a little when seen flat on
  float amb = L[1].x, up = (sq * L[1].y + uq * L[1].z + amb) / (sk * L[1].y + un * L[1].z + amb); vec3 r = reflect(d, normalize(mix(g, q, .35)));
  if (gloss > .1 && r.x < 0.) { vec2 h = abs(p.yz + r.yz * (-W - p.x) / r.x - G.xy) - G.zw; float s = smoothstep(.5, -.25, max(h.x, h.y)); if (gloss > .5) alb += .22 * smoothstep(.04, -.02, max(h.x, h.y)); else alb += alb * s * (gloss - .06) * (.3 + 6. * pow(1. - max(dot(-d, g), 0.), 4.)) * 3.; }
  o0 = vec4((L[0].rgb * sk * hs / N + UC * un * hu / N) * ao + L[1].w * L[2].rgb * ha / N * ao, vis);
  { // one of its two lamps
    vec4 a = LA[rnd() < .5 ? 0 : 1]; vec3 l = a.xyz - p; float r = length(l), c = max(dot(q, l) / r, 0.) * a.w * 2. / max(r * r, .004) * smoothstep(2.6, 1.2, r); if (c > 1e-4 && !hidden(p, l / r, r - .02)) o0.rgb += LC * min(c, 4.) / up; }
  // dust, where the sun gets to: only the stretch of the ray that can be inside the beam
  float t0 = 0., t1 = t, air = 0.; for (int i = 0; i < 2; i++) { int m = i + 1; float a = E[m] - K[m] * (E.x + W) / K.x - G[i], b = d[m] - K[m] * d.x / K.x, h = G[i + 2] + .2, u = (-h - a) / b, v = (h - a) / b; t0 = max(t0, min(u, v)); t1 = min(t1, max(u, v)); }
  if (t1 > t0) { for (float i = 0.; i < 3.; i++) { vec3 z = E + d * mix(t0, t1, (i + rnd()) / 3.); float b = window(z); if (b > 0. && !hidden(z, K, 99.)) air += b * (.55 + .9 * fbm(z.xy * 1.6 + z.z * 1.1)); } air *= (t1 - t0) / 3.; }
  o1 = vec4(air, t, id, 0); o2 = vec4(alb * up, sun / up);
}`;
export const BACK = /*glsl*/`
uniform highp sampler2D T0, T1, T2, H0, H1; // this picture, the last one
uniform vec3 EP; uniform mat3 BP; uniform vec4 VP;  // the last eye
uniform vec4 O[5], OP[5]; uniform mat3 X[5], XP[5]; // the solids now and then
uniform vec4 Q[48], QP[48];                         // the rods of 礫燈
uniform float N;                                    // how many pictures to remember
// where what is seen at c, t away, was in the last picture
vec2 was(vec2 c, float t, int id, out float far) {
  vec3 p = E + dir(c) * t; if (id > 191 && id < 250) { int i = 2 * (id - 192); vec3 a = Q[i].xyz, e = Q[i + 1].xyz - a; float h = clamp(dot(p - a, e) / dot(e, e), 0., 1.); p += mix(QP[i].xyz - a, QP[i + 1].xyz - Q[i + 1].xyz, h); } else if (id > 31 && id < 250) { int i = id / 32 - 1; p = XP[i] * ((p - O[i].xyz) * X[i]) + OP[i].xyz; }
  vec3 q = (p - EP) * BP; far = length(p - EP); return q.z < .02 ? vec2(-9) : (q.xy / q.z * VP.zw * .5 + .5) * V.xy;
}
`;
export const KEEP = HEAD + BACK + /*glsl*/`
layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy); vec4 a = texelFetch(T0, c, 0), b = texelFetch(T1, c, 0); float far; vec2 q = was(gl_FragCoord.xy + J.xy, b.y, int(b.z), far) - .5, f = fract(q); ivec2 i = ivec2(floor(q));
  vec4 h = vec4(0), g = vec4(0); float w = 0.;
  for (int k = 0; k < 4; k++) { ivec2 e = ivec2(k & 1, k >> 1), z = i + e; if (z.x < 0 || z.y < 0 || z.x >= int(V.x) || z.y >= int(V.y)) continue; vec4 m = texelFetch(H1, z, 0); if (one(m.z) != one(b.z) || abs(m.y - far) > .02 + .04 * far) continue; vec2 r = mix(1. - f, f, vec2(e)); float s = r.x * r.y + 1e-4; w += s; h += s * texelFetch(H0, z, 0); g += s * m; }
  float n = 1.; if (w > .02) { h /= w; g /= w; n = min(g.w + 1., N); a = mix(h, a, 1. / n); b.x = mix(g.x, b.x, 1. / n); }
  o0 = a; o1 = vec4(b.xyz, n);
}`;
export const MIX = HEAD + /*glsl*/`
uniform highp sampler2D T0, T1, T2; uniform vec3 SC, AC; uniform float DARK; out vec4 o; // the sun; the dust
float hash(vec2 p) { return fract(52.98292 * fract(dot(p, vec2(.06711, .00584)))); }
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy), z = ivec2(V.xy) - 1; vec4 a = texelFetch(T0, c, 0), b = texelFetch(T1, c, 0), m = texelFetch(T2, c, 0);
  if (b.z > 249.) { o = vec4(m.rgb, 1); return; }
  float w = 1., air = b.x, wa = 1., r = V.y * mix(.022, .0, smoothstep(0., 90., b.w)) / sqrt(max(b.y, .3)), f = (hash(gl_FragCoord.xy) + fract(J.z * .618)) * 6.2832; float s0 = a.w, ws = 1.;
  if (r > .7) for (float i = 1.; i < 15.; i++) { float u = sqrt(i / 14.) * r, h = i * 2.39996 + f; ivec2 e = clamp(c + ivec2(vec2(cos(h), sin(h)) * u), ivec2(0), z); vec4 g = texelFetch(T1, e, 0); if (g.z > 249.) continue; float k = exp(-3. * i / 14.); air += g.x * k; wa += k; if (one(g.z) != one(b.z)) continue; vec4 q = texelFetch(T0, e, 0); a.rgb += q.rgb * k; w += k; k *= exp(-2. * abs(q.w - s0)) * smoothstep(.55, .1, i / 14.); a.w += q.w * k; ws += k; }
  a.rgb /= w; a.w /= ws; air /= wa;
  o = vec4(min(m.rgb / 3.1416 * (a.rgb + SC * a.w * m.a) + m.rgb * vec3(.0045, .0052, .0060) * DARK + AC * air, 40.), 1);
}`;
export const CALM = HEAD + BACK + /*glsl*/`
out vec4 o; // T0: this picture; T1: distance and face; H0: the last one
vec3 soft(vec3 c) { return c / (1. + max(c.r, max(c.g, c.b))); } vec3 hard(vec3 c) { return c / max(1. - max(c.r, max(c.g, c.b)), .02); }
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy); vec3 a = soft(texelFetch(T0, c, 0).rgb); vec4 b = texelFetch(T1, c, 0); float young = b.w; vec3 m = vec3(0), s = vec3(0);
  if (N > 60.) { vec4 h = texelFetch(H0, c, 0); float n = min(h.a + 1., N); o = vec4(mix(h.rgb, a, 1. / n), n); return; } // nothing moves: the plain mean
  for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { ivec2 e = clamp(c + ivec2(x, y), ivec2(0), ivec2(V.xy) - 1); vec3 q = soft(texelFetch(T0, e, 0).rgb); m += q; s += q * q; vec4 g = texelFetch(T1, e, 0); if (g.y < b.y) b = g; }
  m /= 9.; s = sqrt(max(s / 9. - m * m, 0.)) * 1.4 + .002; float far; vec2 q = was(gl_FragCoord.xy, b.y, int(b.z), far);
  if (min(q.x, q.y) < 0. || q.x > V.x || q.y > V.y) { o = vec4(a, 1); return; }
  // the last picture, kept sharp
  vec2 k = floor(q - .5) + .5, f = q - k, w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f), w12 = w1 + w2, p0 = (k - 1.) / V.xy, p3 = (k + 2.) / V.xy, p1 = (k + w2 / w12) / V.xy;
  vec4 h = texture(H0, vec2(p1.x, p0.y)) * w12.x * w0.y + texture(H0, vec2(p0.x, p1.y)) * w0.x * w12.y + texture(H0, p1) * w12.x * w12.y + texture(H0, vec2(p3.x, p1.y)) * w3.x * w12.y + texture(H0, vec2(p1.x, p3.y)) * w12.x * w3.y; float w = w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y;
  vec3 l = clamp(h.rgb / w, m - s, m + s); float n = clamp(h.a / w + 1., 1., min(10., young + 1.)); o = vec4(mix(l, a, 1. / n), n);
}`;
export const OPEN = /*glsl*/`#version 300 es
precision highp float; uniform highp sampler2D T0; out vec4 o;
void main() { vec3 c = texelFetch(T0, ivec2(gl_FragCoord.xy), 0).rgb; o = vec4(c / max(1. - max(c.r, max(c.g, c.b)), .02), 1); }`;
export const FULL_V = /*glsl*/`#version 300 es
void main() { gl_Position = vec4(gl_VertexID % 2 * 4 - 1, gl_VertexID / 2 * 4 - 1, 0, 1); }`;
export const SHOW_F = /*glsl*/`#version 300 es
precision highp float; uniform highp sampler2D T; uniform vec4 V, Y; uniform float F; out vec4 o; // F: which grain; Y: grain, dark corners, glow, colour
float hash(vec3 p) { p = fract(p * vec3(.1031, .1130, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float n(vec2 p, float s) { vec2 i = floor(p), f = p - i; return mix(mix(hash(vec3(i, s + F)), hash(vec3(i + vec2(1, 0), s + F)), f.x), mix(hash(vec3(i + vec2(0, 1), s + F)), hash(vec3(i + 1., s + F)), f.x), f.y) - .5; }
void main() {
  vec2 q = gl_FragCoord.xy / V.xy; vec3 c = texture(T, q).rgb, g = vec3(0);
  for (float i = 3.; i < 8.; i++) g += textureLod(T, q, i).rgb / 5.;
  c = mix(c, g, Y.z) * V.z;
  vec2 d = (q - .5) * vec2(min(V.x / V.y, 1.), min(V.y / V.x, 1.)); c *= 1. - Y.y * dot(d, d);
  c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14);
  float y = dot(c, vec3(.2, .7, .1));
  c = mix(vec3(y), c, Y.w); c = mix(c, c * vec3(.90, 1., 1.10), smoothstep(.5, .0, y));
  c = pow(max(c, 0.), vec3(1. / 2.2));
  float s = V.y / 1500.; vec2 w = gl_FragCoord.xy / max(s, .8);
  c += (n(w * .8, 1.) + .6 * n(w * .8 + 9., 2.) + (vec3(n(w, 3.), n(w, 4.), n(w, 5.))) * .35) * Y.x * (1. - .6 * y) * (.4 + sqrt(y));
  o = vec4(c, 1);
}`;
