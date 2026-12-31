import test from 'node:test';
import assert from 'node:assert/strict';
import {Supplies,drops} from '../../shared/supplies';
import {ARENA_BOXES,CANYON_BOXES,blocked} from '../../shared/world';

test('pickups and objectives are outside cover in both layouts',()=>{
  for(const boxes of [ARENA_BOXES,CANYON_BOXES]){
    for(const {x,z} of [...drops,{x:0,z:0},{x:-11,z:7},{x:11,z:-7}]){
      assert.ok(!blocked(x,1.7,z,boxes),JSON.stringify({x,z}));
    }
  }
});
test('only one player collects and cooldown lasts 20 seconds',()=>{
  const supply=new Supplies();
  const a={...drops[0],y:1.7,weapon:1,hp:85,ammo:2,reloadAt:0},b={...a};
  assert.equal(supply.collect(a,0),undefined);
  assert.equal(supply.collect(a,10,true),undefined);
  assert.equal(supply.collect(a,660,true),'Medkit');
  assert.equal(a.hp,100);
  assert.equal(supply.collect(b,660,true),undefined);
  assert.equal(supply.collect(b,20659,true),undefined);
  assert.equal(supply.collect(b,20660,true),undefined);
  assert.equal(supply.collect(b,21310,true),'Medkit');
  Object.assign(a,drops[2]);
  assert.equal(supply.collect(a,20011),'Magazin voll');
  assert.equal(a.ammo,30);
  assert.equal(supply.collect(a,50000),undefined);
});
