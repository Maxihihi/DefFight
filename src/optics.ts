import * as T from 'three';
import {detail} from './detail';

// Local to the first-person rig, so the lens coating responds to its angle.
export function optics(sight:T.Group,watch:T.Object3D,gun:T.Group){
  const ring=new T.MeshStandardMaterial({color:0x848582,metalness:.89,roughness:.36});
  const serrations=new T.InstancedMesh(new T.BoxGeometry(.004,.006,.013),ring,80);
  const obj=new T.Object3D();
  for(let i=0;i<80;i++){
    const a=i/80*Math.PI*2;
    obj.rotation.z=a;obj.position.set(-Math.sin(a)*.098,Math.cos(a)*.098,.058);
    obj.updateMatrix();serrations.setMatrixAt(i,obj.matrix);
  }
  sight.add(serrations);
  for(const z of [.054,.069]){
    const trim=new T.Mesh(new T.TorusGeometry(.081,.002,6,40),ring);
    trim.position.z=z;sight.add(trim);
  }
  const coating=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 p;varying float angle;
      void main(){
        p=uv*2.-1.;
        vec4 mv=modelViewMatrix*vec4(position,1.);
        angle=dot(normalMatrix*normal,normalize(-mv.xyz));
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`varying vec2 p;varying float angle;
      void main(){
        float edge=smoothstep(.35,1.,length(p));
        float band=exp(-abs(p.y-.52*p.x-.56+angle*.18)*10.);
        vec3 col=mix(vec3(.015,.14,.17),vec3(.67,.27,.12),band);
        gl_FragColor=vec4(col,.045+.28*edge+.23*band+clamp(1.-angle,0.,.3));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const lens=new T.Mesh(new T.CircleGeometry(.084,48),coating);sight.add(lens);
  const dial=document.createElement('canvas');dial.width=dial.height=256;
  const c=dial.getContext('2d')!,map=new T.CanvasTexture(dial);
  map.colorSpace=T.SRGBColorSpace;
  const clock=new T.Mesh(new T.CircleGeometry(.05,32),new T.MeshBasicMaterial({map}));
  clock.rotation.x=-Math.PI/2;clock.position.y=.018;watch.add(clock);
  let second=-1;
  const metal=new T.MeshStandardMaterial({color:0xcfa45c,metalness:.81,roughness:.29,
    normalMap:detail('rusty_painted_metal_nor_gl'),normalScale:new T.Vector2(.03,.03)});
  const brass=new T.InstancedMesh(new T.CylinderGeometry(.010,.012,.055,12),metal,6);
  brass.frustumCulled=false;gun.add(brass);
  const ages=[10,10,10,10,10,10];
  let cursor=0,last=-1;
  return (time:number,shot:number,seconds:number,dt:number)=>{
    if(last!==shot&&shot>=0&&time-shot<.09)ages[cursor++%6]=0;
    last=shot;
    let count=0;
    ages.forEach((age,i)=>{
      if(age>.42)return;
      ages[i]+=dt;
      obj.position.set(-.14-age*(1.55+i*.12),.065+age*(1.4+i*.16)-6*age*age,-.025+age*.64);
      obj.rotation.set(age*24,age*16,i+age*29);obj.updateMatrix();
      brass.setMatrixAt(count++,obj.matrix);
    });
    brass.count=count;if(count)brass.instanceMatrix.needsUpdate=true;
    if(second===seconds)return;
    second=seconds;
    c.fillStyle='#0c191d';c.fillRect(0,0,256,256);
    c.textAlign='center';c.fillStyle='#ffba61';c.font='bold 23px monospace';c.fillText('DF  /  OPS',128,78);
    c.fillStyle='#d3ffe1';c.font='bold 56px monospace';
    c.fillText(Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'),128,148);
    c.fillStyle='#71c8b3';c.fillRect(55,171,146*(seconds%60)/60,7);map.needsUpdate=true;
  };
}