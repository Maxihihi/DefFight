import { test } from "node:test";
import assert from "node:assert/strict";
import { parseInput, type Input } from "../../shared/protocol";
import { makePlayer, stepActor, shoot, type Actor } from "../simulation";
const input: Input = {
  type: "input",
  forward: 0,
  strafe: 0,
  yaw: 0,
  pitch: 0,
  sprint: false,
  jump: false,
  fire: false,
  reload: false,
  weapon: 1,
};
function actor(id: string, team: 0 | 1): Actor {
  return {
    player: makePlayer(id, id, team, 0, 0),
    input: { ...input },
    lastInput: 10000,
    vy: 0,
    lastShot: 0,
    lastJump: false,
  };
}
test("reject malformed input and clamp movement", () => {
  assert.equal(parseInput({ type: "input", forward: NaN }), null);
  assert.equal(parseInput({ ...input, forward: 500 })?.forward, 1);
  assert.equal(parseInput({ ...input, weapon: 99 }), null);
});
test("server movement remains inside arena and cannot cross cover", () => {
  const a = actor("a", 0);
  a.player.x = -18;
  a.player.z = -7;
  a.input!.forward = 1;
  for (let i = 0; i < 60; i++) stepActor(a, 0.05, 10000);
  assert.ok(a.player.z >= -8.6);
  a.player.x = 38.9;
  a.player.z = 30;
  a.input!.forward = 0;
  a.input!.strafe = 1;
  stepActor(a, 0.05, 10000);
  assert.ok(a.player.x <= 39);
});
test("line of sight blocks fire and shot cooldown applies", () => {
  const a = actor("a", 0),
    b = actor("b", 1);
  a.player.x = b.player.x = 0;
  a.player.z = 20;
  b.player.z = 10;
  a.input!.fire = true;
  assert.equal(shoot(a, [a, b], 10000), null);
  assert.equal(b.player.hp, 100);
  a.player.x = b.player.x = 12;
  assert.equal(shoot(a, [a, b], 10100), null);
  assert.equal(a.player.ammo, 29);
  shoot(a, [a, b], 10200);
  assert.equal(b.player.hp, 75);
});
test("elimination scores once, death delay and respawn protection", () => {
  const a = actor("a", 0),
    b = actor("b", 1);
  a.player.x = b.player.x = 12;
  a.player.z = 20;
  b.player.z = 10;
  a.input!.fire = true;
  b.player.hp = 25;
  shoot(a, [a, b], 10000);
  assert.equal(a.player.kills, 1);
  assert.equal(b.player.deaths, 1);
  assert.equal(b.player.respawnAt, 13000);
  stepActor(b, 0.05, 12000);
  assert.equal(b.player.hp, 0);
  stepActor(b, 0.05, 13000);
  assert.equal(b.player.hp, 100);
  assert.equal(b.player.invulnerableUntil, 15000);
});
test("friendly fire and reload cannot add free shots", () => {
  const a = actor("a", 0),
    b = actor("b", 0);
  a.player.x = b.player.x = 12;
  a.player.z = 20;
  b.player.z = 10;
  a.input!.fire = true;
  shoot(a, [a, b], 10000);
  assert.equal(b.player.hp, 100);
  a.player.ammo = 0;
  shoot(a, [a, b], 10200);
  assert.equal(a.player.reloadAt, 11600);
  a.input!.weapon = 3;
  a.lastInput = 10300;
  stepActor(a, 0.05, 10300);
  assert.equal(a.player.ammo, 0);
  assert.equal(a.player.reloadAt, 12400);
});
