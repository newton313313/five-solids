// ============================================================================
// Every number worth turning. Lengths in metres, seconds, kilograms; colours are linear light.
// ============================================================================
export const S = {
  house: { unit: .04, high: 2.8, up: 3.0, top: 5.6, roof: .3, rail: 1.1, storey: 2.8, slab: .2, rim: .6, air: 30, grain: .1 }, // the drawing's unit; the ceilings downstairs, the floor and the ceilings upstairs, how thick the roof is, how high the balcony's wall; the house with two rooms on top: its ceilings, its floors, the rim of its roof; how far up the air goes; how fine the light on the walls is
  pipe: [-5.55, -3.99],                                              // where the pipe stands: x, z
  solids: [                                                          // radius to the corners, where it lies, turned by
    { name: '正四面體', r: .27, at: [-1.30, -.35], yaw: .5 },
    { name: '立方體', r: .225, at: [1.05, -1.25], yaw: .35 },
    { name: '正八面體', r: .24, at: [2.55, .10], yaw: 1.1 },
    { name: '正十二面體', r: .215, at: [-.10, .35], yaw: .2 },
    { name: '正二十面體', r: .215, at: [1.45, .55], yaw: .9 },
  ],
  body: { density: 2300, gravity: 9.81, friction: .62, bounce: .20 },
  hand: { reach: 2.7, near: 1.0, slow: 2.5, fast: 11, charge: .9 },   // how far it takes hold, how far it holds, slowest and fastest throw, seconds for the fastest
  walk: { speed: 2.3, eye: 1.58, wide: .26, tall: 1.72, step: .45, climb: 1.5, view: [-2.22, 8.7, 1.8, 11.5], at: [-1.62, 1.15], yaw: .72, pitch: -.20, zoom: 1.35 },
  light: {
    from: [.62, .80, -1], soft: .030, sun: 7, bounce: 3.2, sky: 6.5, below: .4, walls: .010, dark: .5, air: .030, // bounce: how much more the sun gives to the rooms than it shows; below: the light from under the horizon
    sunColour: [1.04, .98, .90], skyColour: [.80, .92, 1.04], wallColour: [.86, .95, 1.02], airColour: [1.0, .97, .92],
  },
  pet: {                                                             // 礫燈
    name: '礫燈', at: [.30, -.75], yaw: 3.6, mass: 22, walk: .55, trot: 1.05, turn: 4.2, step: .13, reach: 2.2, sleepy: 45,
    wits: .8,                                                        // how often it gets out of the way of what flies at it
    back: [.022, .105, .115], belly: [.56, .36, .22], fin: [.78, .30, .05], iris: [.62, .27, .04], lamp: [1.0, .52, .16], shine: 3.6, light: .020,
  },
  concrete: [.300, .300, .292],
  two: [[.72, .95, 1.22], [1.30, .98, .62]],                         // the house with two rooms: what colour the lower room is with its tunnel, and the upper one with its own
  lighter: 1.45,                                                     // the solids against the room, so that they can be told from it
  print: { exposure: 2.9, adapt: .55, grain: .040, corners: .75, glow: .085, colour: .92 },
};
