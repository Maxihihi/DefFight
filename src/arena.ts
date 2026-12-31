import {geometry,shell,opening,sill,lintel} from '../shared/traversal';
import {panels} from '../shared/damage';
import {destruction} from './destruction';
import {escarpment,verge} from './landscape';
import {detail} from './detail';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {depot} from './depot';
import * as T from 'three';
import { ARENA_BOXES as depotBoxes, CANYON_BOXES } from '../shared/world';

/** All visible cover uses the exact boxes consumed by the server simulation. */
let panorama:T.Texture,loaded=false;
export function createArena(scene:T.Scene,quarry=false){
  const ARENA_BOXES=quarry?CANYON_BOXES:depotBoxes;
  scene.background=new T.Color('#7b929c');scene.fog=new T.FogExp2('#b6bcc0',.011);
  const skyUniforms={uTime:{value:0}};
  const sky=new T.Mesh(new T.SphereGeometry(139,48,32),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:skyUniforms,vertexShader:`varying vec3 vWorld;void main(){vec4 w=modelMatrix*vec4(position,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,fragmentShader:`varying vec3 vWorld;uniform float uTime;float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);}void main(){vec3 d=normalize(vWorld-cameraPosition);float h=max(d.y,0.);vec3 col=mix(vec3(.86,.78,.62),vec3(.065,.24,.46),pow(h,.48));float horizon=exp(-abs(d.y)*10.);col+=vec3(.12,.12,.10)*horizon;float cloud=0.;if(d.y>.08){float lo=max(0.,(22.-cameraPosition.y)/d.y),hi=(38.-cameraPosition.y)/d.y;float stepLen=(hi-lo)/8.;for(int i=0;i<8;i++){vec3 q=cameraPosition+d*(lo+(float(i)+.5)*stepLen);float n=noise(q.xz*.035+vec2(uTime*.01,q.y*.11))*.62+noise(q.xz*.08-vec2(uTime*.02,q.y*.19))*.38;float density=smoothstep(.57,.76,n)*smoothstep(20.,27.,q.y)*(1.-smoothstep(34.,39.,q.y));cloud+=density*.38;}}cloud=1.-exp(-cloud);col=mix(col,vec3(1.,.96,.89),cloud*.75);float sun=pow(max(dot(d,normalize(vec3(-.53,.32,-.32))),0.),90.);col+=vec3(1.,.86,.68)*sun*2.4+vec3(6.,4.,2.)*pow(sun,60.);gl_FragColor=vec4(col,1.);}` }));scene.add(sky);
  // A generated city panorama feeds image-based reflections to all PBR metals.
  const envCanvas=document.createElement('canvas');envCanvas.width=1024;envCanvas.height=512;const ec=envCanvas.getContext('2d')!,eg=ec.createLinearGradient(0,0,0,512);eg.addColorStop(0,'#8fa6ab');eg.addColorStop(.42,'#6f8489');eg.addColorStop(.58,'#59696c');eg.addColorStop(1,'#303b3c');ec.fillStyle=eg;ec.fillRect(0,0,1024,512);const glow=ec.createRadialGradient(170,170,8,170,170,150);glow.addColorStop(0,'rgba(255,195,135,.95)');glow.addColorStop(.28,'rgba(245,145,98,.38)');glow.addColorStop(1,'rgba(245,145,98,0)');ec.fillStyle=glow;ec.fillRect(0,20,350,330);for(let i=0;i<42;i++){const x=i*25-5,w=12+(i*19%18),h=72+(i*31%180),y=340-h;ec.fillStyle=i%4===0?'#14242b':'#1b2c33';ec.fillRect(x,y,w,h);for(let wy=y+10;wy<335;wy+=15)for(let wx=x+3;wx<x+w-2;wx+=7)if((i*7+wy+wx)%5<2){ec.fillStyle=(i+wy)%3===0?'rgba(255,174,112,.75)':'rgba(98,192,214,.55)';ec.fillRect(wx,wy,3,5)}}ec.fillStyle='rgba(78,213,231,.7)';ec.fillRect(0,332,1024,3);ec.fillStyle='rgba(255,162,100,.42)';ec.fillRect(0,349,1024,2);const envTexture=new T.CanvasTexture(envCanvas);envTexture.mapping=T.EquirectangularReflectionMapping;envTexture.colorSpace=T.SRGBColorSpace;scene.environment=envTexture;scene.environmentIntensity=.75;
  const layout=geometry(ARENA_BOXES);
  const obstacles=layout.solids.map(b=>new T.Box3(new T.Vector3(b.x-b.w/2,b.y-b.h/2,b.z-b.d/2),new T.Vector3(b.x+b.w/2,b.y+b.h/2,b.z+b.d/2)));
  function illuminate(hdr:T.Texture){
    hdr.mapping=T.EquirectangularReflectionMapping;
    scene.background=scene.environment=hdr;
    scene.backgroundIntensity=.85;
    scene.environmentIntensity=.39;
    sky.visible=false;
    envTexture.dispose();
  }
  panorama??=new HDRLoader().load('/materials/industrial_sunset_02_puresky_2k.hdr',tex=>{panorama=tex;loaded=true});
  if(loaded)illuminate(panorama);
  let seed=7351;
  const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
  const concrete=new T.MeshStandardMaterial({map:detail('concrete_slab_wall_02_diff'),normalMap:detail('concrete_slab_wall_02_nor_gl'),roughness:.93});
  const dark=new T.MeshStandardMaterial({color:0x68716b,roughness:.82,metalness:.18});
  const steel=new T.MeshStandardMaterial({color:0xa8afa8,roughness:.52,metalness:.55});
  const cyan=new T.MeshStandardMaterial({color:0x6a9696,roughness:.82});
  const coral=new T.MeshStandardMaterial({color:0xb88669,roughness:.82});
  const lime=new T.MeshStandardMaterial({color:0xc5ad6e,roughness:.72});
  const {skyline,walls}=depot(scene,rand,ARENA_BOXES,quarry);
  const fixture=new T.MeshStandardMaterial({color:0xfff5dc,emissive:0xffe6bf,emissiveIntensity:2});
  const geo=new T.BoxGeometry(1,1,1);
  function box(x:number,y:number,z:number,w:number,h:number,d:number,mat:T.Material,cast=true){const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.scale.set(w,h,d);m.castShadow=cast;m.receiveShadow=true;scene.add(m);return m}
  scene.add(new T.HemisphereLight(0xd1e4ff,0x988978,.89));
  scene.add(new T.AmbientLight(0xe2e4de,.12));
  const sun=new T.DirectionalLight(0xffce96,5.25);sun.position.set(-53,32,-32);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-48,right:48,top:48,bottom:-48,near:1,far:130});sun.shadow.radius=2;sun.shadow.normalBias=.024;sun.shadow.bias=-.0002;scene.add(sun);
  const rim=new T.DirectionalLight(0xabcfff,.86);rim.position.set(30,16,30);scene.add(rim);
  box(0,-.4,0,84,.8,84,dark,false);
  for(const z of [-38.5,38.5]){box(0,.1,z,79,.16,.12,z<0?coral:cyan,false);for(let i=-10;i<=10;i++)box(i*4,1.2,z+Math.sign(z)*1.5,4,2.4,.8,concrete);for(let x=-36;x<=36;x+=8)box(x,1.2,z+Math.sign(z)*1.04,3.8,1.45,.08,dark,false)}
  for(const x of [-40,40]){for(let i=-38;i<=38;i+=4)box(x,1.2,i,.8,2.4,4,concrete);box(x,2.45,0,.9,.09,80,steel,false)}
  // Inlaid lane markings and team spawn pads.
  for(const z of [-30,30]){const color=z<0?coral:cyan;for(const dx of [-6.5,6.5])box(dx,.04,z,.12,.02,7,color,false);for(const dz of [-3.5,3.5])box(0,.04,z+dz,13,.02,.12,color,false);for(let i=-2;i<=2;i++)box(i*2,.03,z,1,.02,.13,color,false)}
  for(let i=0;i<ARENA_BOXES.length;i++){
    const b=ARENA_BOXES[i],accent=b.z<0?coral:cyan;
    if(b.h<=5)box(b.x,b.y,b.z,b.w,b.h,b.d,walls[i]);
    else{
      for(const part of shell(b))box(part.x,part.y,part.z,part.w,part.h,part.d,concrete);
      // Window mullions and recessed lintels are instanced with the steelwork.
      for(const f of panels([b])){
        if(!f.glass)continue;
        const x=f.x+f.nx*.06,z=f.z+f.nz*.15;
        box(x,f.y,z,.055,f.h,.055,dark,false);
        for(const y of [f.y-f.h*.5,f.y+f.h*.5,f.y+f.h*.26])
          box(x,y,z,f.nx?.11:f.w+.12,.056,f.nx?f.w+.12:.11,steel,false);
      }
      box(b.x,.012,b.z,b.w,.024,b.d,concrete,false);
      for(const side of [-1,1]){
        const wall=b.z+side*(b.d/2-.36);
        box(b.x,.24,wall,b.w-.7,.45,.08,dark,false);
        for(let k=-2;k<=2;k++)box(b.x+k*1.6,b.h*.48,wall,.11,b.h*.95,.19,steel);
        for(const y of [2.28,2.44,2.6])box(b.x,y,wall-side*.11,b.w-.76,.085,.09,y===2.44?lime:dark);
        box(b.x,3.05,wall-side*.15,2.4,.08,.23,fixture,false);
        box(b.x,.03,b.z+side*1.44,b.w-.6,.012,.08,lime,false);
        for(let k=-6;k<=6;k++){
          box(b.x+k*.58,.031,b.z+side*1.67,.11,.015,.32,lime,false).rotation.y=.52;
        }
      }
      for(const s of [-1,1]){
        const x=b.x+s*(b.w/2-.16);
        for(const y of [sill,lintel])box(x,y,b.z,.49,.075,opening+.2,lime);
        for(const k of [-1,1])box(x,(sill+lintel)/2,b.z+k*opening/2,.45,lintel-sill,.09,dark);
        for(const k of [-1,1]){
          const column=b.x+k*(b.w*.5-.38);
          box(column,1.08,b.z+s*2.15,.22,2.16,.22,lime);
          for(let n=0;n<6;n++)box(column,.21+n*.32,b.z+s*2.15,.24,.14,.24,dark,false);
        }
        box(b.x,b.h-.41,b.z+s*b.d*.32,b.w-.3,.2,.26,dark);
        box(b.x,b.h-.535,b.z+s*b.d*.32,3.8,.05,.18,fixture,false);
        box(b.x,b.h*.46,b.z+s*(b.d/2-.34),b.w-.5,.19,.07,lime,false);
        box(b.x+s*b.w*.35,b.h+.18,b.z,.23,.36,b.d*.95,steel);
      }
    }
    box(b.x,b.y+b.h/2-.2,b.z,b.w+.08,.28,b.d+.08,dark);
    box(b.x,b.y+b.h/2+.03,b.z,b.w+.12,.07,b.d+.12,b.h>5?concrete:steel,false);
    for(const sx of [-1,1]){
      if(b.h>5){
        for(const sz of [-1,1])box(b.x+sx*(b.w/2-.23),b.y,b.z+sz*(b.d/2-.2),.46,b.h,.48,dark);
      }else{
        box(b.x+sx*(b.w/2-.3),b.y,b.z,.45,b.h,b.d+.1,dark);
        box(b.x+sx*(b.w/2+.015),b.y,b.z,.03,.13,b.d-.6,steel,false);
      }
    }
    for(const sz of [-1,1]){
      const face=b.z+sz*(b.d/2+.04);
      if(b.h>5){
        for(let row=0;row<3;row++){
          const y=b.h*(1-(row+.77)/3);
          box(b.x,y,face+sz*.12,b.w-.86,.085,.25,steel);
        }
      }else{
        for(let k=0;k<4;k++){
          const latch=b.x+(k-1.5)*(b.w-.95)/4;
          box(latch,b.h*.48,face+sz*.1,.057,b.h-.57,.07,steel);
          for(const y of [.36,b.h-.43])box(latch,y,face+sz*.13,.15,.13,.09,dark,false);
        }
      }
      box(b.x,b.y,face,b.w-.9,Math.max(.5,b.h-.8),.07,walls[i]);
      for(let j=0;j<Math.floor(b.w/2);j++){const x=b.x-b.w/2+1+j*2;box(x,b.y,face+sz*.05,.045,b.h-.8,.03,steel,false)}
      box(b.x,b.h-.8,face+sz*.05,b.w-1,.12,.08,accent,false);
      if(b.h>5){box(b.x,2.1,face+sz*.06,2.5,3.5,.1,concrete);box(b.x,3.9,face+sz*.13,2.5,.08,.08,steel,false)}
    }
    if(b.h>5){box(b.x,b.h+.3,b.z,b.w*.6,.5,b.d*.65,dark);for(let j=0;j<4;j++)box(b.x-2+j*1.3,b.h+.58,b.z,.5,.08,b.d*.5,steel,false)}
  }
  const ladderPaint=new T.MeshStandardMaterial({color:0xffb020,emissive:0x623200,roughness:.65});
  // Roof safety rails, service ladders and ribbed roller doors.
  for(const b of ARENA_BOXES){
    if(b.h<=5)continue;
    for(const side of [-1,1]){
      const z=b.z+side*(b.d/2-.16);
      for(const h of [.48,.93]){
        box(b.x-Math.sign(b.x)*b.w*.11,b.h+h,z,b.w*.78,.045,.045,steel,false);
        box(b.x+Math.sign(b.x)*b.w*.45,b.h+h,z,b.w*.10,.045,.045,steel,false);
      }
      for(let x=.1;x<b.w;x+=1.35)if(Math.abs(x-b.w*(b.x>0?.84:.16))>.55)box(b.x-b.w/2+x,b.h+.47,z,.05,.95,.05,dark,false);
      const front=z+side*.37;
      for(let i=0;i<18;i++)box(b.x,.45+i*.19,front,2.42,.16,.06,steel,false);
      for(const x of [-1.25,1.25])box(b.x+x,1.98,front,.12,3.76,.14,dark);
      const ladder=b.x+Math.sign(b.x)*b.w*.34;
      for(const x of [-.32,.32])box(ladder+x,b.h*.5+.5,front,.09,b.h+1,.09,ladderPaint,false);
      for(let y=.4;y<b.h+.8;y+=.34)box(ladder,y,front,.64,.05,.065,ladderPaint,false);
    }
  }
  // Sagging utility cables between rooftop service masts.
  if(!quarry)for(const side of [-1,1]){
    for(const end of [-1,1]){
      const x=end*14,z=side*18;
      const roof=end===side?10:6;
      box(x,roof+1.6,z,.13,3.2,.13,dark);
      box(x,roof+3,z,.12,.1,2.4,steel);
    }
    for(const offset of [-.9,0,.9]){
      const path=new T.QuadraticBezierCurve3(
        new T.Vector3(-14,11-2*side,side*18+offset),
        new T.Vector3(0,4+offset,side*18+offset),
        new T.Vector3(14,11+2*side,side*18+offset));
      scene.add(new T.Mesh(new T.TubeGeometry(path,24,.029,5,false),dark));
    }
  }
  // Shallow debris adds scale and wear without changing the server collision map.
  const rubbleMat=new T.MeshStandardMaterial({color:0x858780,roughness:1}),rubble=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),rubbleMat,260),rubbleDummy=new T.Object3D();for(let i=0;i<260;i++){const b=ARENA_BOXES[i%ARENA_BOXES.length],side=i%4,offset=.9+rand()*2.5;rubbleDummy.position.set(b.x+(side<2?(side?1:-1)*(b.w/2+offset):(rand()-.5)*b.w),.055,b.z+(side>=2?(side===2?-1:1)*(b.d/2+offset):(rand()-.5)*b.d));rubbleDummy.rotation.set(rand()*2,rand()*6,rand()*2);rubbleDummy.scale.set(.07+rand()*.16,.04+rand()*.09,.07+rand()*.18);rubbleDummy.updateMatrix();rubble.setMatrixAt(i,rubbleDummy.matrix)}rubble.receiveShadow=true;scene.add(rubble);
  // Rooftop HVAC and service hardware add a readable industrial scale to the skyline.
  const hvac=new T.MeshStandardMaterial({normalMap:detail("rusty_painted_metal_nor_gl"),color:0x707a76,metalness:.68,roughness:.48}),ventGeo=new T.CylinderGeometry(.14,.18,.62,12),ventRing=new T.TorusGeometry(.16,.035,6,16);for(let i=0;i<ARENA_BOXES.length;i++){const b=ARENA_BOXES[i];if(b.h<7)continue;const roofY=b.y+b.h/2+.92,unit=new T.Mesh(new T.BoxGeometry(Math.max(1.4,b.w*.23),.58,Math.max(1.2,b.d*.25)),hvac);unit.position.set(b.x+(i%2?1:-1)*b.w*.2,roofY,b.z+(i%3-1)*b.d*.18);unit.castShadow=true;scene.add(unit);for(let j=0;j<5;j++){const fin=new T.Mesh(new T.BoxGeometry(.045,.36,.72),steel);fin.position.set(unit.position.x-.42+j*.21,roofY,unit.position.z);scene.add(fin)}const vent=new T.Mesh(ventGeo,dark);vent.position.set(unit.position.x+.8,roofY+.18,unit.position.z-.2);vent.castShadow=true;scene.add(vent);const collar=new T.Mesh(ventRing,steel);collar.rotation.x=Math.PI/2;collar.position.set(vent.position.x,roofY+.43,vent.position.z);scene.add(collar);const pipe=new T.Mesh(new T.CylinderGeometry(.07,.07,Math.max(1,b.h*.18),10),hvac);pipe.position.set(unit.position.x-.8,roofY+.22,unit.position.z+.3);pipe.castShadow=true;scene.add(pipe)}
  // Steel truss anchored on the perimeter walls
  const ochre=new T.MeshStandardMaterial({color:0xb67532,roughness:.72});
  if(!quarry){
  for(const x of [-39.9,39.9]){
    for(const z of [-1,1])box(x,7,z,.45,10,.45,ochre);
    box(x,12,0,.8,.55,3,ochre);
  }
  for(const z of [-1,1]){
    for(const y of [12,14])box(0,y,z,81,.24,.24,ochre);
    for(let i=0;i<32;i++)box(-38.75+2.5*i,13,z,.16,3.2,.16,ochre).rotation.z=(i%2?1:-1)*.896;
  }
  box(0,12,0,4,.32,2.5,dark);box(0,11,0,.38,2,.38,steel);
  }
  // Suspended radar assembly marks the central objective without blocking movement.
  const reactor=new T.Group();reactor.position.set(0,10,0);scene.add(reactor);
  const core=new T.Mesh(new T.CylinderGeometry(.6,.9,2,12),steel);core.castShadow=true;reactor.add(core);
  for(const s of [-1,1]){const beam=new T.Mesh(new T.BoxGeometry(3.6,.18,.18),dark);beam.position.set(0,s*.65,0);reactor.add(beam)}
  const dish=new T.Mesh(new T.SphereGeometry(1.8,24,12,0,Math.PI*2,0,Math.PI*.35),steel);dish.rotation.x=Math.PI/2;dish.position.y=.2;dish.castShadow=true;reactor.add(dish);
  const beacon=new T.Mesh(new T.SphereGeometry(.18,8,6),new T.MeshStandardMaterial({color:0xffae60,emissive:0xff672d,emissiveIntensity:1}));beacon.position.y=4.3;reactor.add(beacon);
  const pool=new T.Mesh(new T.RingGeometry(3.2,3.32,64),lime);pool.rotation.x=-Math.PI/2;pool.position.y=.035;scene.add(pool);
  const coreLight=new T.PointLight(0xffa05d,2,8,2);coreLight.position.set(0,14.3,0);scene.add(coreLight);
  // Distant city, outside the playable boundary.
  const buildings=new T.InstancedMesh(geo,skyline,60),dummy=new T.Object3D();
  for(let i=0;i<60;i++){
    const angle=i/60*Math.PI*2,r=72+(i%4)*9,h=13+rand()*30;
    dummy.position.set(Math.sin(angle)*r,h/2-2,Math.cos(angle)*r);
    dummy.scale.set(9+rand()*7,h,10);dummy.rotation.y=angle;
    dummy.updateMatrix();buildings.setMatrixAt(i,dummy.matrix);
    buildings.setColorAt(i,new T.Color().setScalar(.55+rand()*.45));
  }
  scene.add(buildings);
  function sign(text:string,x:number,y:number,z:number,rotation=0){const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=256;const ctx=canvas.getContext('2d')!;ctx.fillStyle='#45524d';ctx.fillRect(0,0,1024,256);ctx.fillStyle='#e2bc73';ctx.fillRect(30,35,7,186);ctx.font='bold 80px Arial';ctx.fillText(text,70,130);ctx.fillStyle='#a7c3ca';ctx.font='24px monospace';ctx.fillText('FORWARD OPERATIONS  /  SECTOR 07',75,195);const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;const m=new T.Mesh(new T.PlaneGeometry(10,2.5),new T.MeshBasicMaterial({map:tex}));m.position.set(x,y,z);m.rotation.y=rotation;scene.add(m)}
  for(const [i,b] of ARENA_BOXES.entries())if(b.h>5){
    for(const s of [-1,1]){
      const old=scene.children.length;
      sign('HALL   /   0'+(i+1),b.x,1.56,b.z+s*(b.d/2-.49),s>0?Math.PI:0);
      scene.children[old].scale.setScalar(.32);
    }
  }
  if(!quarry){sign('FORWARD DEPOT',-18,7.3,-8.93);sign('RADAR / 07',18,7.3,8.93,Math.PI);}
  else{
    scene.fog=new T.FogExp2('#e1b695',.009);
    buildings.visible=reactor.visible=coreLight.visible=false;
    sun.position.set(42,29,25);sun.color.setHex(0xffd3a2);
    sign('QUARRY  12',19,5.25,10.43,Math.PI);
    sign('QUARRY  12',-19,5.25,-10.43);
    escarpment(scene,rand);
    for(const side of [-1,1]){
      const x=side*16,z=side*14;
      for(const dx of [-1,1])for(const dz of [-1,1])box(x+dx,12,z+dz,.15,10,.15,ochre);
      for(let level=0;level<5;level++){
        const y=8+level*2;
        for(const d of [-1,1]){
          box(x,y,z+d,.11,2.85,.11,steel).rotation.z=d*.785;
          box(x+d,y,z,.11,2.85,.11,steel).rotation.x=d*.785;
        }
      }
      box(x,17,z,3,.3,3,dark);
      box(x,19,z,.22,4,.22,ochre);
    }
  }
  const waterMat=new T.MeshStandardMaterial({color:0x16465b,metalness:.42,roughness:.24,emissive:0x06212e,emissiveIntensity:.22}),waterUniform={uTime:{value:0}};waterMat.onBeforeCompile=(s)=>{s.uniforms.uTime=waterUniform.uTime;s.vertexShader='uniform float uTime;\n'+s.vertexShader;s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','\n#include <begin_vertex>\nvec2 wp=position.xy;float a=wp.x*.17+uTime*1.15;float b=wp.y*.29-uTime*.82;transformed.y+=sin(a)*.16+sin(b)*.09;transformed.x+=cos(a)*.035;transformed.z+=cos(b)*.025;');};
  const stripGeo=new T.PlaneGeometry(110,13,120,18);for(const [x,z,rot] of [[0,-48,0],[0,48,0],[-48,0,Math.PI/2],[48,0,Math.PI/2]] as number[][]){const water=new T.Mesh(stripGeo,waterMat);water.rotation.x=-Math.PI/2;water.rotation.z=rot;water.position.set(x,-.15,z);water.receiveShadow=true;scene.add(water)}
  const positions=new Float32Array(360*3),seeds=new Float32Array(360);for(let i=0;i<360;i++){positions[i*3]=Math.sin(i*12.98)*37;positions[i*3+1]=1+(i*7%170)/10;positions[i*3+2]=Math.cos(i*8.13)*37;seeds[i]=rand()*6.28}const particles=new T.BufferGeometry();particles.setAttribute('position',new T.BufferAttribute(positions,3));particles.setAttribute('aSeed',new T.BufferAttribute(seeds,1));const particleUniform={uTime:{value:0}};const motes=new T.Points(particles,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:particleUniform,vertexShader:'attribute float aSeed;uniform float uTime;varying float vAlpha;void main(){vec3 p=position;p.y=mod(p.y+uTime*(.16+fract(aSeed)*.12),19.)+1.;p.x+=sin(uTime*.4+aSeed)*.35;vAlpha=.35+.35*sin(uTime*1.7+aSeed);vec4 mv=modelViewMatrix*vec4(p,1.);gl_PointSize=clamp(1.1*(40./-mv.z),1.,4.);gl_Position=projectionMatrix*mv;}',fragmentShader:'varying float vAlpha;void main(){float r=length(gl_PointCoord-.5);if(r>.5)discard;gl_FragColor=vec4(.95,.76,.49,(1.-smoothstep(.15,.5,r))*vAlpha);}'}));scene.add(motes);
  verge(scene,ARENA_BOXES,quarry,rand);
  // Batch static boxes, preserving material and shadow settings.
  const groups=new Map<string,T.Mesh[]>();
  for(const mesh of scene.children){
    if(!(mesh instanceof T.Mesh)||mesh instanceof T.InstancedMesh||mesh.geometry!==geo)continue;
    const key=mesh.material.uuid+mesh.castShadow;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key)!.push(mesh);
  }
  for(const meshes of groups.values()){
    if(meshes.length<2)continue;
    const batch=new T.InstancedMesh(geo,meshes[0].material,meshes.length);
    batch.castShadow=meshes[0].castShadow;batch.receiveShadow=true;
    meshes.forEach((mesh,i)=>{mesh.updateMatrix();batch.setMatrixAt(i,mesh.matrix);scene.remove(mesh)});
    scene.add(batch);
  }
  // Wind-driven smoke over the distant warehouses.
  const smokeCanvas=document.createElement('canvas');
  smokeCanvas.width=smokeCanvas.height=128;
  const smokeCtx=smokeCanvas.getContext('2d')!;
  for(let i=0;i<95;i++){
    const a=rand()*6.28,r=rand()*39,x=64+Math.sin(a)*r,y=64+Math.cos(a)*r;
    const g=smokeCtx.createRadialGradient(x,y,0,x,y,23);
    g.addColorStop(0,'#ffffff38');g.addColorStop(1,'#ffffff00');
    smokeCtx.fillStyle=g;smokeCtx.fillRect(x-23,y-23,46,46);
  }
  const smokeMap=new T.CanvasTexture(smokeCanvas);
  const plume=Array.from({length:42},(_,i)=>{
    const sprite=new T.Sprite(new T.SpriteMaterial({map:smokeMap,depthWrite:false,color:i%3?0x494541:0x81796f}));
    scene.add(sprite);return sprite;
  });
  return {sun,layout,damage:destruction(scene,ARENA_BOXES),obstacles,scene,boxes:ARENA_BOXES,update(time:number,dust=true){
    if(sky.visible&&loaded)illuminate(panorama);
    motes.visible=dust;
    plume.forEach((s,i)=>{
      s.visible=dust;if(!dust)return;
      const t=(time*.054+(i%14)/14)%1,j=Math.floor(i/14);
      s.position.set([-21,32,-35][j]+t*t*23+Math.sin(i*15+t*6)*1.6,2+32*t,[-53,51,48][j]);
      s.scale.setScalar(6+t*23);
      s.material.rotation=t*2+i;
      s.material.opacity=.62*(1-t)*Math.min(1,t*20);
    });
    skyUniforms.uTime.value=time;waterUniform.uTime.value=time;particleUniform.uTime.value=time;reactor.rotation.y=time*.12;coreLight.intensity=1.2+Math.sin(time*2)*.7}};
}
