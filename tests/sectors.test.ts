import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {Training} from '../src/game';
import {ARENA_BOXES} from '../shared/world';
import * as T from 'three';

test('contested sectors pause capture, deaths remove presence and ownership can reverse',()=>{
  const game=new Training([],'test',true);
  const a=game.zones[0];
  const [blue,red]=[game.players[0],game.players[9]];
  game.players=[blue,red];
  for(const p of game.players){p.x=a.x;p.z=a.z}
  game.capture(4);
  assert.equal(a.owner,-1);
  assert.equal(a.contested,true);
  red.hp=0;
  for(let i=0;i<5;i++)game.capture(1);
  assert.equal(a.owner,0);
  assert.ok(game.score[1]<100);
  blue.hp=0;red.hp=100;
  game.capture(4);
  assert.equal(a.owner,-1);
  game.capture(4);
  assert.equal(a.owner,1);
});
test('both teams reach all three sectors around the buildings',()=>{
  const game=new Training(ARENA_BOXES.map(b=>new T.Box3().setFromCenterAndSize(new T.Vector3(b.x,b.y,b.z),new T.Vector3(b.w,b.h,b.d))),'test',true);
  for(const [i,p] of game.players.slice(1).entries()){
    for(let n=0;n<450;n++)game.advance(p,1/30);
    const z=game.zones[i%3];
    assert.ok(Math.hypot(p.x-z.x,p.z-z.z)<3.3,p.id);
  }
});
