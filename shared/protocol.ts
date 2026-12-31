export type WeaponId = keyof typeof import("./world").WEAPONS;
export interface Input {
  type: "input";
  forward: number;
  strafe: number;
  yaw: number;
  pitch: number;
  sprint: boolean;
  jump: boolean;
  fire: boolean;
  use?:boolean;
  grenade?: boolean;
  reload: boolean;
  weapon: WeaponId;
}
export interface Player {
  climbing?:number;grounded?:boolean;
  id: string;
  name: string;
  team: 0 | 1;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  hp: number;
  kills: number;
  deaths: number;
  respawnAt: number;
  ammo: number;
  weapon: WeaponId;
  reloadAt: number;
  invulnerableUntil: number;
}
export interface ShotEvent {
  type: "shot";
  id: string;
  team: 0 | 1;
  from: [number, number, number];
  to: [number, number, number];
}
export interface Snapshot {
  loot?:number[];
  type: "state";
  players: Player[];
  score: [number, number];
  now: number;
}
export function parseInput(value: unknown): Input | null {
  if (!value || typeof value !== "object") return null;
  const p = value as Record<string, unknown>;
  if (
    p.type !== "input" ||
    ![p.forward, p.strafe, p.yaw, p.pitch].every(
      (v) => typeof v === "number" && Number.isFinite(v),
    ) ||
    !Number.isInteger(p.weapon) || ![1,2,3,4,5,6].includes(p.weapon as number)
  )
    return null;
  return {
    type: "input",
    forward: Math.max(-1, Math.min(1, p.forward as number)),
    strafe: Math.max(-1, Math.min(1, p.strafe as number)),
    yaw: (p.yaw as number) % (Math.PI * 2),
    pitch: Math.max(-1.5, Math.min(1.5, p.pitch as number)),
    sprint: p.sprint === true,
    jump: p.jump === true,
    fire: p.fire === true,
    use:p.use===true,
    grenade: p.grenade === true,
    reload: p.reload === true,
    weapon: p.weapon as WeaponId,
  };
}
