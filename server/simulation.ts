import { ARENA_BOXES, WEAPONS, blocked, spawn, rayBox } from "../shared/world";
import type { Input, Player } from "../shared/protocol";
export interface Actor {
  player: Player;
  input: Input | null;
  lastInput: number;
  vy: number;
  lastShot: number;
  lastJump: boolean;
  lastGrenade?: number;
  lastGrenadeButton?: boolean;
}
export function makePlayer(
  id: string,
  name: string,
  team: 0 | 1,
  index: number,
  now: number,
): Player {
  return {
    id,
    name,
    team,
    ...spawn(team, index),
    yaw: team ? Math.PI : 0,
    pitch: 0,
    hp: 100,
    kills: 0,
    deaths: 0,
    respawnAt: 0,
    ammo: 30,
    weapon: 1,
    reloadAt: 0,
    invulnerableUntil: now + 2000,
  };
}
export function stepActor(a: Actor, dt: number, now: number, boxes=ARENA_BOXES) {
  const p = a.player;
  if (p.hp <= 0) {
    if (now >= p.respawnAt) {
      Object.assign(p, spawn(p.team), {
        hp: 100,
        respawnAt: 0,
        ammo: WEAPONS[p.weapon].ammo,
        reloadAt: 0,
        invulnerableUntil: now + 2000,
      });
      a.vy = 0;
    }
    return;
  }
  const input = now - a.lastInput < 300 ? a.input : null;
  if (p.reloadAt && now >= p.reloadAt) {
    p.ammo = WEAPONS[p.weapon].ammo;
    p.reloadAt = 0;
  }
  if (input) {
    p.yaw = input.yaw;
    p.pitch = input.pitch;
    if (p.weapon !== input.weapon) {
      p.weapon = input.weapon;
      p.ammo = 0;
      p.reloadAt = now + WEAPONS[p.weapon].reload;
    }
    if (input.reload && !p.reloadAt && p.ammo < WEAPONS[p.weapon].ammo)
      p.reloadAt = now + WEAPONS[p.weapon].reload;
    const speed = input.sprint ? 10 : 6,
      length = Math.max(1, Math.hypot(input.strafe, input.forward));
    const dx =
        ((Math.cos(p.yaw) * input.strafe - Math.sin(p.yaw) * input.forward) /
          length) *
        speed *
        dt,
      dz =
        ((-Math.sin(p.yaw) * input.strafe - Math.cos(p.yaw) * input.forward) /
          length) *
        speed *
        dt;
    if (!blocked(p.x + dx, p.y, p.z, boxes)) p.x += dx;
    if (!blocked(p.x, p.y, p.z + dz, boxes)) p.z += dz;
    if (input.jump && !a.lastJump && p.y <= 1.701) a.vy = 7;
    a.lastJump = input.jump;
  }
  a.vy -= 18 * dt;
  const y = Math.max(1.7, p.y + a.vy * dt);
  if (blocked(p.x, y, p.z, boxes)) {
    a.vy = 0;
  } else p.y = y;
  if (p.y === 1.7) a.vy = 0;
}
export function shoot(a: Actor, actors: Actor[], now: number, boxes=ARENA_BOXES): Player | null {
  const p = a.player,
    w = WEAPONS[p.weapon];
  if (
    p.hp <= 0 ||
    !a.input?.fire ||
    now - a.lastInput > 300 ||
    p.reloadAt ||
    now - a.lastShot < w.cooldown
  )
    return null;
  if (!p.ammo) {
    p.reloadAt = now + w.reload;
    return null;
  }
  a.lastShot = now;
  p.ammo--;
  p.invulnerableUntil = 0;
  const o = [p.x, p.y, p.z],
    d = [
      -Math.sin(p.yaw) * Math.cos(p.pitch),
      Math.sin(p.pitch),
      -Math.cos(p.yaw) * Math.cos(p.pitch),
    ];
  let dist = w.range as number,
    target: Player | null = null;
  for (const b of boxes)
    dist = Math.min(
      dist,
      rayBox(
        o,
        d,
        [b.x - b.w / 2, b.y - b.h / 2, b.z - b.d / 2],
        [b.x + b.w / 2, b.y + b.h / 2, b.z + b.d / 2],
      ),
    );
  for (const b of actors) {
    const q = b.player;
    if (q.id === p.id || q.hp <= 0) continue;
    const t = rayBox(
      o,
      d,
      [q.x - 0.45, q.y - 1.6, q.z - 0.45],
      [q.x + 0.45, q.y + 0.2, q.z + 0.45],
    );
    if (t < dist) {
      dist = t;
      target = q;
    }
  }
  if (!target || target.team === p.team || target.invulnerableUntil > now)
    return null;
  target.hp = Math.max(0, target.hp - w.damage);
  if (!target.hp) {
    target.deaths++;
    target.respawnAt = now + 3000;
    p.kills++;
  }
  return target;
}
