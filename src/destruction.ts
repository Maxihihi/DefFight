import {detail} from './detail';
import * as T from 'three';
import {panels,breaks} from '../shared/damage';
import type {ARENA_BOXES} from '../shared/world';

function scar(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const c=canvas.getContext('2d')!;
  const g=c.createRadialGradient(64,64,3,64,64,62);
  g.addColorStop(0,'#100d0afa');g.addColorStop(.38,'#201710c9');g.addColorStop(1,'#231a0e00');
  c.fillStyle=g;c.fillRect(0,0,128,128);
  c.strokeStyle='#15120eab';
  for(let i=0;i<32;i++){
    c.beginPath();c.moveTo(64,64);
    const r=22+Math.random()*39;
    for(let j=1;j<=6;j++)c.lineTo(64+Math.sin(i)*r*j/6+Math.random()*6,64+Math.cos(i)*r*j/6+Math.random()*6);
    c.stroke();
  }
  return new T.CanvasTexture(canvas);
}
function exposedFrame(){
  const canvas=document.createElement('canvas');canvas.width=384;canvas.height=192;
  const c=canvas.getContext('2d')!;
  const fade=c.createLinearGradient(0,0,0,192);
  fade.addColorStop(0,'#090d10');fade.addColorStop(1,'#3b3d39');
  c.fillStyle=fade;c.fillRect(0,0,384,192);
  for(let i=0;i<36;i++){
    c.fillStyle=i%2?'#090c0d55':'#84776825';
    c.fillRect(Math.random()*384,Math.random()*180,Math.random()*72,Math.random()*42);
  }
  for(const x of [0,127,254,380]){
    c.fillStyle='#131b1c';c.fillRect(x,0,6,192);
    c.fillStyle='#807c76';c.fillRect(x,0,1.5,192);
    for(let i=0;i<15;i++){
      const y=Math.random()*192;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+(Math.random()-.5)*68,y+Math.random()*38);
      c.lineTo(x,y+Math.random()*52);c.fillStyle='#83989f99';c.fill();
    }
  }
  for(const y of [0,192]){
    for(let i=0;i<48;i++){
      const x=Math.random()*384;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.random()*37,y);
      c.lineTo(x+Math.random()*25,y+(y?-1:1)*Math.random()*34);
      c.fillStyle='#a9bdc6aa';c.fill();
    }
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;return map;
}
export function destruction(scene:T.Scene,boxes:typeof ARENA_BOXES){
  const faces=panels(boxes);
  const object=new T.Object3D();
  const skin=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({
    roughness:.23,metalness:.48}),faces.length);
  skin.material.normalMap=detail('rusty_painted_metal_nor_gl');
  skin.material.normalScale.set(.028,.028);
  skin.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float streak=texture2D(normalMap,vNormalMapUv*vec2(4.,.55)).r;
      float grime=smoothstep(.35,.72,streak)*(.76-.54*vNormalMapUv.y);
      roughnessFactor+=.38*grime;
      diffuseColor.rgb*=.55+.58*vNormalMapUv.y-.3*grime;`);
  };
  const backing=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({
    roughness:.89,map:exposedFrame()}),faces.length);
  const marks=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({
    map:scar(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}),160);
  const shards=new T.InstancedMesh(new T.TetrahedronGeometry(),new T.MeshStandardMaterial({
    roughness:.34,metalness:.42,flatShading:true}),220);
  const bits=Array.from({length:220},()=>({p:new T.Vector3(),v:new T.Vector3(),life:0,size:0,tint:new T.Color()}));
  const broken=new Set<number>();
  let cursor=0,stamp=0;
  scene.add(skin,backing,marks,shards);
  for(const mesh of [skin,backing,marks,shards])mesh.frustumCulled=false;
  skin.receiveShadow=true;
  const color=new T.Color();
  function pane(i:number,intact:boolean){
    const f=faces[i];
    object.rotation.set(0,Math.atan2(f.nx,f.nz),0);
    const offset=f.nz ? .093 : .014;
    object.position.set(f.x+offset*f.nx,f.y,f.z+offset*f.nz);
    object.scale.set(f.w,f.h,.018);
    if(!f.glass)object.scale.setScalar(0);
    object.updateMatrix();backing.setMatrixAt(i,object.matrix);
    object.scale.set(f.w,f.h,.018);
    object.translateZ(.023);
    if(!intact)object.scale.setScalar(0);
    object.updateMatrix();skin.setMatrixAt(i,object.matrix);
    skin.setColorAt(i,color.setHex(f.glass?(i%4?0x527080:0x425967):0x81786b));
    skin.instanceMatrix.needsUpdate=true;
  }
  function reset(){
    broken.clear();marks.count=shards.count=cursor=stamp=0;
    for(const bit of bits)bit.life=0;
    faces.forEach((_,i)=>pane(i,true));
  }
  shards.setColorAt(0,color);
  reset();
  function debris(x:number,y:number,z:number,nx:number,ny:number,nz:number,tint:number,count:number){
    for(let i=0;i<count;i++){
      const index=cursor++%bits.length,b=bits[index];
      b.p.set(x,y,z);
      b.v.set(nx*3+Math.random()*4-2,ny*3+Math.random()*4,nz*3+Math.random()*4-2);
      b.life=.4+Math.random()*.75;b.size=(.04+Math.random()*.095)*(count>8?1:.53);
      b.tint.setHex(tint).multiplyScalar(.7+Math.random()*.65);
    }

  }
  function mark(x:number,y:number,z:number,nx:number,ny:number,nz:number,size:number){
    object.position.set(x,y,z);
    object.quaternion.setFromUnitVectors(up,normal.set(nx,ny,nz));
    object.rotateZ(Math.random()*6.28);
    object.scale.setScalar(size);object.updateMatrix();
    marks.setMatrixAt(stamp++%160,object.matrix);marks.count=Math.min(stamp,160);
    marks.instanceMatrix.needsUpdate=true;
  }
  const up=new T.Vector3(0,0,1),normal=new T.Vector3();
  function destroy(i:number,emit:boolean){
    if(broken.has(i)||!faces[i])return;
    broken.add(i);pane(i,false);
    const f=faces[i];
    if(!f.glass){
      const offset=f.nz ? .145 : .061;
      mark(f.x+f.nx*offset,f.y,f.z+f.nz*offset,f.nx,0,f.nz,.98);
    }
    if(emit)for(let k=0;k<3;k++){
      const along=(k-1)*f.w*.32;
      debris(f.x+f.nz*along,f.y+(Math.random()-.5)*f.h,f.z+f.nx*along,f.nx,0,f.nz,f.glass?0xafddee:0xbba68e,7);
    }
  }
  function impact(p:T.Vector3,blast:boolean){
    const {x,y,z}=p;
    for(let i=0;i<faces.length;i++)if(!broken.has(i)&&breaks(faces[i],x,y,z,blast))destroy(i,true);
    if(blast)mark(x,y-.235,z,0,1,0,4.6);
    for(const b of boxes){
      const dx=x-b.x,dz=z-b.z;
      const ex=Math.abs(dx)-b.w/2,ez=Math.abs(dz)-b.d/2;
      if(blast){
        if(Math.hypot(Math.max(0,ex),Math.max(0,ez))>4.8)continue;
      }else if(ex>.02||ez>.02||y>b.h+.02||y<0)continue;
      const roof=!blast&&Math.abs(y-b.h)<.02;
      if(!blast&&!roof&&Math.abs(Math.max(ex,ez))>.025)continue;
      const nx=!roof&&ex>ez?Math.sign(dx):0,nz=roof||nx?0:Math.sign(dz);
      const ox=nx ? .066 : 0,oz=nz ? .14 : 0;
      const size=blast?Math.min(3,b.h*.9,b.w*.7,b.d*.7):.24;
      const margin=blast?size*.5:0;
      const px=b.x+(nx?nx*(b.w/2+ox):T.MathUtils.clamp(dx,margin-b.w/2,b.w/2-margin));
      const pz=b.z+(nz?nz*(b.d/2+oz):T.MathUtils.clamp(dz,margin-b.d/2,b.d/2-margin));
      const py=roof?b.h+.075:Math.max(y,margin);
      mark(px,py,pz,nx,+roof,nz,size);
      debris(px,py,pz,nx,+roof,nz,b.h>5?0xc1b39c:0xffae56,blast?16:6);
      if(!blast)return;
    }
  }
  const end=new T.Vector3();
  return {reset,impact,restore(ids:number[]){for(const i of ids)destroy(i,false)},
    shot(a:T.Vector3,b:T.Vector3){
      const before=broken.size;
      if(b.y<0){
        end.lerpVectors(a,b,a.y/(a.y-b.y));end.y=.016;
        mark(end.x,end.y,end.z,0,1,0,.24);debris(end.x,end.y,end.z,0,1,0,0xab916b,5);
        b.copy(end);
      }else impact(b,false);
      return broken.size!==before;
    },
    update(dt:number){
      let alive=0;
      for(let i=0;i<bits.length;i++){
        const bit=bits[i];if(bit.life<=0)continue;
        bit.life-=dt;bit.v.y-=12*dt;bit.p.addScaledVector(bit.v,dt);
        if(bit.p.y<.03){bit.p.y=.03;bit.v.y*=-.32;bit.v.x*=.6;bit.v.z*=.6}
        object.position.copy(bit.p);
        object.rotation.set(bit.life*9,i+bit.life*12,i);
        const s=bit.size*Math.min(1,Math.max(0,bit.life)*5);
        object.scale.set(s,s*.45,s*.21);object.updateMatrix();
        shards.setMatrixAt(alive,object.matrix);
        // Keep per-fragment tint while compacting active transforms.
        shards.setColorAt(alive,bit.tint);
        alive++;
      }
      shards.count=alive;
      if(alive){shards.instanceMatrix.needsUpdate=true;shards.instanceColor!.needsUpdate=true}
    }};
}
