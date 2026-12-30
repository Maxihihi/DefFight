import * as T from 'three';
import {drops,Supplies} from '../shared/supplies';

export function loot(scene:T.Scene){
  const supply=new Supplies();
  const toast=document.createElement('div');
  toast.id='pickup';toast.hidden=true;document.body.append(toast);
  const crate=new T.InstancedMesh(new T.BoxGeometry(.88,.52,.56),new T.MeshStandardMaterial({roughness:.65}),drops.length);
  const symbols=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),drops.length*3);
  const obj=new T.Object3D();
  const bands=new T.InstancedMesh(new T.BoxGeometry(.077,.545,.59),new T.MeshStandardMaterial({color:0x202523}),drops.length*2);
  bands.frustumCulled=false;
  scene.add(crate,symbols,bands);
  drops.forEach(({med},i)=>{
    crate.setColorAt(i,new T.Color(med?0x076050:0x8c5115));
    for(let n=0;n<3;n++)symbols.setColorAt(i*3+n,new T.Color(med?0x9dffda:0xffdd75));
  });
  let until=0;
  function notify(s:string){toast.textContent='+ '+s;until=performance.now()+1400}
  return {supply,notify,update(now:number,time:number,active:boolean){
    toast.hidden=!active||performance.now()>until;
    drops.forEach(({x,z,med},i)=>{
      const y=active&&now>=supply.ready[i] ? .32 : -20;
      obj.position.set(x,y,z);obj.scale.setScalar(1);
      crate.setMatrixAt(i,obj.matrix.makeTranslation(x,y,z));
      for(let n=0;n<2;n++)bands.setMatrixAt(i*2+n,obj.matrix.makeTranslation(x+(n?1:-1)*.27,y,z));
      for(let n=0;n<3;n++){
        const base=n===2&&med;
        obj.position.set(x+(med?0:(n-1)*.14),y+(base?.24:.73+Math.sin(time*3+i)*.06),z);
        obj.scale.set(base?.9:med&&n===0?.45:.09,base?.055:med&&n===0?.1:.4,base?.58:.095);
        obj.updateMatrix();symbols.setMatrixAt(i*3+n,obj.matrix);
      }
    });
    bands.instanceMatrix.needsUpdate=crate.instanceMatrix.needsUpdate=symbols.instanceMatrix.needsUpdate=true;
    crate.frustumCulled=symbols.frustumCulled=false;
  }};
}
