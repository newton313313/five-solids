// ============================================================================
// 礫燈, the one who lives here: a pebble on six legs with two lamps. Nothing is keyframed:
// feet that stay where they are put, on the floor or on a step, legs solved from hip and foot, springs for the rest,
// and a few wishes. What is drawn is 24 tapered rods (Q), melted together in the shader.
// ============================================================================
import { add, sub, mul, dot, cross, unit, clamp, hypot, abs, max, min, sqrt, sin, cos, exp, PI } from './solids.js';
import { S } from './settings.js';
import { shove, ground, floor, where, way, cells, STAIRS, HALL, LAND, UPWAY } from './plan.js';
const R = Math.random, rr = (a, b) => a + (b - a) * R(), mix = (a, b, k) => add(mul(a, 1 - k), b, k), UP = [0, 1, 0], wrap = (a) => a - 2 * PI * Math.round(a / 2 / PI), flat = (a) => [a[0], 0, a[2]];
// the point of a solid nearest to c: [distance, below 0 inside; which way from c to the solid; the point]
export function nearest(b, c) {
  let s = -1e9, k = 0; b.N.forEach((n, i) => { const d = dot(n, c) - b.O[i]; if (d > s) { s = d; k = i; } }); if (s <= 0) return [s, mul(b.N[k], -1), add(c, b.N[k], -s)];
  let best = 1e9, at; const see = (q) => { const d = hypot(...sub(q, c)); if (d < best) { best = d; at = q; } };
  b.N.forEach((n, i) => { const d = dot(n, c) - b.O[i]; if (d > 0) { const q = add(c, n, -d); if (b.N.every((m, j) => dot(m, q) - b.O[j] < 1e-6)) see(q); } });
  for (const [i, j] of b.h.E) { const a = b.V[i], e = sub(b.V[j], a); see(add(a, e, clamp(dot(sub(c, a), e) / dot(e, e), 0, 1))); }
  return [best, unit(sub(at, c)), at];
}
export function pet(say = () => {}) {
  const T = S.pet, LEG = .125;
  const o = { i: 'pet', p: [T.at[0], 0, T.at[1]], base: 0, up: 0, lean: 0, v: [0, 0, 0], w: [0, 0, 0], im: 1 / T.mass, ii: 0, yaw: T.yaw, fear: 0, joy: 0, sleep: 0, still: false, Q: new Float32Array(192), balls: [], pushed: [], goal: { kind: 'idle', t: 2.5 } };
  let t = 0, turn = 0, stand = 1, sq = 0, sv = 0, reach = 0, gy = 0, gp = 0, fin = .5, lid = 0, blink = 2, quiet = 0, stun = 0, rest = 0, wait = 0, last = null, own = 0, aired = false, swing = 0, look = [0, 1, 3], glance = 0, bob = 0, side = 1;
  const legs = [-1, 1].flatMap((x) => [.15, 0, -.15].map((z, i) => ({ x, z, set: (i + (x > 0)) % 2, f: null, from: null, k: 1 }))), feel = [-1, 1].map((x) => ({ x, p: null, v: [0, 0, 0] })), tail = [{}, {}];
  const ahead = () => [sin(o.yaw), 0, -cos(o.yaw)], right = () => [cos(o.yaw), 0, sin(o.yaw)];
  const next = (kind, s, more) => { o.goal = { kind, t: s, ...more }; };
  o.hit = (v) => { stun = .35 + .05 * v; sv -= min(4, v * .7); o.fear = 1; o.v = mul(o.v, min(1, 4 / (hypot(...o.v) || 1))); o.v[1] = min(1.6, .25 * v); quiet = 0; o.still = false; say('oh', o); next('idle', 1.5); };
  o.stroke = () => { o.joy = 2.6; quiet = 0; o.still = false; stun = 0; next('idle', 3); say('purr', o); };
  o.scare = (v, p) => { if (own > 0) return; const d = hypot(...sub(p, o.p)); if (d < 2.2 && v > 1.5) { quiet = 0; o.fear = max(o.fear, clamp(v / 6 / (.4 + d), 0, 1)); if (o.fear > .55 && !o.v[1] && o.up <= 0 && wait <= 0) { o.v[1] = 1; wait = .5; say('eh', o); } } };
  function wish(dt, G, me) { // where it would like to go, metres a second
    const g = o.goal, f = ahead(), eye = [me.p[0], me.p[1] + S.walk.eye, me.p[2]]; g.t -= dt; let to = null, speed = T.walk, go = [0, 0, 0]; reach += ((g.kind == 'sniff' ? 1 : g.kind == 'sleep' ? .75 : 0) - reach) * (1 - exp(-dt * 5));
    let seen = null, fast = 1; for (const b of G.B) if (!b.out && b != G.held) { const s = hypot(...b.v); if (s > fast && !G.asleep) { fast = s; seen = b; } if (s > 1.5) last = b; }
    if (seen) look = seen.p; else if (G.held && hypot(...sub(G.held.p, o.p)) < 3.5) look = G.held.p; else if (g.b) look = g.b.p; else if (g.kind == 'come' || o.joy > 0) look = eye; else if ((glance -= dt) < 0) { glance = rr(.8, 2.6); look = R() < .45 ? eye : add(add(o.p, f, rr(.5, 2)), [rr(-1.2, 1.2), rr(0, 1.1), rr(-1.2, 1.2)]); }
    if (g.kind == 'go') to = g.to;
    if (g.kind == 'come') { const d = flat(sub(o.p, me.p)); to = add([...me.p], unit(d), .85); }
    if (g.kind == 'visit') { const d = flat(sub(o.p, g.b.p)), q = hypot(...d); to = add(flat(g.b.p), unit(d), g.b.r + .27); to[1] = floor(g.b.p[1]); if (q < g.b.r + .36 && abs(to[1] - o.p[1]) < .3) { next('sniff', rr(1.4, 2.6), { b: g.b }); say('mm', o); } }
    if (to) { if (hypot(...sub(to, o.p)) > 1.5) speed = T.trot; to = route(to); if (abs(o.lean) > .2) speed = T.walk; }
    if (g.kind == 'sniff' || g.kind == 'nudge') { const d = flat(sub(g.b.p, o.p)); face(d, dt, 4); if (g.kind == 'nudge') go = mul(unit(d), .75); if (hypot(...d) > g.b.r + .6) g.t = 0; }
    if (g.kind == 'idle' && o.joy > 0) face(flat(sub(me.p, o.p)), dt, 3);
    if (to) { const d = flat(sub(to, o.p)), q = hypot(...d); if (q < .06) g.t = min(g.t, 0); else go = mul(d, min(1, q * 4) / q); }
    if (g.kind == 'sleep' && quiet < 1) g.t = 0; else if (g.kind != 'sleep' && quiet > T.sleepy) next('sleep', 1e9);
    if (g.t <= 0) { const k = R(), d = hypot(...sub(me.p, o.p)), lies = (b) => !b.out && b != G.held && b.p[1] - floor(b.p[1]) < .4 && b.p[1] < S.house.top && where(b.p) != STAIRS, low = G.B.filter(lies);
      if (g.kind == 'sniff' && R() < .55 && g.b != G.held && quiet < T.sleepy / 2) { own = 9; next('nudge', .55, { b: g.b }); }
      else if (last && last != G.held && hypot(...last.v) < .2 && lies(last)) { next('visit', far(last.p), { b: last }); last = null; }
      else if (g.kind != 'idle' || k < .15) next('idle', rr(1.2, 3.6)); else if (k < .42) { const to = somewhere(); next('go', far(to), { to }); } else if (k < .7 && low.length) { const b = low[R() * low.length | 0]; next('visit', far(b.p), { b }); } else if (d > 1.3 && me.p[1] < S.house.up + .5) next('come', far(me.p)); else next('idle', 2); }
    if (g.kind != 'nudge') { // keep off the blocks, off your feet, off the walls
      const off = (p, r) => { if (abs(p[1] - o.p[1]) > .8) return; const d = flat(sub(o.p, p)), q = hypot(...d) || 1, k = (r - q) / .35; if (k > 0) { const n = mul(d, 1 / q), s = [-n[2], 0, n[0]]; go = add(add(go, n, 1.2 * k), s, k * (dot(s, go) < 0 ? -.8 : .8) * min(1, hypot(...go))); } };
      for (const b of G.B) if (!b.out && !(b == g.b && b != G.held)) off(b.p, b.r + .48); off(me.p, .72);
    }
    return mul(go, speed / max(1, hypot(...go)));
  }
  const far = (p) => floor(p[1]) == floor(o.p[1]) ? 16 : 60; // how long it tries
  // the next place on the stairs: they are a line with corners, and it is somewhere along it
  function climb(up, on) {
    let s = 0, m = 1e9; UPWAY.slice(1).forEach((b, i) => { const a = UPWAY[i], e = sub(b, a), k = clamp(dot(flat(sub(o.p, a)), e) / dot(e, e), 0, 1), d = hypot(...sub(flat(o.p), add(a, e, k))); if (d < m) { m = d; s = i + k; } }); const n = UPWAY.length - 1, i = up ? 0 : n;
    if (!on && abs(o.p[0] - UPWAY[i][0]) > .16) return UPWAY[i]; return UPWAY[up ? min(n, Math.floor(s + .2) + 1) : max(0, Math.ceil(s - .2) - 1)];
  }
  // through the doors: to the middle of the next hole, then a step beyond it
  function route(to) { const at = add(o.p, UP, .1), a = max(where(at), 0) || where(at, .14); let b = where([to[0], to[1] + .3, to[2]], .1); if (b == STAIRS) b = to[1] > S.house.up / 2 ? LAND : HALL; if (a < 0 || b < 0 || a == b) return to; if (!way(a, b).length) return [...o.p]; const w = way(a, b).filter((i) => i != a && !cells[i].bit), c = cells[w[0]]; if (a == STAIRS || w[0] == STAIRS) return climb(floor(cells[b].lo[1] + .1) > 0, a == STAIRS); if (cells[a].bit) return UPWAY[UPWAY.length - 1]; if (!c) return to; if (cells[a].hole && w[0] == b) return to;
    // a door, or the place where two rooms meet: k across it, h along it
    const [side, , r] = cells[a].out.find((x) => x[1] == w[0]) || cells[w[0]].out.find((x) => x[1] == a), k = side >> 1, h = 2 - k, half = (r[2] - r[0]) / 2, m = [0, 0, 0], g = side & 1 ? 1 : -1, d = c.hole ? c : cells[a]; m[h] = c.hole ? (r[0] + r[2]) / 2 : clamp(o.p[h], r[0] + min(.3, half), r[2] - min(.3, half)); m[k] = c.hole ? (c.lo[k] + c.hi[k]) / 2 : g > 0 ? d.hi[k] : d.lo[k];
    const by = abs(o.p[h] - m[h]), to_ = (m[k] - o.p[k]) * g; m[k] += by > (to_ > .22 ? .10 : c.hole ? half - .2 : .12) ? -g * .34 : g * .5; return m; }
  function somewhere() { const rooms = cells.map((c, i) => i).filter((i) => cells[i].room && !cells[i].bit && i != 1 && i != STAIRS), here = where(add(o.p, UP, .1)), i = R() < .5 && rooms.includes(here) ? here : rooms[R() * rooms.length | 0], c = cells[i]; return [rr(c.lo[0] + .35, c.hi[0] - .35), c.lo[1], rr(c.lo[2] + .35, c.hi[2] - .35)]; }
  function face(d, dt, k) { const e = hypot(d[0], d[2]) < 1e-3 ? 0 : wrap(Math.atan2(d[0], -d[2]) - o.yaw); turn += (clamp(e * k, -T.turn, T.turn) - turn) * (1 - exp(-dt * 10)); return e; }
  // G: the world; me: you; aim: where you are about to throw, or nothing
  o.tick = (dt, G, me, aim) => {
    const busy = !G.asleep || G.held || hypot(...me.v) > .05 || o.joy > 0 || o.fear > .02; own -= dt; quiet = G.held || hypot(...me.v) > .05 || o.joy > 0 || !G.asleep && own < 0 ? 0 : quiet + dt; if (busy) o.still = false; if (o.still) return;
    t += dt; wait -= dt; stun -= dt; o.joy -= dt; o.fear = max(0, o.fear - dt * .45); const stands = o.up <= 0 && o.v[1] <= 0; turn *= exp(-dt * 6);
    // something comes flying: jump out of its way, most of the time
    for (const b of G.B) { const s = hypot(...b.v); if (b == G.held || b.out || s < 1.6 || G.asleep) { b.met = 0; continue; } const d = sub(add(o.p, UP, .22), b.p); let k = 0, q = d, l = 1e9; for (let i = 1; i < 20; i++) { const u = i * .045, e = sub(d, mul(b.v, u)); e[1] = (e[1] + S.body.gravity * u * u / 2) * .7; const m = hypot(...e); if (m < l) { l = m; q = e; k = u; } } if (b.met || l > b.r + .36 || k > .62) continue; b.met = 1; o.fear = 1;
      if (stands && abs(o.lean) < .1 && wait <= 0 && R() < T.wits) { let n = unit([-b.v[2], 0, b.v[0]]); if (dot(n, q) < 0) n = mul(n, -1); const free = (n) => { const e = add(o.p, n, .7); return -3 * hypot(...sub(shove(e, .3, o.p[1], o.p[1] + .5, .1)[0], e)) - (where(e, .05) == where(o.p, .05) ? 0 : 1) + min(0, ...G.B.map((x) => x == b || x.out ? 0 : hypot(...sub(x.p, e)) - x.r - .3)); }; if (free(mul(n, -1)) > free(n) + .25) n = mul(n, -1); o.v = [n[0] * 2.1, 1.9, n[2] * 2.1]; wait = .7; stun = .3; say('eh', o); } }
    let go = [0, 0, 0]; if (stun <= 0) go = wish(dt, G, me); else o.goal.t -= dt;
    if (aim && stun <= 0) { const d = sub(add(o.p, UP, .2), aim.o), k = dot(d, aim.d), q = sub(d, mul(aim.d, k)); if (k > 0 && hypot(...q) < .5) { o.fear = max(o.fear, .5); const n = flat(q), l = hypot(...n); go = mul(l > .02 ? mul(n, 1 / l) : right(), .8); } }
    if (stands) {
      const sp = hypot(...go), e = sp > .04 && o.goal.kind != 'nudge' ? face(go, dt, 5) : 0, want = mul(go, stun > 0 ? 0 : o.goal.kind == 'nudge' ? 1 : clamp(cos(e) * 1.3, aim ? .7 : .05, 1)), k = 1 - exp(-dt * (stun > 0 ? 4 : 9)); o.v[0] += (want[0] - o.v[0]) * k; o.v[2] += (want[2] - o.v[2]) * k; if (hypot(...o.v) < .004) o.v = [0, 0, 0];
    }
    o.yaw += turn * dt;
    if (o.up > 0 || o.v[1] > 0) { if (!aired) sv += 2; aired = true; o.v[1] -= S.body.gravity * dt; } else if (aired) { aired = false; sv -= 3.2; o.v[1] = 0; say('pat', o); } else o.v[1] = 0;
    o.p = add(o.p, flat(o.v), dt); o.up += o.v[1] * dt; if (o.up < 0) { o.up = 0; o.v[1] = 0; }
    for (const s of o.balls) for (const b of G.B) if (!b.out && hypot(...sub(s.p, b.p)) < s.r + b.r) { // not through the blocks; what it leans on may move
      const [d, n] = nearest(b, s.p), e = s.r - .012 - d; if (e < 0) continue; let m = flat(n), l = hypot(...m); if (l <= .3) { m = flat(sub(b.p, s.p)); l = hypot(...m); } if (l < .01) { m = ahead(); l = 1; } { o.p = add(o.p, m, -min(e, 1.5 * dt) / l); // off its back, if it came down on one
        if (o.goal.kind == 'nudge' && G.asleep) G.wake(); } }
    [o.p, o.pushed] = shove(o.p, .25, o.p[1], o.p[1] + .5, .42);
    { // what is under it: a floor, or steps before and behind; or nothing, and it falls
      const z = ahead(), under = (k) => ground(add(o.p, z, k), o.base + .02, .42), c = under(0); let a = under(.16), b = under(-.16), k = 1 - exp(-dt * 13); if (a < c - .45) a = c; if (b < c - .45) b = c;
      if (c < o.base - .5) { o.up += o.base - c; o.base = c; } else { o.base += ((a + b) / 2 - o.base) * k; if (abs(a - o.base) + abs(b - o.base) < 1e-4) o.base = a; } o.lean += ((a - b) / .32 - o.lean) * k * .7; if (abs(o.lean) < 1e-4) o.lean = 0; o.p[1] = o.base + o.up; }
    pose(dt);
    if (o.goal.kind == 'sleep' && o.sleep > .995) { if ((rest += dt) > 2.5) o.still = true; } else rest = 0;
  };
  function pose(dt) {
    const E = (r) => 1 - exp(-dt * r), z = ahead(), x = right(), v = hypot(o.v[0], o.v[2]), nap = o.goal.kind == 'sleep' ? 1 : 0; o.sleep += (nap - o.sleep) * E(nap ? 1.6 : 5);
    for (let i = 0; i < 4; i++) { sv += (-sq * 260 - sv * 15) * dt / 4; sq = clamp(sq + sv * dt / 4, -.38, .3); }
    stand += (1 - .30 * o.fear * (aired ? 0 : 1) - .12 * (o.joy > 0) - .40 * o.sleep - stand) * E(9); bob += v * dt * 24;
    const h = .232 * stand * (1 + sq) + .006 * sin(bob) * min(1, v * 3), calm = 1 - o.sleep, puff = .004 * sin(t * 2.1) * calm, wide = 1 - sq * .4, at = (a, b, c) => add(add(add(o.p, x, a), UP, b + o.lean * c), z, c), under = (p) => ground(p, o.base + .02, .3), bend = clamp(turn * .035, -.07, .07);
    const hip = at(-bend, h * .97, -.165), mid = at(0, h + .018 + puff, 0), chest = at(-bend * .3, h + .004, .15);
    // the head turns to what it looks at
    const from = o.head || at(0, .4, .3), d = unit(sub(look, from)), a = clamp(wrap(Math.atan2(d[0], -d[2]) - o.yaw), -1.15, 1.15), p = clamp(Math.asin(d[1]), -.75, .75); gy += (a * calm - gy) * E(7); gp += ((o.sleep > .3 ? -.35 : reach > .5 ? -.45 : p) - gp) * E(7);
    const c = o.yaw + gy, q = o.yaw + gy * .5, g = [sin(c) * cos(gp), sin(gp), -cos(c) * cos(gp)], tilt = .10 * sin(t * .7) * calm + (o.joy > 0 ? .22 * sin(t * 3) : 0); let s = [cos(c), 0, sin(c)], u = cross(s, g); [s, u] = [add(mul(s, cos(tilt)), u, sin(tilt)), add(mul(u, cos(tilt)), s, -sin(tilt))];
    const head = add(add(chest, [sin(q), 0, -cos(q)], .145 + .055 * reach), UP, (.175 + puff) * (1 - .25 * o.fear) - .19 * reach); head[1] = max(head[1], o.base + o.lean * .3 + .10); o.head = head;
    const rods = [[hip, .118 * wide, mid, .146 * wide + puff], [mid, .146 * wide + puff, chest, .112 * wide], [chest, .100, head, .066], [add(head, g, -.012), .092, add(add(head, g, .075), u, -.020), .056]];
    // tail
    tail.forEach((n, i) => { const root = i ? tail[0].p : hip, w = i ? add(root, add(mul(z, -.10), [0, .035, 0])) : at(-bend * 2 + .03 * sin(t * 2.3) * calm, h * .95, -.30), k = add(w, x, i ? .05 * sin(t * 2.3 - 1) * calm * (1 + 3 * (o.joy > 0)) : 0); n.p = n.p ? mix(n.p, k, E(i ? 9 : 16)) : k; const e = sub(n.p, root), L = i ? .11 : .135; n.p = add(root, unit(e), L); n.p[1] = max(n.p[1], under(n.p) + .035); }); rods.push([hip, .105, tail[0].p, .058], [tail[0].p, .058, tail[1].p, .020]);
    // feet: one set of three is always down
    const up = aired; let busy = legs.some((l) => l.k < 1); if (!busy && !up) { const far = [0, 1].map((n) => max(...legs.filter((l) => l.set == n).map((l) => l.f ? hypot(...sub(home(l, .5), l.f)) : 9))), n = far[1 - swing] > .02 ? 1 - swing : far[swing] > .02 ? swing : -1; if (n >= 0 && max(...far) > .045) { swing = n; for (const l of legs) if (l.set == n && l.f) { l.k = 0; l.from = l.f; } } }
    function home(l, lead) { const p = add(add(add(flat(o.p), x, l.x * (.135 + .03 * o.sleep + .02 * o.fear)), z, l.z * 1.12), flat(o.v), lead * .13); p[1] = under(p); return p; }
    legs.forEach((l, i) => {
      const w = home(l, .6); if (!l.f) l.f = w; if (up) { l.f = mix(l.f, add(w, UP, max(0, o.up - .02) + .03), E(18)); l.k = 1; } else if (l.k < 1) { l.k = min(1, l.k + dt / T.step); const k = l.k * l.k * (3 - 2 * l.k); l.f = add(mix(l.from, w, k), UP, (.045 + .5 * abs(w[1] - l.from[1])) * sin(PI * l.k)); if (l.k == 1) { if (i % 3 == 1) say('foot', o); } } else l.f[1] = max(under(l.f), l.f[1] - dt * 2);
      const root = at(l.x * .085, h - .035, l.z * .86), foot = add(l.f, UP, .026); let e = sub(foot, root), n = hypot(...e); if (n > 2 * LEG - .004) { e = mul(e, (2 * LEG - .004) / n); n = 2 * LEG - .004; } const end = add(root, e), y = mul(e, 1 / n); let out = add(add(mul(x, l.x), UP, .75), z, l.z * 2.5); out = unit(add(out, y, -dot(out, y))); const knee = add(mix(root, end, .5), out, sqrt(max(0, LEG * LEG - n * n / 4)));
      rods.push([root, .042, knee, .031], [knee, .031, end, .026]);
    });
    // two lamps on springs
    const lamps = feel.map((n) => {
      const root = add(add(head, u, .078), s, n.x * .036), w = add(add(add(head, u, .235 - .10 * o.fear - .07 * o.sleep), s, n.x * (.085 + .05 * o.fear)), g, .06 - .13 * o.fear); if (!n.p) n.p = w; for (let i = 0; i < 4; i++) { n.v = add(mul(n.v, exp(-dt * 1.8)), sub(w, n.p), 110 * dt / 4); n.p = add(n.p, n.v, dt / 4); } let e = sub(n.p, root); const l = hypot(...e); if (l > .22) n.p = add(root, e, .22 / l); if (o.sleep > .9) { n.p = mix(n.p, w, E(6)); n.v = mul(n.v, exp(-dt * 9)); }
      const m = add(mix(root, n.p, .55), g, -.035); rods.push([root, .011, m, .0065], [m, .0065, n.p, .005]); return n.p;
    }); for (const l of lamps) rods.push([l, .018, add(l, UP, .003), .018]);
    rods.forEach(([a, i, b, j], k) => o.Q.set([...a, i, ...b, j], k * 8));
    // fin, lids, lamps
    fin += (clamp(.55 + .45 * o.fear + .15 * sin(t * 1.3) * calm - .45 * o.sleep + .2 * (o.joy > 0), 0, 1) - fin) * E(8); if ((blink -= dt) < 0) blink = rr(1.6, 5); const want = max(o.sleep, o.joy > 0 ? 1 : 0, blink < .13 ? 1 : 0, .08 * (1 - o.fear)); lid += (want - lid) * E(blink < .13 ? 60 : 16);
    o.M = [fin, lid, (1 + .25 * sin(t * 1.9) * calm + .5 * (o.joy > 0) - .3 * o.fear) * (1 - .88 * o.sleep), .74 - .28 * o.fear + .14 * (o.joy > 0)]; o.H = [...s, ...u, ...g]; o.X = x; o.lamps = lamps;
    let lo = [9, 9, 9], hi = [-9, -9, -9]; for (const [a, i, b, j] of rods) for (const [p, r] of [[a, i], [b, j]]) for (let k = 0; k < 3; k++) { lo[k] = min(lo[k], p[k] - r); hi[k] = max(hi[k], p[k] + r); } const m = mix(lo, hi, .5); o.C = [...m, max(...rods.flatMap(([a, i, b, j]) => [hypot(...sub(a, m)) + i, hypot(...sub(b, m)) + j])) + .07];
    o.balls = [{ p: hip, r: .13 }, { p: chest, r: .14 }, { p: head, r: .10 }];
  }
  o.near = (p, d) => { let best = 1e9; for (const b of [...o.balls, { p: mix(o.balls[0].p, o.balls[1].p, .5), r: .16 }]) { const c = sub(b.p, p), k = dot(c, d), q = dot(c, c) - k * k; if (k > 0 && q < b.r * b.r) best = min(best, k - sqrt(b.r * b.r - q)); } return best; };
  o.home = () => { o.p = [T.at[0], 0, T.at[1]]; o.base = o.up = o.lean = 0; o.v = [0, 0, 0]; o.yaw = T.yaw; o.fear = o.sleep = o.joy = 0; o.still = false; stun = quiet = 0; legs.forEach((l) => { l.f = null; l.k = 1; }); feel.forEach((n) => { n.p = null; n.v = [0, 0, 0]; }); tail.forEach((n) => { n.p = null; }); o.head = null; last = null; next('idle', 2.5); pose(.016); };
  o.home(); return o;
}
