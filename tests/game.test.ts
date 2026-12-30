import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import * as T from 'three';
import { Training, move, visible } from '../src/game';
test('walls block movement and line of sight',()=>{const box=new T.Box3(new T.Vector3(-1,0,-1),new T.Vector3(1,4,1));const game=new Training([box],'test'),p=game.players[0];Object.assign(p,{x:0,z:2});move(p,0,-1,[box]);assert.equal(p.z,2);assert.equal(visible(new T.Vector3(0,1.7,2),new T.Vector3(0,1.7,-2),[box]),false)});
test('enemy damage, score and delayed respawn',()=>{const game=new Training([],'test');game.players=game.players.slice(0,2);const [p,e]=game.players;Object.assign(p,{x:0,z:5});Object.assign(e,{team:1,x:0,z:0});for(let i=0;i<4;i++){game.time=i*.2;game.shoot(p,new T.Vector3(0,0,-1))}assert.equal(e.hp,0);assert.equal(game.score[0],1);assert.equal(p.kills,1);game.tick(.5);assert.equal(e.hp,0);game.tick(3);assert.equal(e.hp,100)});
test('friendly fire and cover prevent damage',()=>{const game=new Training([],'test');game.players=game.players.slice(0,2);const[p,e]=game.players;Object.assign(p,{x:0,z:5});Object.assign(e,{x:0,z:0});game.shoot(p,new T.Vector3(0,0,-1));assert.equal(e.hp,100);e.team=1;game.boxes.push(new T.Box3(new T.Vector3(-2,0,2),new T.Vector3(2,4,3)));game.time=1;game.shoot(p,new T.Vector3(0,0,-1));assert.equal(e.hp,100)});
test('empty magazine needs completed reload',()=>{const game=new Training([],'test'),p=game.players[0];p.ammo=0;assert.equal(game.shoot(p,new T.Vector3(0,0,-1)),false);assert.ok(p.reloadAt>0);game.tick(1.5);assert.equal(p.ammo,30)});
