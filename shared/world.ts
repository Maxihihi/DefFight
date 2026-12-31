export const ARENA_SIZE = 80;
export const ARENA_BOXES = [
  { x: -18, y: 5, z: -15, w: 10, h: 10, d: 12 },
  { x: 18, y: 5, z: 15, w: 10, h: 10, d: 12 },
  { x: 18, y: 3, z: -16, w: 10, h: 6, d: 10 },
  { x: -18, y: 3, z: 16, w: 10, h: 6, d: 10 },
  { x: -7, y: 1.5, z: 0, w: 4, h: 3, d: 8 },
  { x: 7, y: 1.5, z: 0, w: 4, h: 3, d: 8 },
  { x: 0, y: 1.1, z: -15, w: 8, h: 2.2, d: 3 },
  { x: 0, y: 1.1, z: 15, w: 8, h: 2.2, d: 3 },
  { x: -29, y: 2, z: 0, w: 5, h: 4, d: 8 },
  { x: 29, y: 2, z: 0, w: 5, h: 4, d: 8 },
];
export const CANYON_BOXES = [
  // Coordinates, width, depth and height of each mirrored pair.
  [19,14,9,7,7],[24,-19,8,11,4],[6,14,4,8,2.4],
  [-3,20,6,3,2],[6,0,3,7,3],[18,-2,7,4,2],
  [30,7,4,10,3],[18,26,7,3,2.4],[32,-8,5,4,2]
].flatMap(([x,z,w,d,h])=>[1,-1].map(side=>({x:x*side,z:z*side,w,d,h,y:h/2})));
export const WEAPONS = {
  1: {
    name: "AR-4",
    damage: 25,
    cooldown: 160,
    ammo: 30,
    reload: 1400,
    range: 70,
  },
  2: {
    name: "BR-7",
    damage: 70,
    cooldown: 650,
    ammo: 8,
    reload: 1800,
    range: 45,
  },
  3: {
    name: "DMR-9",
    damage: 95,
    cooldown: 1000,
    ammo: 5,
    reload: 2100,
    range: 100,
  },
  4: {name:"K-12",damage:16,cooldown:85,ammo:36,reload:1250,range:32},
  5: {name:"MG-60",damage:22,cooldown:125,ammo:60,reload:3100,range:62},
  6: {name:"PX-8",damage:38,cooldown:270,ammo:12,reload:850,range:39},
} as const;
export function blocked(x: number, y: number, z: number, boxes=ARENA_BOXES) {
  return (
    Math.abs(x) > 39 ||
    Math.abs(z) > 39 ||
    boxes.some(
      (b) =>
        Math.abs(x - b.x) < b.w / 2 + 0.4 &&
        Math.abs(z - b.z) < b.d / 2 + 0.4 &&
        y - 1.6 < b.y + b.h / 2 &&
        y + 0.2 > b.y - b.h / 2,
    )
  );
}
export function spawn(team: number, index = 0) {
  return { x: ((index % 4) - 1.5) * 3, y: 1.7, z: (team === 0 ? 1 : -1)*(index<4?30:33) };
}
export function rayBox(o: number[], d: number[], min: number[], max: number[]) {
  let lo = 0,
    hi = Infinity;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-8) {
      if (o[i] < min[i] || o[i] > max[i]) return Infinity;
      continue;
    }
    const a = (min[i] - o[i]) / d[i],
      b = (max[i] - o[i]) / d[i];
    lo = Math.max(lo, Math.min(a, b));
    hi = Math.min(hi, Math.max(a, b));
    if (hi < lo) return Infinity;
  }
  return lo;
}
