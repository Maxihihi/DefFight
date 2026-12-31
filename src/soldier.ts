import {detail} from './detail';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import * as T from 'three';

/** Procedural armored infantry model. The same geometry is reused across players. */
const templates=new Map<number,T.Group>();
export function createSoldier(team:number){
  if(!templates.has(team))templates.set(team,build(team));
  const model=templates.get(team)!.clone();
  model.userData.leftLeg=model.getObjectByName('left');
  model.userData.rightLeg=model.getObjectByName('right');
  model.userData.torso=model.getObjectByName('torso');
  model.userData.arms=[model.getObjectByName('arm-1'),model.getObjectByName('arm1')];
  model.userData.equipment=model.getObjectByName('equipment');
  model.userData.gait=model.userData.phase=0;
  return model;
}

function build(team:number){
  const fabric=document.createElement('canvas');
  fabric.width=fabric.height=256;
  const c=fabric.getContext('2d')!;
  const colors=team?['#a4997d','#746754','#504839','#c2ad8d']:['#7c8878','#596557','#394439','#96977c'];
  c.fillStyle=colors[0];c.fillRect(0,0,256,256);
  for(let i=0;i<320;i++){
    c.fillStyle=colors[i%4];
    let x=Math.random()*256,y=Math.random()*256;
    for(let j=0;j<7;j++){
      c.fillRect(x,y,6+Math.random()*12,6);
      x+=Math.random()*12-6;y+=4;
    }
  }
  const map=new T.CanvasTexture(fabric);map.colorSpace=T.SRGBColorSpace;
  const root=new T.Group();
  const cloth=new T.MeshStandardMaterial({map,roughness:.96,normalMap:detail('denim_fabric_nor_gl'),normalScale:new T.Vector2(.45,.45)});
  const armor=new T.MeshStandardMaterial({normalMap:detail('denim_fabric_nor_gl'),normalScale:new T.Vector2(.3,.3),color:team?0x74644a:0x526056,metalness:.08,roughness:.84});
  const dark=new T.MeshStandardMaterial({color:0x303935,metalness:.14,roughness:.83});
  const trim=new T.MeshStandardMaterial({color:team?0xbf472b:0x277baf,metalness:.12,roughness:.8});
  const visor=new T.MeshPhysicalMaterial({color:0x263936,metalness:.35,roughness:.35,clearcoat:.6,clearcoatRoughness:.24});
  const box=(parent:T.Group,w:number,h:number,d:number,x:number,y:number,z:number,mat:T.Material)=>{const m=new T.Mesh(new RoundedBoxGeometry(w,h,d,1,.038),mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m};
  const cylinder=(parent:T.Group,r1:number,r2:number,h:number,x:number,y:number,z:number,mat:T.Material)=>{const m=new T.Mesh(new T.CylinderGeometry(r1,r2,h,10),mat);m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m};
  cylinder(root,.24,.31,.52,0,1.08,0,cloth);
  box(root,.55,.54,.34,0,1.17,0,armor);
  box(root,.5,.33,.11,0,1.24,-.18,cloth);
  for(const x of [-.21,0,.21])box(root,.17,.22,.11,x,1.06,-.242,dark);
  for(const x of [-.27,.27])box(root,.14,.24,.14,x,.83,-.2,armor);
  box(root,.5,.18,.13,0,.89,-.22,dark);
  box(root,.38,.33,.22,0,.67,.2,dark);
  cylinder(root,.15,.13,.28,0,1.58,0,dark);
  cylinder(root,.195,.22,.11,0,1.48,0,cloth);
  for(let i=0;i<4;i++){
    box(root,.38,.026,.025,0,1.05+i*.095,.345,dark);
    box(root,.49,.022,.028,0,1.21+i*.047,-.237,armor);
  }
  const helmet=new T.Mesh(new T.SphereGeometry(.213,20,14),armor);helmet.scale.set(.94,.86,1.06);helmet.position.set(0,1.79,0);helmet.castShadow=true;root.add(helmet);
  box(root,.365,.105,.11,0,1.744,-.184,visor);
  box(root,.305,.125,.11,0,1.637,-.157,dark);
  cylinder(root,.199,.204,.035,0,1.803,0,dark).scale.z=1.13;
  box(root,.13,.082,.05,0,1.852,-.205,dark);
  box(root,.14,.08,.05,0,1.842,.195,cloth);
  box(root,.09,.04,.055,0,1.844,.206,trim);
  
  box(root,.42,.49,.21,0,1.19,.233,cloth);
  for(const side of [-1,1]){
    cylinder(root,.083,.086,.065,side*.192,1.711,.012,dark).rotation.z=Math.PI/2;
    cylinder(root,.058,.06,.02,side*.226,1.711,.012,armor).rotation.z=Math.PI/2;
    box(root,.045,.18,.04,side*.189,1.804,.012,armor).rotation.z=side*.19;
    box(root,.078,.19,.05,side*.135,1.1,-.306,cloth);
    box(root,.05,.04,.048,side*.135,1.145,-.321,dark);
    box(root,.055,.46,.05,side*.155,1.22,.34,dark);
    box(root,.09,.21,.08,side*.174,1.37,-.185,dark);
    const shoulder=new T.Vector3(side*.32,1.355,0);
    const arm=new T.Group();arm.name='arm'+side;arm.position.copy(shoulder);root.add(arm);
    const elbow=new T.Vector3(side*.395,1.067,side>0?-.159:-.314);
    const hand=new T.Vector3(side>0?.146:.083,1.255,side>0?-.348:-.682);
    function link(a:T.Vector3,b:T.Vector3,r:number,mat:T.Material){
      const center=a.clone().lerp(b,.5);
      const part=cylinder(arm,r,r*.86,a.distanceTo(b)+.068,center.x,center.y,center.z,mat);
      part.position.sub(shoulder);
      part.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),a.clone().sub(b).normalize());
    }
    link(shoulder,elbow,.111,cloth);
    link(shoulder.clone().lerp(elbow,.24),shoulder.clone().lerp(elbow,.34),.118,trim);
    link(elbow,hand,.095,cloth);
    box(arm,.145,.145,.162,hand.x,hand.y,hand.z,dark).position.sub(shoulder);
    box(arm,.164,.155,.16,0,0,0,armor);
    box(arm,.152,.124,.16,elbow.x,elbow.y,elbow.z,armor).position.sub(shoulder);
    box(root,.065,.114,.05,side*.17,1.33,.369,armor);
    box(root,.058,.022,.055,side*.17,1.33,.375,trim);
    for(let n=0;n<3;n++)box(root,.04,.025,.018,side*.09,1.65-n*.03,-.218,armor);
    const leg=new T.Group();leg.position.set(side*.17,.76,0);root.add(leg);
    cylinder(leg,.16,.13,.42,0,-.2,0,cloth);
    box(leg,.26,.22,.23,0,-.16,-.04,armor);
    const knee=new T.Group();knee.position.y=-.375;leg.add(knee);
    box(knee,.23,.14,.1,0,-.055,-.13,armor);
    cylinder(knee,.12,.11,.4,0,-.16,.02,cloth);
    box(knee,.22,.22,.29,0,-.306,-.07,dark);
    leg.name=side===-1?'left':'right';
  }
  const weapon=new T.Group();weapon.name="equipment";weapon.position.set(.145,1.357,-.285);root.add(weapon);
  box(weapon,.113,.124,.55,0,0,-.15,dark);
  cylinder(weapon,.045,.045,.45,0,.025,-.53,armor).rotation.x=Math.PI/2;
  box(weapon,.08,.08,.19,0,.13,-.15,trim);
  box(weapon,.095,.2,.11,0,-.104,-.219,dark).rotation.x=.18;
  box(weapon,.106,.13,.25,0,0,.159,dark);
  weapon.children[1].name='tube';
  weapon.children[2].name='optic';
  weapon.children[3].name='magazine';
  box(root,.232,.21,.076,0,1.12,.352,cloth);
  box(root,.25,.058,.1,0,1.204,.354,armor);
  cylinder(root,.012,.014,.43,-.234,1.48,.26,dark);
  box(root,.09,.19,.09,-.23,1.285,.255,dark);
  // Batch fixed parts per material while keeping the two leg pivots independent.
  for(const group of [root,root.getObjectByName('arm1')!,root.getObjectByName('arm-1')!,root.getObjectByName('left')!,root.getObjectByName('right')!]){
    const batches=new Map<T.Material,T.BufferGeometry[]>();
    for(const child of [...group.children]){
      if(!(child instanceof T.Mesh))continue;
      child.updateMatrix();
      if(!batches.has(child.material))batches.set(child.material,[]);
      const geometry=child.geometry.index?child.geometry.toNonIndexed():child.geometry;
      batches.get(child.material)!.push(geometry.applyMatrix4(child.matrix));
      group.remove(child);
    }
    for(const [material,parts] of batches){
      const mesh=new T.Mesh(mergeGeometries(parts),material);
      mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
    }
  }
  const torso=new T.Group();torso.name='torso';torso.position.y=.79;
  for(const child of [...root.children]){
    if(child.name==='left'||child.name==='right')continue;
    child.position.y-=.79;torso.add(child);
  }
  root.add(torso);
  const shade=document.createElement('canvas');
  shade.width=shade.height=64;
  const ctx=shade.getContext('2d')!,fade=ctx.createRadialGradient(32,32,1,32,32,32);
  fade.addColorStop(0,'rgba(12,9,7,.74)');
  fade.addColorStop(.55,'rgba(12,9,7,.3)');
  fade.addColorStop(1,'rgba(12,9,7,0)');
  ctx.fillStyle=fade;ctx.fillRect(0,0,64,64);
  const contact=new T.Mesh(new T.PlaneGeometry(1.55,1.12),new T.MeshBasicMaterial({
    map:new T.CanvasTexture(shade),transparent:true,depthWrite:false
  }));
  contact.rotation.x=-Math.PI/2;contact.position.y=.018;root.add(contact);
  return root;
}
