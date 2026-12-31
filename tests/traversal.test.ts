import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {ARENA_BOXES,CANYON_BOXES} from '../shared/world';
import {geometry,travel,nearby} from '../shared/traversal';
import {Supplies,drops} from '../shared/supplies';
import {makePlayer,stepActor} from '../server/simulation';
import {parseInput} from '../shared/protocol';

for(const [name,map] of [['Depot',ARENA_BOXES],['Quarry',CANYON_BOXES]] as const){
  const layout=geometry(map);
  test(name+' all ladders reach a stable roof and allow jumping off',()=>{
    for(const l of layout.ladders){
      const p=makePlayer('a','a',0,0,0);
      Object.assign(p,{x:l.x,z:l.z});
      assert.ok(nearby(p,layout)>=0);
      let vy=0;
      for(let i=0;i<80;i++)vy=travel(p,vy,0,0,.05,i===0,layout);
      assert.equal(p.y,l.top+1.7);assert.ok(p.grounded);
      for(let i=0;i<60;i++)vy=travel(p,vy,0,l.s*.2,.05,i===0,layout);
      assert.equal(p.y,1.7);
    }
  });
  test(name+' sills stop walking, jumps pass in both directions',()=>{
    for(const b of map.filter(b=>b.h>5))for(const side of [-1,1]){
      const p=makePlayer('a','a',0,0,0);
      Object.assign(p,{x:b.x+side*(b.w/2+1.8),z:b.z});
      const actor={player:p,input:parseInput({type:'input',forward:0,strafe:-side,yaw:0,pitch:0,weapon:1}),lastInput:1,vy:0,lastShot:0,lastJump:false};
      for(let n=0;n<12;n++)stepActor(actor,.05,1,layout);
      assert.ok(Math.abs(p.x-b.x)>b.w/2);
      for(let n=0;n<20;n++){
        actor.input!.jump=n===0;
        stepActor(actor,.05,1,layout);
      }
      assert.ok(Math.abs(p.x-b.x)<b.w/2-.6);
      assert.equal(p.y,1.7);
    }
  });
}
test('opening a first aid case requires a continuous hold in range',()=>{
  const supply=new Supplies(),p={...drops[0],y:1.7,ammo:30,weapon:1,hp:28,reloadAt:0};
  supply.collect(p,0);supply.collect(p,1000,true);
  supply.collect(p,1530,false);supply.collect(p,1650,true);
  assert.equal(p.hp,28);
  p.z+=3;supply.collect(p,2000,true);
  p.z-=3;supply.collect(p,2400,true);
  assert.equal(p.hp,28);
  assert.equal(supply.collect(p,3050,true),'Medkit');assert.equal(p.hp,68);
});