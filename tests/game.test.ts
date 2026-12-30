import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import * as T from 'three';
import { Training, move, visible } from '../src/game';
test('walls block movement and line of sight',()=>{const box=new T.Box3(new T.Vector3(-1,0,-1),new T.Vector3(1,4,1));const game=new Training([box],'test'),p=game.players[0];Object.assign(p,{x:0,z:2});move(p,0,-1,[box]);assert.equal(p.z,2);assert.equal(visible(new T.Vector3(0,1.7,2),new T.Vector3(0,1.7,-2),[box]),false)});
test('enemy damage, score and delayed respawn',()=>{const game=new Training([],'test');game.players=game.players.slice(0,2);const [p,e]=game.players;Object.assign(p,{x:0,z:5});Object.assign(e,{team:1,x:0,z:0});for(let i=0;i<4;i++){game.time=i*.2;game.shoot(p,new T.Vector3(0,0,-1))}assert.equal(e.hp,0);assert.equal(game.score[0],1);assert.equal(p.kills,1);game.tick(.5);assert.equal(e.hp,0);game.tick(3);assert.equal(e.hp,100)});
test('friendly fire and cover prevent damage',()=>{const game=new Training([],'test');game.players=game.players.slice(0,2);const[p,e]=game.players;Object.assign(p,{x:0,z:5});Object.assign(e,{x:0,z:0});game.shoot(p,new T.Vector3(0,0,-1));assert.equal(e.hp,100);e.team=1;game.boxes.push(new T.Box3(new T.Vector3(-2,0,2),new T.Vector3(2,4,3)));game.time=1;game.shoot(p,new T.Vector3(0,0,-1));assert.equal(e.hp,100)});
test('empty magazine needs completed reload',()=>{const game=new Training([],'test'),p=game.players[0];p.ammo=0;assert.equal(game.shoot(p,new T.Vector3(0,0,-1)),false);assert.ok(p.reloadAt>0);game.tick(1.5);assert.equal(p.ammo,30)});

import {landing,panels,breaks} from '../shared/damage';
import {ARENA_BOXES,CANYON_BOXES} from '../shared/world';
import {ExplosionEffects} from '../src/explosions';
import {weapons} from '../src/game';

test('both teams use all six weapons and start with matching magazines',()=>{
  const game=new Training([],'test');
  for(const team of [0,1]){
    const bots=game.players.slice(1).filter(p=>p.team===team);
    assert.equal(new Set(bots.map(b=>b.weapon)).size,6);
    for(const bot of bots)assert.equal(bot.ammo,weapons[bot.weapon-1].magazine);
  }
});
test('grenades stop at the first wall even when the target lies behind it',()=>{
  const point=landing(0,7,0,-1,[{x:0,y:2,z:0,w:4,d:2,h:4}]);
  assert.ok(Math.abs(point[2]-1.38)<1e-6);
  assert.deepEqual(landing(0,7,0,-1,[]),[0,.25,-4]);
});
test('shot breaks its pane, nearby explosion also tears off cladding',()=>{
  for(const map of [ARENA_BOXES,CANYON_BOXES]){
    const faces=panels(map);
    const pane=faces.find(f=>f.glass&&f.y<3)!;
    assert.equal(faces.filter(f=>breaks(f,pane.x,pane.y,pane.z,false)).length,1);
    const wall=faces.find(f=>!f.glass)!;
    assert.equal(breaks(wall,wall.x,wall.y,wall.z,false),false);
    assert.equal(breaks(wall,wall.x+wall.nx,.25,wall.z+wall.nz,true),true);
    assert.equal(breaks(wall,wall.x-wall.nx,.25,wall.z-wall.nz,true),false);
  }
});
test('overlapping explosions reuse the same scene objects and light',()=>{
  const scene=new T.Scene(),fx=new ExplosionEffects(scene);
  const objects=scene.children.slice();
  for(let i=0;i<20;i++){fx.explode(new T.Vector3(i,0,0));fx.update(.01)}
  assert.deepEqual(scene.children,objects);
  fx.update(3);
  assert.equal(scene.children.some(p=>p instanceof T.Points&&p.visible),false);
});
