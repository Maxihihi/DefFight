import {geometry} from '../shared/traversal';
import {landing,panels,breaks} from '../shared/damage';
import {Supplies} from '../shared/supplies';
import { DurableObject } from "cloudflare:workers";
import { parseInput, type Snapshot, type ShotEvent } from "../shared/protocol";
import { ARENA_BOXES, CANYON_BOXES, WEAPONS, rayBox } from "../shared/world";
import { makePlayer, stepActor, shoot, type Actor } from "./simulation";
export interface Env {
  ASSETS: Fetcher;
  LOBBIES: DurableObjectNamespace<ArenaLobby>;
  DB: D1Database;
}
export class ArenaLobby extends DurableObject<Env> {
  private damaged=new Set<number>();
  private faces=panels(ARENA_BOXES);
  private damage(point:number[],blast:boolean){
    for(let i=0;i<this.faces.length;i++){
      if(!this.damaged.has(i)&&breaks(this.faces[i],point[0],point[1],point[2],blast))this.damaged.add(i);
    }
  }
  private boxes=ARENA_BOXES;
  private layout=geometry(ARENA_BOXES);
  private supplies=new Supplies();
  private actors = new Map<WebSocket, Actor>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private lastTick = Date.now();
  private lastPersist = 0;
  private score: [number, number] = [0, 0];
  private grenades:{owner:Actor,point:[number,number,number],at:number}[]=[];
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.ctx.storage.sql.exec(
      "CREATE TABLE IF NOT EXISTS metadata (key TEXT PRIMARY KEY,value TEXT NOT NULL)",
    );
    this.ctx.storage.sql.exec(
      "CREATE TABLE IF NOT EXISTS pending (id TEXT PRIMARY KEY,name TEXT,kills INTEGER,deaths INTEGER,updated_at INTEGER)",
    );
    for (const ws of ctx.getWebSockets()) {
      const p = ws.deserializeAttachment();
      if (p?.player) this.actors.set(ws, { ...p, input: null, lastInput: 0 });
    }
    this.score = JSON.parse(
      this.ctx.storage.sql
        .exec<{ value: string }>("SELECT value FROM metadata WHERE key='score'")
        .toArray()[0]?.value ?? "[0,0]",
    );
  }
  initialize(code: string) {
    this.ctx.storage.sql.exec(
      "INSERT OR IGNORE INTO metadata VALUES ('code',?)",
      code,
    );
    return { code };
  }
  async fetch(request: Request) {
    const code = this.ctx.storage.sql
      .exec<{ value: string }>("SELECT value FROM metadata WHERE key='code'")
      .toArray()[0]?.value;
    this.boxes=code?.startsWith("Q")?CANYON_BOXES:ARENA_BOXES;
    this.faces=panels(this.boxes);this.layout=geometry(this.boxes);
    if (!code) return new Response("Lobby nicht gefunden", { status: 404 });
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket")
      return new Response("WebSocket erforderlich", { status: 426 });
    if (this.actors.size >= 16)
      return new Response("Lobby voll", { status: 409 });
    const name =
      (new URL(request.url).searchParams.get("name") ?? "Pilot")
        .replace(/[\x00-\x1f<>]/g, "")
        .trim()
        .slice(0, 20) || "Pilot";
    const team = this.count(0) <= this.count(1) ? 0 : 1;
    const [client, server] = Object.values(new WebSocketPair());
    const player = makePlayer(
      crypto.randomUUID(),
      name,
      team,
      this.count(team),
      Date.now(),
    );
    this.ctx.acceptWebSocket(server);
    const actor: Actor = {
      player,
      input: null,
      lastInput: 0,
      vy: 0,
      lastShot: 0,
      lastJump: false,
      lastGrenade: 0,
      lastGrenadeButton: false,
    };
    server.serializeAttachment(actor);
    this.actors.set(server, actor);
    server.send(JSON.stringify({ type: "welcome", id: player.id, code, damage:[...this.damaged] }));
    this.broadcast();
    return new Response(null, { status: 101, webSocket: client });
  }
  private count(team: number) {
    return [...this.actors.values()].filter((a) => a.player.team === team)
      .length;
  }
  webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
    if (typeof message !== "string" || message.length > 1024) {
      ws.close(1009, "Nachricht zu groß");
      this.remove(ws);
      return;
    }
    let input;
    try {
      input = parseInput(JSON.parse(message));
    } catch {
      return;
    }
    const a = this.actors.get(ws),
      now = Date.now();
    if (!a || !input || now - a.lastInput < 10) return;
    a.input = input;
    a.lastInput = now;
    if (!this.timer) {
      this.lastTick = now;
      this.timer = setInterval(() => this.tick(), 50);
    }
  }
  private tick() {
    const now = Date.now(),
      dt = Math.min(0.1, (now - this.lastTick) / 1000);
    this.lastTick = now;
    const all = [...this.actors.values()];
    for (const a of all) stepActor(a, dt, now,this.layout);
    for(const [ws,a] of this.actors){
      const item=this.supplies.collect(a.player,now,!!a.input?.use&&now-a.lastInput<300);
      if(item)try{ws.send(JSON.stringify({type:'pickup',item}))}catch{this.remove(ws)}
    }
    for (const a of all){const p=a.player,pressed=!!a.input?.grenade&&now-a.lastInput<300;if(pressed&&!p.climbing&&!a.lastGrenadeButton&&p.hp>0&&now-(a.lastGrenade??0)>7000){a.lastGrenade=now;const to=landing(p.x,p.z,-Math.sin(p.yaw),-Math.cos(p.yaw),this.layout.solids,p.y);this.grenades.push({owner:a,point:to,at:now+900});this.broadcastEvent({type:'grenade',from:[p.x,p.y,p.z],to,team:p.team})}a.lastGrenadeButton=pressed}
    for(let i=this.grenades.length-1;i>=0;i--){const g=this.grenades[i];if(now<g.at)continue;this.damage(g.point,true);this.broadcastEvent({type:'explosion',point:g.point});for(const a of all){const q=a.player;if(q.hp<=0||q.team===g.owner.player.team||q.invulnerableUntil>now)continue;const end=[q.x,q.y-.8,q.z],delta=end.map((v,j)=>v-g.point[j]),dist=Math.hypot(...delta);if(dist>=6)continue;const dir=delta.map(v=>v/Math.max(.001,dist));if(this.layout.solids.some(b=>rayBox(g.point,dir,[b.x-b.w/2,b.y-b.h/2,b.z-b.d/2],[b.x+b.w/2,b.y+b.h/2,b.z+b.d/2])<dist))continue;q.hp=Math.max(0,q.hp-Math.ceil(110*(1-dist/6)));if(!q.hp){q.deaths++;q.respawnAt=now+3000;g.owner.player.kills++;this.score[g.owner.player.team]++;this.persist(g.owner);this.persist(a);this.ctx.storage.sql.exec("INSERT OR REPLACE INTO metadata VALUES ('score',?)",JSON.stringify(this.score))}}this.grenades.splice(i,1)}
    for (const a of all) {
      const previousShot = a.lastShot;
      const target = shoot(a, all, now,this.layout.solids);
      if (a.lastShot !== previousShot) this.broadcastShot(a, all);
      if (target?.hp === 0) {
        this.score[a.player.team]++;
        this.persist(a);
        const victim = all.find((b) => b.player.id === target.id);
        if (victim) this.persist(victim);
        this.ctx.storage.sql.exec(
          "INSERT OR REPLACE INTO metadata VALUES ('score',?)",
          JSON.stringify(this.score),
        );
      }
    }
    for (const [ws, a] of this.actors) {
      try {
        ws.serializeAttachment({ ...a, input: null });
      } catch {
        this.remove(ws);
      }
    }
    this.broadcast();
    if (now - this.lastPersist > 10000) {
      this.lastPersist = now;
      this.ctx.waitUntil(this.flush());
    }
    if (
      !all.some((a) => now - a.lastInput < 2000 || a.player.respawnAt > now)
    ) {
      if (this.timer) clearInterval(this.timer);
      this.timer = null;
    }
  }
  private persist(a: Actor) {
    const p = a.player;
    this.ctx.storage.sql.exec(
      "INSERT OR REPLACE INTO pending VALUES (?,?,?,?,?)",
      p.id,
      p.name,
      p.kills,
      p.deaths,
      Date.now(),
    );
    this.ctx.waitUntil(this.ctx.storage.setAlarm(Date.now() + 10000));
  }
  private async flush() {
    const rows = this.ctx.storage.sql
      .exec<{
        id: string;
        name: string;
        kills: number;
        deaths: number;
        updated_at: number;
      }>("SELECT * FROM pending")
      .toArray();
    if (!rows.length) return;
    try {
      await this.env.DB.batch(
        rows.map((p) =>
          this.env.DB.prepare(
            "INSERT INTO player_stats VALUES (?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,kills=MAX(player_stats.kills,excluded.kills),deaths=MAX(player_stats.deaths,excluded.deaths),updated_at=MAX(player_stats.updated_at,excluded.updated_at)",
          ).bind(p.id, p.name, p.kills, p.deaths, p.updated_at),
        ),
      );
      for (const p of rows)
        this.ctx.storage.sql.exec(
          "DELETE FROM pending WHERE id=? AND updated_at=? AND kills=? AND deaths=?",
          p.id,
          p.updated_at,
          p.kills,
          p.deaths,
        );
      if (
        this.ctx.storage.sql.exec("SELECT id FROM pending LIMIT 1").toArray()
          .length
      )
        await this.ctx.storage.setAlarm(Date.now() + 10000);
    } catch {
      await this.ctx.storage.setAlarm(Date.now() + 30000);
    }
  }
  async alarm() {
    await this.flush();
  }
  private broadcastShot(a: Actor, all: Actor[]) {
    const p = a.player,
      from: [number, number, number] = [p.x, p.y, p.z],
      d = [
        -Math.sin(p.yaw) * Math.cos(p.pitch),
        Math.sin(p.pitch),
        -Math.cos(p.yaw) * Math.cos(p.pitch),
      ];
    let dist = WEAPONS[p.weapon].range as number;
    for (const b of this.layout.solids)
      dist = Math.min(
        dist,
        rayBox(
          from,
          d,
          [b.x - b.w / 2, b.y - b.h / 2, b.z - b.d / 2],
          [b.x + b.w / 2, b.y + b.h / 2, b.z + b.d / 2],
        ),
      );
    for (const b of all) {
      const q = b.player;
      if (q.id !== p.id && (q.hp > 0 || q.respawnAt > Date.now()))
        dist = Math.min(
          dist,
          rayBox(
            from,
            d,
            [q.x - 0.45, q.y - 1.6, q.z - 0.45],
            [q.x + 0.45, q.y + 0.2, q.z + 0.45],
          ),
        );
    }
    const event: ShotEvent = {
      type: "shot",
      id: p.id,
      team: p.team,
      from,
      to: [p.x + d[0] * dist, p.y + d[1] * dist, p.z + d[2] * dist],
    };
    this.damage(event.to,false);
    for (const ws of this.actors.keys()) {
      try {
        ws.send(JSON.stringify(event));
      } catch {
        this.remove(ws);
      }
    }
  }
  private broadcast() {
    const message: Snapshot = {
      type: "state",
      players: [...this.actors.values()].map((a) => a.player),
      score: this.score,
      loot:this.supplies.ready,
      now: Date.now(),
    };
    const raw = JSON.stringify(message);
    for (const ws of this.actors.keys()) {
      try {
        ws.send(raw);
      } catch {
        this.remove(ws);
      }
    }
  }
  private broadcastEvent(event:unknown){const raw=JSON.stringify(event);for(const ws of this.actors.keys())try{ws.send(raw)}catch{this.remove(ws)}}
  private remove(ws: WebSocket) {
    const a = this.actors.get(ws);
    if (!a) return;
    this.persist(a);
    this.actors.delete(ws);
    this.ctx.waitUntil(this.flush());
    if (!this.actors.size && this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
  webSocketClose(ws: WebSocket) {
    this.remove(ws);
    try {
      ws.close(1000);
    } catch {}
    this.broadcast();
  }
  webSocketError(ws: WebSocket) {
    this.remove(ws);
    try {
      ws.close(1011);
    } catch {}
  }
}
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      const origin = request.headers.get("Origin");
      const app=origin==="https://deathfight.localhost";
      const headers:Record<string,string>={"Vary":"Origin"};
      if(app) headers["Access-Control-Allow-Origin"]=origin;
      if (origin && origin !== url.origin && !app)
        return new Response("Origin nicht erlaubt", { status: 403 });
      if(app && request.method==="OPTIONS")return new Response(null,{status:204,headers:{...headers,"Access-Control-Allow-Methods":"GET, POST, OPTIONS","Access-Control-Allow-Headers":"Content-Type"}});
      if (url.pathname === "/api/status")
        return Response.json({ mode: "arena", multiplayer: true });
      if (url.pathname === "/api/lobbies" && request.method === "POST") {
        const code = (url.searchParams.get("map")==="quarry"?"Q":"")+crypto
          .randomUUID()
          .replaceAll("-", "")
          .slice(0, 12)
          .toUpperCase();
        return Response.json(
          await env.LOBBIES.getByName(code).initialize(code),
          { status: 201, headers },
        );
      }
      const match = url.pathname.match(
        /^\/api\/lobbies\/(Q?[A-Fa-f0-9]{12})\/ws$/,
      );
      if (match)
        return env.LOBBIES.getByName(match[1].toUpperCase()).fetch(request);
      if (url.pathname === "/api/leaderboard" && request.method === "GET") {
        try {
          const result = await env.DB.prepare(
            "SELECT name,kills,deaths FROM player_stats ORDER BY kills DESC, deaths ASC LIMIT 20",
          ).all();
          return Response.json(
            { players: result.results },
            { headers: { ...headers, "Cache-Control": "public, max-age=30" } },
          );
        } catch {
          return Response.json(
            {
              players: [],
              error: "Statistikdatenbank noch nicht eingerichtet",
            },
            { status: 503 },
          );
        }
      }
      return new Response("Nicht gefunden", { status: 404 });
    }
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
