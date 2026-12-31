import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {detail} from './detail';
import * as T from 'three';
import type {Fighter} from "./game";
import {drops,Supplies,openTime} from '../shared/supplies';

export function loot(scene:T.Scene){
  const supply=new Supplies();
  const toast=document.createElement('div');
  toast.id='pickup';toast.hidden=true;document.body.append(toast);
  const crate=new T.InstancedMesh(new RoundedBoxGeometry(.88,.52,.56,2,.052),new T.MeshStandardMaterial({normalMap:detail('denim_fabric_nor_gl'),roughness:.76}),drops.length);
  const symbols=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),drops.length*3);
  const obj=new T.Object3D();
  const bands=new T.InstancedMesh(new T.BoxGeometry(.077,.545,.59),new T.MeshStandardMaterial({color:0x202523}),drops.length*2);
  bands.frustumCulled=false;
  scene.add(crate,symbols,bands);
  drops.forEach(({med},i)=>{
    crate.setColorAt(i,new T.Color(med?0x076050:0x8c5115));
    for(let n=0;n<3;n++)symbols.setColorAt(i*3+n,new T.Color(med?0x9dffda:0xffdd75));
  });
  const lid=new T.InstancedMesh(new RoundedBoxGeometry(.92,.10,.62,2,.028),new T.MeshStandardMaterial({color:0x288776,metalness:.25,roughness:.5}),drops.length);
  lid.frustumCulled=false;scene.add(lid);
  const contents=new T.InstancedMesh(new RoundedBoxGeometry(1,1,1,1,.075),new T.MeshStandardMaterial({roughness:.78}),drops.length*8);
  contents.frustumCulled=false;scene.add(contents);
  drops.forEach((_,i)=>[0x15221e,0xeee5ce,0xe6e1d3,0xf5ebd6,0xc84832,0xc84832,0x394139,0xa9aea9].forEach((t,n)=>contents.setColorAt(i*8+n,new T.Color(t))));
  const hinge=new T.Object3D();
  const prompt=document.createElement('div');prompt.id='interact';document.body.append(prompt);
  let until=0,held=0,near=-1;
  function reset(){held=until=0;near=-1;supply.ready.fill(0)}
  function notify(s:string){toast.textContent='+ '+s;until=performance.now()+1400}
  return {supply,notify,reset,update(now:number,time:number,active:boolean,p:Fighter,use:boolean,dt:number,label:string,ladder:string){
    const index=active?supply.nearby(p,now):-1;
    held=index>=0&&p.hp<100&&use&&index===near?Math.min(1,held+dt*1000/openTime):0;
    near=index;
    const button=document.getElementById('use-kit')!;
    button.hidden=index<0||p.hp>=100;
    prompt.hidden=!active||(!ladder&&index<0)||performance.now()<until;
    const mobile=document.body.classList.contains('touching');
    prompt.textContent=index<0?ladder:p.hp>=100?'Medkit · Gesundheit voll':(mobile?'Öffnen':label)+' halten · Medkit '+Math.round(held*100)+' %';
    prompt.style.setProperty('--progress',held*100+'%');
    toast.hidden=!active||performance.now()>until;
    drops.forEach(({x,z,med},i)=>{
      const spent=now<supply.ready[i];
      const showOpen=med&&spent&&supply.ready[i]-now>18800;
      const y=active&&(!spent||showOpen) ? .27 : -20;
      if(med){
        const part=(n:number,dx:number,dy:number,dz:number,w:number,h:number,d:number)=>{
          obj.position.set(x+dx,y+dy,z+dz);obj.scale.set(w,h,d);obj.updateMatrix();contents.setMatrixAt(i*8+n,obj.matrix);
        };
        part(0,0,.273,0,.8,.025,.51);
        for(let k=0;k<3;k++)part(1+k,(k-1)*.224,.302,0,.188,.052,.37);
        part(4,0,.332,0,.16,.01,.045);part(5,0,.332,0,.045,.01,.17);
        part(6,0,.09,.31,.31,.057,.063);part(7,0,.215,.297,.13,.087,.033);
      }else for(let k=0;k<8;k++)contents.setMatrixAt(i*8+k,obj.matrix.makeTranslation(x,-20,z));
      hinge.position.set(x,med?y+.26:-20,z-.29);
      hinge.rotation.x=-(showOpen?1:index===i?held:0)*1.83;
      hinge.updateMatrix();
      obj.position.set(0,.04,.29);obj.scale.setScalar(1);obj.updateMatrix();
      lid.setMatrixAt(i,obj.matrix.premultiply(hinge.matrix));
      obj.position.set(x,y,z);obj.scale.setScalar(1);
      crate.setMatrixAt(i,obj.matrix.makeTranslation(x,y,z));
      for(let n=0;n<2;n++)bands.setMatrixAt(i*2+n,obj.matrix.makeTranslation(x+(n?1:-1)*.27,y,z));
      for(let n=0;n<3;n++){
        const base=n===2&&med;
        obj.position.set(x+(med?0:(n-1)*.14),y+(base?.24:.73+Math.sin(time*3+i)*.06),z);
        obj.scale.set(base?.9:med&&n===0?.45:.09,base?.055:med&&n===0?.1:.4,base?.58:.095);
        if(med){
          obj.position.set(0,base?-.016:.098,.29);
          obj.scale.set(base?.59:n?.105:.41,base?.015:.018,base?.28:n?.41:.105);
        }
        obj.updateMatrix();if(med)obj.matrix.premultiply(hinge.matrix);
        symbols.setMatrixAt(i*3+n,obj.matrix);
      }
    });
    contents.instanceMatrix.needsUpdate=lid.instanceMatrix.needsUpdate=bands.instanceMatrix.needsUpdate=crate.instanceMatrix.needsUpdate=symbols.instanceMatrix.needsUpdate=true;
    crate.frustumCulled=symbols.frustumCulled=false;
  }};
}
