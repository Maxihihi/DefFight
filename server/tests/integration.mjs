import assert from "node:assert/strict";
const base = process.env.TEST_URL || "http://127.0.0.1:8787";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const created = await fetch(base + "/api/lobbies", { method: "POST" });
assert.equal(created.status, 201);
const { code } = await created.json();
const peers = [];
async function connect(name) {
  const peer = {
    ws: new WebSocket(
      base.replace("http", "ws") + `/api/lobbies/${code}/ws?name=${name}`,
    ),
    state: null,
    id: null,
  };
  peers.push(peer);
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(Error("WebSocket timeout")), 8000);
    peer.ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.type === "welcome") {
        peer.id = m.id;
        clearTimeout(timeout);
        resolve();
      }
      if (m.type === "state") peer.state = m;
    };
    peer.ws.onerror = () => {
      clearTimeout(timeout);
      reject(Error("WebSocket rejected"));
    };
  });
  return peer;
}
try {
  const a = await connect("IntegrationCyan"),
    b = await connect("IntegrationMagenta");
  await sleep(100);
  assert.equal(a.state.players.length, 2);
  assert.notEqual(a.state.players[0].team, a.state.players[1].team);
  const input = {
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
  await sleep(2100);
  let timer = setInterval(
    () => a.ws.send(JSON.stringify({ ...input, fire: true })),
    50,
  );
  await sleep(1300);
  clearInterval(timer);
  assert.ok(
    a.state.players.find((p) => p.id === a.id).kills >= 1,
    "authoritative shot must eliminate visible opponent",
  );
  assert.ok(a.state.score[0] >= 1);
  for (let i = 2; i < 16; i++) await connect("Capacity" + i);
  await sleep(100);
  assert.equal(a.state.players.length, 16);
  assert.equal(a.state.players.filter((p) => p.team === 0).length, 8);
  assert.equal(a.state.players.filter((p) => p.team === 1).length, 8);
  await assert.rejects(connect("Overflow"));
  console.log(
    "PASS lobby creation, 16-player capacity, balanced teams, authoritative shots and score",
  );
} finally {
  for (const p of peers) if (p.ws.readyState === 1) p.ws.close();
}
await sleep(1000);
const board = await fetch(base + "/api/leaderboard");
assert.equal(board.status, 200);
const data = await board.json();
assert.ok(
  data.players.some((p) => p.name === "IntegrationCyan" && p.kills >= 1),
);
console.log("PASS D1 session stats persist after disconnect");
