import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {detail} from './detail';

// Bake the small fittings into a single draw per assembly.
export function armory(body:T.Object3D,magazine:T.Object3D){
  const finish=new T.MeshStandardMaterial({vertexColors:true,metalness:.61,roughness:.48,
    normalMap:detail('rusty_painted_metal_nor_gl'),normalScale:new T.Vector2(.11,.11)});
  const parts:T.BufferGeometry[]=[];
  function part(g:T.BufferGeometry,x:number,y:number,z:number,tint:number){
    const geometry=g.index?g.toNonIndexed():g;
    const c=new T.Color(tint),n=geometry.attributes.position.count;
    const colors=new T.BufferAttribute(new Float32Array(n*3),3);
    for(let i=0;i<n;i++)colors.setXYZ(i,c.r,c.g,c.b);
    geometry.setAttribute('color',colors);
    parts.push(geometry.translate(x,y,z));
  }
  const dark=0x20272a,steel=0x737973;
  const panel=(x:number,y:number,z:number,w:number,h:number,d:number,c=dark)=>
    part(new RoundedBoxGeometry(w,h,d,1,.004),x,y,z,c);
  function bake(parent:T.Object3D){
    const mesh=new T.Mesh(mergeGeometries(parts),finish);
    parent.add(mesh);parts.length=0;return mesh;
  }
  panel(-.122,.013,-.106,.013,.067,.196);
  panel(-.13,.013,-.106,.006,.034,.17,0x080e11);
  for(let i=0;i<7;i++)panel(-.125,.056,-.292+i*.024,.018,.056,.011,steel);
  for(const z of [-.26,-.016,.303]){
    part(new T.CylinderGeometry(.012,.012,.014,6).rotateZ(Math.PI/2),-.124,-.063,z,steel);
    panel(-.132,-.063,z,.003,.004,.014);
  }
  panel(-.123,-.071,.153,.005,.004,.14,0xb0925a);
  for(const side of [-1,1]){
    panel(side*.088,.102,.017,.024,.016,.59,0x434a4b);
    for(let i=0;i<14;i++){
      panel(side*.088,.112,.29-i*.04,.019,.01,.024,i%4?dark:steel);
    }
    for(const z of [.21,.27,-.11]){
      part(new T.CylinderGeometry(.009,.009,.006,6),side*.062,.102,z,0x949080);
      panel(side*.062,.106,z,.011,.002,.003);
    }
  }
  panel(-.127,-.02,.261,.013,.046,.048,0x181e1c);
  part(new T.CylinderGeometry(.015,.015,.022,18).rotateZ(Math.PI/2),-.14,-.02,.261,steel);
  panel(-.154,-.02,.261,.006,.004,.019,0x111418);
  panel(-.125,.06,-.045,.012,.018,.042,0xe68c47);
  bake(body);
  panel(-.142,.013,-.146,.025,.023,.067,steel);
  panel(-.16,.013,-.146,.028,.034,.027);
  const slider=bake(body);
  for(let i=0;i<4;i++)panel(-.066,0,-.055+i*.037,.009,.255,.014,0x212524);
  panel(0,-.139,0,.15,.029,.166);
  bake(magazine);
  const variants=[0x637166,0xb79562,0x566879,0x464952,0x888163,0x2b3136].map((tint,i)=>{
    const length=[.31,.45,.6,.21,.5,.14][i];
    part(new T.CylinderGeometry(.074,.074,length,16).rotateX(Math.PI/2),0,.017,-.325-length/2,tint);
    for(let j=0;j<Math.ceil(length*22);j++){
      part(new T.CylinderGeometry(.08,.08,.013,16).rotateX(Math.PI/2),0,.017,-.33-j*.042,dark);
    }
    if(i===2){
      part(new T.CylinderGeometry(.098,.098,.47,28).rotateX(Math.PI/2),0,.21,-.055,dark);
      for(const z of [-.24,.15])part(new T.CylinderGeometry(.11,.11,.037,28).rotateX(Math.PI/2),0,.21,z,steel);
    }
    if(i===4)panel(-.08,-.146,.012,.26,.21,.29,0x52533b);
    if(i===5)panel(0,.122,.26,.14,.05,.04,steel);
    panel(-.122,.082,.14,.012,.018,.31,tint);
    return bake(body);
  });
  return (weapon:number,age:number,zoom:number)=>{
    variants.forEach((v,i)=>v.visible=i===weapon-1&&(i!==2||zoom<.5));
    slider.position.z=.094*Math.sin(Math.min(1,Math.max(0,age)*11)*Math.PI);
  };
}
