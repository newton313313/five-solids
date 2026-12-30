// ============================================================================
// Every number worth turning. Lengths in metres, seconds, kilograms; colours are linear light.
// ============================================================================
export const S = {
  room: { half: 2.1, high: 3.7, back: -2.2, front: 5, pipe: 1.5 },   // pipe: its x
  gap: [2.50, .72, .66, .33],                                        // the window in the left wall: middle y, z, half height, half width
  solids: [                                                          // radius to the corners, where it lies, turned by
    { name: '正四面體', r: .27, at: [-.95, -.75], yaw: .5 },
    { name: '立方體', r: .225, at: [.32, -.42], yaw: .35 },
    { name: '正八面體', r: .24, at: [1.30, -.95], yaw: 1.1 },
    { name: '正十二面體', r: .215, at: [-.42, .72], yaw: .2 },
    { name: '正二十面體', r: .215, at: [1.02, .62], yaw: .9 },
  ],
  body: { density: 2300, gravity: 9.81, friction: .62, bounce: .20 },
  hand: { reach: 2.7, near: 1.0, slow: 2.5, fast: 11, charge: .9 },   // how far it takes hold, how far it holds, slowest and fastest throw, seconds for the fastest
  walk: { speed: 2.3, eye: 1.58, wide: .28, at: [.15, 3.1], yaw: .02, pitch: -.24, zoom: 1.5 },
  light: {
    from: [-1, 1.06, .46], soft: .042, sun: 2.6, sky: 5.5, fall: 15, walls: .062, dark: 1, air: .024,
    sunColour: [.88, .94, 1.02], skyColour: [.80, .92, 1.04], fallColour: [.80, .92, 1.02], wallColour: [.86, .95, 1.02], airColour: [.80, .93, 1.06],
  },
  pet: {                                                             // 礫燈
    name: '礫燈', at: [.38, 1.30], yaw: 2.75, mass: 22, walk: .55, trot: 1.05, turn: 4.2, step: .13, reach: 2.2, sleepy: 45,
    wits: .8,                                                        // how often it gets out of the way of what flies at it
    back: [.022, .105, .115], belly: [.56, .36, .22], fin: [.78, .30, .05], iris: [.62, .27, .04], lamp: [1.0, .52, .16], shine: 3.6, light: .020,
  },
  concrete: [.300, .300, .292],
  lighter: 1.45,                                                     // the solids against the room, so that they can be told from it
  print: { exposure: 2.3, grain: .040, corners: .75, glow: .085, colour: .92 },
};
