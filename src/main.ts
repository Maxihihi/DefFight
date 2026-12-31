import {optics} from './optics';
import {travel,nearby} from '../shared/traversal';
import {CANYON_BOXES} from '../shared/world';
import {preview,compass} from './navigation';
import {SMAAPass} from 'three/addons/postprocessing/SMAAPass.js';
import {finish as addShading} from './finish';
import {armory} from './armory';
import {loot} from './loot';
import {options} from './options';
import {detail} from './detail';
import {ViewMotion,animateSoldier} from './motion';
import {bindings} from './bindings';
import {hitEffects} from './hits';
import {touchControls} from './touch';
import {sectors} from './sectors';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import * as T from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { AfterimagePass } from 'three/addons/postprocessing/AfterimagePass.js';
import './style.css';
import { createArena } from './arena';
import { Training, weapons, type Fighter } from './game';
import { AudioEffects } from './audio';
import { LobbyConnection } from './network';
import { createSoldier } from './soldier';
import { ExplosionEffects } from './explosions';
const el=(id:string)=>document.getElementById(id)!;
const scene=new T.Scene();scene.background=new T.Color('#081626');scene.fog=new T.Fog('#081626',70,145);
const camera=new T.PerspectiveCamera(75,innerWidth/innerHeight,.1,180);camera.rotation.order='YXZ';
let renderer:T.WebGLRenderer;try{renderer=new T.WebGLRenderer({antialias:true});}catch(error){el('status').textContent='WebGL ist nicht verfügbar. Bitte Hardwarebeschleunigung aktivieren und einen aktuellen Desktopbrowser nutzen.';throw error;}renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.89;document.body.append(renderer.domElement);const composer=new EffectComposer(renderer);composer.addPass(new RenderPass(scene,camera));const shading=addShading(composer,camera);const bloom=new UnrealBloomPass(new T.Vector2(innerWidth,innerHeight),.16,.34,1.45);composer.addPass(bloom);const motionBlur=new AfterimagePass();motionBlur.uniforms['damp'].value=0;composer.addPass(motionBlur);composer.addPass(new OutputPass());const aa=new SMAAPass();composer.addPass(aa);let blurReset=true;
const mapSelect=el('battlefield') as HTMLSelectElement;
const pickups=loot(scene);
const refreshPreview=preview(mapSelect),bearing=compass();
const maps=new Map<string,ReturnType<typeof createArena>>();
function selectArena(name:string){
  mapSelect.value=name;refreshPreview();
  localStorage.setItem('df.arena',name);
  for(const entry of maps.values())scene.remove(entry.scene);
  if(!maps.has(name))maps.set(name,createArena(new T.Scene(),name==='quarry'));
  const entry=maps.get(name)!;
  entry.damage.reset();scene.add(entry.scene);
  pickups.reset();
  const title=name==='quarry'?'QUARRY 12':'FORWARD DEPOT';
  document.querySelector('.map-label strong')!.textContent=title;
  document.querySelector('.build-tag')!.textContent='1.9 / '+title;
  return entry;
}
let arena=selectArena(localStorage.getItem('df.arena')==='quarry'?'quarry':'depot');
mapSelect.onchange=()=>{
  if(started)status('Karte für die nächste Runde ausgewählt.');
  else arena=selectArena(mapSelect.value);
};
const audio=new AudioEffects(),network=new LobbyConnection(),explosions=new ExplosionEffects(scene);scene.add(camera);let grenadePending=false;
let training=new Training(arena.obstacles,'YOU'),players=training.players,me=players[0],mode:'training'|'online'='training',active=false,started=false,time=0,netTime=0,netTick=0,fire=false,weapon=1,lastVisualShot=-1,hitFlash=0,damageFlash=0,fps=0,code='';
const hits=hitEffects(scene,()=>video.blood);
const drawSectors=sectors(scene,training);
const playlist=el('playlist') as HTMLSelectElement;
playlist.onchange=()=>{
  document.querySelector('.hero-copy')!.innerHTML=playlist.value==='flags'?'Erobere zwei der drei Flaggen und halte die Mehrheit.<br>Jeder Ausfall kostet dein Team ein Ticket.':'Spiele mit deinem Team um 50 Punkte.<br>Jeder Abschuss bringt einen Punkt.';
};
const keys=new Set<string>(),clock=new T.Clock();
const gun=new T.Group();camera.add(gun);gun.position.set(.35,-.32,-.7);
function gunPart(w:number,h:number,d:number,x:number,y:number,z:number,color:number,glow=false){const m=new T.Mesh(new RoundedBoxGeometry(w,h,d,2,.014),glow?new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({color,metalness:.58,roughness:.64,normalMap:detail('rusty_painted_metal_nor_gl'),normalScale:new T.Vector2(.16,.16)}));m.position.set(x,y,z);gun.add(m);return m}
const gunBody=gunPart(.24,.2,.65,0,0,0,0x727d74);gunPart(.11,.26,.18,0,-.21,.13,0x39443e);const gunBarrel=gunPart(.115,.115,.39,0,.015,-.48,0x48534f);const scope=gunPart(.13,.11,.26,0,.19,-.06,0x4c5751);scope.visible=false;const strip=gunPart(.18,.016,.28,0,.11,-.19,0xadb7ac);gunPart(.34,.075,.18,0,.02,.36,0x313935);gunPart(.2,.17,.28,0,-.17,.4,0x454d44);gunPart(.23,.075,.34,0,.14,-.27,0x4c554d);gunPart(.05,.05,.22,-.12,.06,-.29,0x191f1e);gunPart(.05,.05,.22,.12,.06,-.29,0x191f1e);gunPart(.18,.07,.07,0,.01,-.72,0x111817);const sleeve=new T.MeshStandardMaterial({color:0x555f69,normalMap:detail('denim_fabric_nor_gl'),roughness:.9}),glove=new T.MeshStandardMaterial({color:0x212a38,normalMap:detail('denim_fabric_nor_gl'),roughness:.77});function limb(a:T.Vector3,b:T.Vector3,r:number,mat:T.Material){const d=b.clone().sub(a),m=new T.Mesh(new T.CylinderGeometry(r*.85,r,d.length(),10),mat);m.position.copy(a).add(b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());gun.add(m);return m}limb(new T.Vector3(.55,-.58,.65),new T.Vector3(.12,-.2,.12),.12,sleeve);const forearm=limb(new T.Vector3(-.48,-.58,.4),new T.Vector3(-.13,-.1,-.28),.11,sleeve);gunPart(.16,.12,.23,.09,-.16,.06,0x242b29);const palm=gunPart(.18,.11,.24,-.12,-.08,-.32,0x242b29);const muzzle=new T.PointLight(0xffc58a,0,5);muzzle.position.set(0,0,-.72);gun.add(muzzle);

gun.scale.setScalar(.78);
gun.position.x=.29;
const metal=new T.MeshStandardMaterial({color:0x303433,metalness:.64,roughness:.43});
const finish=gunBody.material as T.MeshStandardMaterial;
finish.map=detail('rusty_painted_metal_diff');
finish.normalScale.setScalar(.56);
finish.metalness=.57;finish.roughness=.46;
finish.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
    vec3 patina=texture2D(map,vMapUv).rgb;
    float grain=texture2D(map,vMapUv*vec2(4.,13.)).g;
    float rim=1.-smoothstep(.0,.035,min(min(vMapUv.x,1.-vMapUv.x),min(vMapUv.y,1.-vMapUv.y)));
    diffuseColor.rgb*=.33+1.55*dot(patina,vec3(.3,.6,.1))+.72*grain;
    float scratch=smoothstep(.41,.6,texture2D(map,vMapUv*vec2(1.8,46.)).r);
    diffuseColor.rgb+=rim*(.04+.23*grain)+scratch*.034;`);
};
const sight=new T.Group();
gun.add(sight);
sight.position.set(0,.222,.035);
const hood=new T.Mesh(new T.CylinderGeometry(.087,.087,.125,32,1,true),metal);
hood.rotation.x=Math.PI/2;metal.side=T.DoubleSide;sight.add(hood);
for(const [x,y,z,r,h] of [[0,.104,0,.033,.036],[-.105,0,0,.032,.04],[.105,0,0,.032,.04]]){
  const dial=new T.Mesh(new T.CylinderGeometry(r,r,h,18),metal);
  dial.position.set(x,y,z);if(x)dial.rotation.z=Math.PI/2;sight.add(dial);
}
for(const z of [-.186,.026,.275]){
  const pin=new T.Mesh(new T.CylinderGeometry(.013,.013,.012,12),metal);
  pin.rotation.z=Math.PI/2;pin.position.set(-.121,-.04,z);gunBody.add(pin);
}
const label=document.createElement('canvas');
label.width=512;label.height=128;
const ink=label.getContext('2d')!;
ink.fillStyle='#cec8b6';ink.font='bold 43px monospace';
ink.fillText('DF  //  SERIES 04',12,50);
ink.font='26px monospace';ink.fillText('NO. 007318    •    DEPOT',12,95);
const plate=new T.Mesh(new T.PlaneGeometry(.17,.043),new T.MeshStandardMaterial({
  map:new T.CanvasTexture(label),transparent:true,depthWrite:false,opacity:.8
}));
plate.position.set(-.121,-.043,.152);plate.rotation.y=-Math.PI/2;gunBody.add(plate);
for(const z of [-.062,.062]){
  const ring=new T.Mesh(new T.TorusGeometry(.087,.012,8,36),metal);
  ring.position.z=z;sight.add(ring);
}

const dot=new T.Mesh(new T.CircleGeometry(.004,12),new T.MeshBasicMaterial({color:0xff4624}));
dot.position.z=.006;sight.add(dot);
gunPart(.115,.065,.17,0,.129,.03,0x353931);
for(let i=0;i<13;i++)gunPart(.11,.018,.021,0,.12,.305-i*.037,0x343936);
for(let i=0;i<6;i++)gunPart(.012,.036,.025,-.122,.038,.26-i*.036,0x252928);
const handStart=gun.children.length;
for(let i=0;i<4;i++){
 const pad=gunPart(.044,.067,.041,-.189,-.054,-.39+i*.05,0x244766);
 pad.rotation.z=.32;
 gunPart(.006,.013,.032,-.214,-.054,-.39+i*.05,0x161e25);
}
for(let i=0;i<4;i++){
  const finger=new T.Mesh(new RoundedBoxGeometry(.068,.11,.048,2,.023),glove);
  finger.position.set(-.164,-.045,-.39+i*.05);finger.rotation.z=.32;gun.add(finger);
}
limb(new T.Vector3(-.25,-.265,-.05),new T.Vector3(-.21,-.202,-.14),.115,glove);
const watch=new T.Mesh(new T.CylinderGeometry(.064,.064,.03,24),metal);
watch.position.set(-.262,-.14,-.095);watch.rotation.x=.45;gun.add(watch);
const dial=new T.Mesh(new T.CylinderGeometry(.051,.051,.032,24),new T.MeshStandardMaterial({color:0x315047,roughness:.18}));
dial.position.copy(watch.position);dial.rotation.copy(watch.rotation);gun.add(dial);
for(let i=0;i<12;i++){
  const a=i*Math.PI/6;
  gunPart(.006,.007,.006,-.262+.043*Math.sin(a),-.122-.019*Math.cos(a),-.087+.039*Math.cos(a),0xeeeece);
}
const instrument=optics(sight,watch,gun);
const climbers=[-1,1].map(side=>{
  const arm=new T.Group();
  const cuff=new T.Mesh(new T.CylinderGeometry(.062,.085,.54,14),sleeve);
  cuff.position.set(0,-.215,.13);cuff.rotation.x=-.57;arm.add(cuff);
  const fist=new T.Mesh(new RoundedBoxGeometry(.136,.102,.107,2,.032),glove);
  arm.add(fist);
  for(let i=0;i<4;i++){
    const knuckle=new T.Mesh(new RoundedBoxGeometry(.03,.063,.078,2,.013),glove);
    knuckle.position.set((i-1.5)*.032,.041,-.027);arm.add(knuckle);
  }
  arm.position.x=side*.205;camera.add(arm);return arm;
});
const hand=new T.Group();
hand.add(forearm,palm,...gun.children.slice(handStart));gun.add(hand);
const mag=gunPart(.13,.29,.15,0,-.225,-.12,0x353b39);
const fittings=armory(gunBody,mag);
mag.rotation.x=.14;
const models=new Map<string,T.Group>();
function loadout(model:T.Group,id:number){
  if(model.userData.loadout===id)return;
  model.userData.loadout=id;
  const gear=model.userData.equipment as T.Group;
  const tube=gear.getObjectByName('tube')!,optic=gear.getObjectByName('optic')!,magazine=gear.getObjectByName('magazine')!;
  const length=[1,1.12,1.7,.58,1.32,.36][id-1];
  tube.scale.set(id===2?1.55:1,length,id===2?1.55:1);
  tube.position.z=-.34-length*.19;
  optic.visible=id!==6;
  optic.scale.setScalar(id===3?1.58:.75);
  magazine.scale.set(id===5?2.35:1,id===4?1.4:1,id===5?1.85:1);
  gear.scale.z=id===6 ? .58 : 1;
}
function robot(team:number){const g=createSoldier(team);scene.add(g);return g}
const beams=Array.from({length:48},()=>{
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(6),3));
  const line=new T.Line(geometry,new T.LineBasicMaterial({transparent:true,depthWrite:false}));
  line.visible=false;line.frustumCulled=false;scene.add(line);
  return {line,life:0};
});
let nextBeam=0;
function tracer(a:T.Vector3,b:T.Vector3,team:number){
  if(arena.damage.shot(a,b))audio.play('glass',1,camera.position.distanceTo(b));
  const beam=beams[nextBeam++%beams.length],line=beam.line;
  const pos=line.geometry.attributes.position;
  pos.setXYZ(0,a.x,a.y,a.z);pos.setXYZ(1,b.x,b.y,b.z);pos.needsUpdate=true;
  line.material.color.setHex(team?0xd9906f:0xa4c5c3);
  beam.life=.12;line.visible=true;
}
function showThrow(from:T.Vector3,to:T.Vector3){
  if(active&&Math.hypot(me.x-from.x,me.y-from.y,me.z-from.z)<.65)motion.throwGrenade();
  explosions.throw(from,to);
}
function configureTraining(){training.onShot=(from,to,team)=>{tracer(from,to,team);
  const shooter=players.find(p=>p.x===from.x&&p.z===from.z&&p.team===team);
  const model=shooter&&models.get(shooter.id);
  if(model)model.userData.shot=time;
  const distance=from.distanceTo(camera.position);if(distance>1)audio.play('shot',shooter?.weapon||1,distance)};training.onGrenade=showThrow;training.onExplosion=point=>{arena.damage.impact(point,true);explosions.explode(point);if(point.distanceTo(camera.position)<30)audio.play('explosion')};training.onHit=(victim,killer)=>{hits.hit(victim,victim.id===me.id);if(victim.id==='you'){damageFlash=.35;audio.play(victim.hp?'hit':'death')}if(killer.id==='you'){hitFlash=.2;audio.play('hit')}}}configureTraining();
function status(s:string){el('status').textContent=s}network.onStatus=status;network.onFailure=()=>{document.exitPointerLock?.();setActive(false);started=false;el('menu').style.display='';};
network.onMessage=data=>{if(data.type==='shot'&&Array.isArray(data.from)&&Array.isArray(data.to)){const from=new T.Vector3().fromArray(data.from),to=new T.Vector3().fromArray(data.to);tracer(from,to,data.team);const shooter=models.get(data.id);if(shooter)shooter.userData.shot=time;if(data.id!==me.id&&from.distanceTo(camera.position)<25)audio.play('shot',players.find(p=>p.id===data.id)?.weapon||1,from.distanceTo(camera.position));}if(data.type==='grenade'&&Array.isArray(data.from)&&Array.isArray(data.to))showThrow(new T.Vector3().fromArray(data.from),new T.Vector3().fromArray(data.to));if(data.type==='explosion'&&Array.isArray(data.point)){const point=new T.Vector3().fromArray(data.point);arena.damage.impact(point,true);explosions.explode(point);if(point.distanceTo(camera.position)<30)audio.play('explosion')}if(data.type==='pickup')pickups.notify(data.item);if(data.type==='welcome'){if(Array.isArray(data.damage))arena.damage.restore(data.damage);me={...me,id:data.id};code=data.code;status(`PRIVATE LOBBY · ${code}`)}if(data.type==='state'){const previous=me;if(data.loot)pickups.supply.ready=data.loot;
  if(active)for(const p of data.players as Fighter[]){
    const old=players.find(other=>other.id===p.id);
    if(old&&old.hp>p.hp)hits.hit(p,p.id===me.id);
  }
  players=data.players;const own=players.find(p=>p.id===me.id);if(own){if(!netTime||previous.hp<=0&&own.hp>0)camera.rotation.y=own.yaw;me=own;if(me.hp<previous.hp)damageFlash=.35;}netTime=data.now;training.score=data.score;}if(data.type==='error'){status(data.message??'Serverfehler');network.onFailure();}};
let zoom=0,aim=false;
let tapFire=false,tapJump=false,tapReload=false;
const touch=touchControls({
  press(code){
    if(code==='Space')tapJump=true;
    if(code==='KeyR'&&mode==='online')tapReload=true;
    press(code);
  },release:code=>keys.delete(code),
  look(dx,dy){camera.rotation.y-=dx*(1-zoom*.55);camera.rotation.x=T.MathUtils.clamp(camera.rotation.x-dy*(1-zoom*.55),-1.45,1.45)},
  fire(held){fire=held;if(held)tapFire=true},
  pause(){setActive(false)},
  next(){const code='Digit'+(weapon%weapons.length+1);press(code);keys.delete(code)}
});
function lock(){audio.enable().catch(()=>{});if(touch.enabled){setActive(true,true);return}const failed=()=>{el('menu').style.display='';el('resume').hidden=false;status('Verbunden. FORTSETZEN klicken, um die Maussteuerung zu aktivieren.');};try{renderer.domElement.requestPointerLock()?.catch(failed);}catch{failed();}}
el('play').addEventListener('click',()=>{network.close();explosions.reset();arena=selectArena(mapSelect.value);mode='training';training=new Training(arena.obstacles,(el('player-name') as HTMLInputElement)?.value.trim().slice(0,20)||'YOU',playlist.value==='flags',arena.layout);configureTraining();players=training.players;me=players[0];weapon=1;camera.rotation.set(0,0,0);started=true;status(training.conquest?'EROBERUNG · 100 TICKETS':'TRAINING · FIRST TO 50');lock()});el('resume')?.addEventListener('click',lock);
async function join(create:boolean){try{code=create?await network.create(mapSelect.value==='quarry'):(el('lobby-code') as HTMLInputElement).value.trim().toUpperCase();if(!code){status('Bitte Lobby-Code eingeben.');return}explosions.reset();arena=selectArena(code.startsWith('Q')?'quarry':'depot');mode='online';netTime=0;weapon=1;camera.rotation.set(0,0,0);training.conquest=false;started=true;players=[];network.connect(code,(el('player-name') as HTMLInputElement).value.trim()||'PILOT');(el('lobby-code') as HTMLInputElement).value=code;status(`Verbinde mit ${code} …`);lock()}catch(e){status((e as Error).message)}}el('create-lobby')?.addEventListener('click',()=>join(true));el('join-lobby')?.addEventListener('click',()=>join(false));
document.addEventListener('pointerlockchange',()=>setActive(document.pointerLockElement===renderer.domElement));
function setActive(on:boolean,mobile=false){
  const wasActive=active;active=on;tapFire=tapJump=tapReload=false;touch.show(on&&mobile);grenadePending=false;
if(active&&!wasActive){
  blurReset=true;
  slots.forEach((slot,i)=>slot.textContent=(mobile?i+1:keyLabel('Digit'+(i+1)))+'  '+weapons[i].name);
}el('menu').style.display=active?'none':'';keys.clear();fire=aim=false;if(!active)network.send({type:'input',forward:0,strafe:0,fire:false,jump:false,sprint:false,yaw:camera.rotation.y,pitch:camera.rotation.x,weapon})}
document.addEventListener('mousemove',e=>{if(active&&document.pointerLockElement){camera.rotation.y-=e.movementX*.002*(1-zoom*.55);camera.rotation.x=T.MathUtils.clamp(camera.rotation.x-e.movementY*.002*(1-zoom*.55),-1.45,1.45)}});
const keyLabel=bindings(press,code=>{
  keys.delete(code);
  if(code==='Mouse0')fire=false;
  if(code==='Mouse2')aim=false;
},()=>active);
document.addEventListener('keydown',e=>{if(active&&e.code==='Escape')setActive(false)});
function press(code:string){
  if(!active)return;
  if(code==='Space')tapJump=true;
  if(code==='Mouse0'){fire=true;tapFire=true;return}
  if(code==='Mouse2'){aim=true;return}
  if(code==='AimToggle'){aim=!aim;return}
  if(code==='KeyG'&&!keys.has('KeyG')){if(mode==='training')training.throwGrenade(me,camera.getWorldDirection(new T.Vector3()));else grenadePending=true}keys.add(code);if(!active)return;if(/^Digit[1-6]$/.test(code)){weapon=Number(code.slice(-1));audio.play('reload');if(mode==='training'&&weapon!==me.weapon){me.weapon=weapon;me.ammo=0;me.reloadAt=training.time+weapons[weapon-1].reload}}if(code==='KeyR'&&mode==='training'){training.reload(me);audio.play('reload')}}window.addEventListener('blur',()=>{keys.clear();aim=fire=false});
const video=options(graphics);
let fast=false,deadline=0,frameCount=0,sampleTime=0;
function graphics(){
  const ratio=Math.min(devicePixelRatio,1.5,2200/Math.max(innerWidth,innerHeight))*video.scale;
  renderer.setPixelRatio(ratio);
  renderer.shadowMap.enabled=!!video.shadow;
  bloom.enabled=!!video.bloom;
  motionBlur.enabled=!!video.blur;
  aa.enabled=!!video.ao;
  fast=!video.blur&&!video.bloom&&!video.ao;
  composer.setPixelRatio(fast ? .25 : ratio);
  deadline=0;blurReset=true;
}
graphics();
el('volume')?.addEventListener('input',e=>audio.volume=Number((e.target as HTMLInputElement).value)/100);
function updateHud(){el('hud').style.display=active?'':'none';el('cross').style.display=active?'':'none';el('resume').hidden=!started;const remaining=Math.max(0,Math.ceil(training.duration-training.time)),w=weapons[Math.max(0,weapon-1)],reload=mode==='training'?me.reloadAt>training.time:me.reloadAt>netTime;el('hud').innerHTML=`<div class="hud-top"><div class="team-score cyan">BLAU <b>${training.score[0]}</b></div><div class="match-clock">${mode==='training'?`${Math.floor(remaining/60)}:${String(remaining%60).padStart(2,'0')}`:code}<small>${mode==='training'?(training.conquest?'EROBERUNG · TICKETS':'TRAINING · 8 VS 8'):'PRIVATE LOBBY'}</small></div><div class="team-score pink"><b>${training.score[1]}</b> ROT</div></div><div class="hud-bottom"><div class="health"><small>GESUNDHEIT</small><strong>${me.hp}</strong><div class="health-bar"><i style="width:${me.hp}%"></i></div></div><div class="ammo"><small>${w.name} / ${w.type}</small><strong>${reload?'RELOAD':me.ammo}<em> / ${w.magazine}</em></strong><span><i id="hints"></i></span></div></div><div class="fps">${Math.round(fps)} FPS</div>`;el('hints').textContent=keyLabel('Mouse2')+' ZIELEN · '+keyLabel('KeyR')+' LADEN · '+keyLabel('KeyG')+' GRANATE';
el('cross').classList.toggle('hit',hitFlash>0);document.body.style.setProperty('--damage',String(damageFlash));const respawn=el('respawn');respawn.hidden=false;respawn.style.display=me.hp<=0||training.finished&&mode==='training'?'grid':'none';respawn.textContent=training.finished&&mode==='training'?`ROUND COMPLETE · ${training.score[0]===training.score[1]?'UNENTSCHIEDEN':training.score[0]>training.score[1]?'BLAU GEWINNT':'ROT GEWINNT'} · Menü für neue Runde`:`WIEDEREINSTIEG IN ${Math.max(1,Math.ceil(mode==='training'?me.respawnAt-training.time:(me.respawnAt-netTime)/1000))}`;const board=el('leaderboard');board.hidden=false;board.style.display=keys.has('Tab')?'block':'none';board.replaceChildren();if(keys.has('Tab')){const title=document.createElement('h2');title.textContent='ARENA RANKING';board.append(title);players.slice().sort((a,b)=>b.kills-a.kills).forEach((p,i)=>{const row=document.createElement('div');row.className='rank-row';row.textContent=`${i+1}   ${p.name}   ${p.team?'ROT':'BLAU'}   ${p.kills} K / ${p.deaths} D`;board.append(row)})}}
let statsRequest=0;
el('stats')?.addEventListener('click',async()=>{const dialog=el('stats-panel') as HTMLDialogElement;const content=el('stats-content');const request=++statsRequest;content.textContent='Lade Rangliste …';dialog.showModal();try{const response=await fetch(new URL('/api/leaderboard',network.base));if(!response.ok)throw new Error();const data=await response.json();if(request!==statsRequest)return;if(!Array.isArray(data.players))throw new Error();content.replaceChildren();if(!data.players.length){content.textContent='Noch keine gespeicherten Online-Eliminierungen. Spiele eine private Lobby.';return;}data.players.slice(0,50).forEach((p:any,i:number)=>{const row=document.createElement('div');row.className='rank-row';row.textContent=`${i+1}  ${String(p.name)}  ·  ${Number(p.kills)||0} K / ${Number(p.deaths)||0} D`;content.append(row)});}catch{content.textContent='Die Online-Rangliste ist gerade nicht erreichbar. Im Offline-Training ist die aktuelle Rundenrangliste über Tab verfügbar.'}});
el('stats-close')?.addEventListener('click',()=>{statsRequest++;(el('stats-panel') as HTMLDialogElement).close()});
const viewTarget=new T.Vector3();
const rack=document.createElement('div');rack.id='rack';document.body.append(rack);
const slots=weapons.map((w,i)=>{
  const item=document.createElement('button');
  item.textContent=keyLabel('Digit'+(i+1))+'  '+w.name;
  item.onpointerdown=e=>{e.preventDefault();if(active){press('Digit'+(i+1));keys.delete('Digit'+(i+1))}};
  rack.append(item);return item;
});
const drum=new T.Mesh(new T.CylinderGeometry(.13,.13,.16,22),metal);
drum.rotation.z=Math.PI/2;drum.position.set(0,-.17,-.1);gun.add(drum);
const motion=new ViewMotion(gun,hand,mag,drum);
let displayed=0;
function equip(){
  rack.hidden=!active;
  if(displayed===weapon)return;
  displayed=weapon;
  slots.forEach((item,i)=>item.setAttribute('aria-pressed',String(i===weapon-1)));
  drum.visible=weapon===5;mag.visible=weapon!==5&&weapon!==6;
  gun.scale.set(.78,.78,[.78,.85,.96,.62,.92,.48][weapon-1]);
  (gunBody.material as T.MeshStandardMaterial).color.setHex([0x727d74,0x775745,0x455353,0x303a46,0x696345,0x414145][weapon-1]);
}
let hudTimer=0;
function frame(){
  requestAnimationFrame(frame);
  const now=performance.now();
  if(video.limit){
    if(now<deadline-1)return;
    const period=1000/video.limit;
    deadline=deadline<now-period?now+period:deadline+period;
  }
  const elapsed=clock.getDelta(),dt=Math.min(elapsed,.05);
  time+=dt;
  frameCount++;sampleTime+=elapsed;
  if(sampleTime>=.5){fps=frameCount/sampleTime;frameCount=sampleTime=0}
  hitFlash=Math.max(0,hitFlash-dt);damageFlash=Math.max(0,damageFlash-dt);if(active&&started){const forward=Number(keys.has('KeyW'))-Number(keys.has('KeyS'))+touch.forward,strafe=Number(keys.has('KeyD'))-Number(keys.has('KeyA'))+touch.strafe;if(mode==='training'){training.tick(dt);
  for(const player of players){
    const item=pickups.supply.collect(player,training.time*1000,player===me?keys.has("KeyE"):player.hp<70);
    if(item&&player===me)pickups.notify(item);
  }if(me.hp>0&&!training.finished){const direction=new T.Vector3(strafe,0,-forward).clampLength(0,1).applyAxisAngle(new T.Vector3(0,1,0),camera.rotation.y).multiplyScalar(((keys.has('ShiftLeft')||touch.sprint)?10:6)*dt);me.vy=travel(me,me.vy,direction.x,direction.z,dt,tapJump,arena.layout);if((tapFire||fire)&&training.shoot(me,camera.getWorldDirection(new T.Vector3()))){lastVisualShot=time;audio.play('shot',weapon)}}tapFire=tapJump=false}else {netTick+=dt;if(netTick>=.05){netTick%=.05;network.send({type:'input',forward,strafe,use:keys.has("KeyE"),jump:tapJump||keys.has('Space'),sprint:(keys.has('ShiftLeft')||touch.sprint),yaw:camera.rotation.y,pitch:camera.rotation.x,fire:fire||tapFire,weapon,reload:tapReload||keys.has('KeyR'),grenade:grenadePending});grenadePending=false;tapFire=tapJump=tapReload=false;}if(fire&&!me.climbing&&me.hp>0&&me.ammo>0&&time-lastVisualShot>weapons[weapon-1].interval){lastVisualShot=time;audio.play('shot',weapon)}}if(mode==='training'||Math.hypot(me.x-camera.position.x,me.z-camera.position.z)>2.5)camera.position.set(me.x,me.y,me.z);
else camera.position.lerp(viewTarget.set(me.x,me.y,me.z),1-Math.exp(-dt*30));}else if(!started){camera.position.set(Math.sin(time*.046+.42)*35,12,Math.cos(time*.046+.42)*35);camera.lookAt(0,4,0)}
for(const p of players){if(p.id===me.id)continue;let model=models.get(p.id);if(!model){model=robot(p.team);models.set(p.id,model)}model.visible=p.hp>0&&Math.hypot(p.x-camera.position.x,p.y-camera.position.y,p.z-camera.position.z)>.68;loadout(model,p.weapon);animateSoldier(model,p,dt,time,mode==='online',mode==='online'?netTime:training.time);}for(const [id,m]of models)if(!players.some(p=>p.id===id)){m.visible=false;}
for(const beam of beams)if(beam.line.visible){
    beam.life-=dt;beam.line.visible=beam.life>0;
    beam.line.material.opacity=Math.max(0,beam.life/.12);
  }
  equip();gun.visible=active&&me.hp>0&&!me.climbing;
  for(const arm of climbers){
    arm.visible=active&&!!me.climbing&&me.hp>0;
    if(arm.visible){
      const phase=time*10+(arm.position.x<0?0:Math.PI);
      arm.position.y=-.095+.18*Math.sin(phase);
      arm.position.z=-.42+.075*Math.cos(phase);
      arm.rotation.z=arm.position.x*.5;
    }
  }
  const targetZoom=active&&!me.climbing&&!motion.throwing&&aim&&me.hp>0&&me.reloadAt<=(mode==='training'?training.time:netTime)?1:0;
  if(me.hp<=0)aim=false;
  dot.visible=zoom<.05&&!targetZoom;
  zoom=T.MathUtils.damp(zoom,targetZoom,18,dt);
  if(Math.abs(zoom-targetZoom)<.001)zoom=targetZoom;
  const fov=T.MathUtils.lerp(video.fov,Math.min(video.fov-8,75-[26,23,48,20,24,17][weapon-1]),zoom);
  if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
  const remaining=mode==='training'?me.reloadAt-training.time:(me.reloadAt-netTime)/1000;
  const kick=motion.update(camera,me,weapon,remaining,dt,time,zoom,time-lastVisualShot,active);
  document.body.classList.toggle('aiming',zoom>.65);
  document.body.classList.toggle('scoped',zoom>.85&&weapon===3);
  instrument(time,lastVisualShot,mode==='training'?Math.max(0,Math.ceil(training.duration-training.time)):Math.floor(time),dt);
  fittings(weapon,time-lastVisualShot,zoom);
  gunBody.scale.set(weapon===2?1.4:1,weapon===2?1.2:1,weapon===3?1.3:1);gunBarrel.scale.set(weapon===2?1.6:1,weapon===2?1.6:1,weapon===3?1.9:1);gunBarrel.position.z=weapon===3?-.58:-.42;scope.visible=weapon===3&&zoom<.5;sight.visible=!scope.visible&&(weapon!==6||zoom>.4);if(weapon===3&&zoom>.85)gun.visible=false;muzzle.color.setHex(0xffb77d);muzzle.intensity=kick*3;(strip.material as T.MeshStandardMaterial).color.setHex(0xa6afa4);drawSectors(training,camera.rotation.y,active,time,arena.boxes,pickups.supply.ready);
  bearing(active&&!!video.compass&&zoom<.6,me,camera.rotation.y,training);
  arena.update(time,!!video.dust);
  const world=arena.scene;
  scene.background=world.background;scene.environment=world.environment;
  scene.backgroundIntensity=world.backgroundIntensity;scene.environmentIntensity=world.environmentIntensity;
  scene.fog=world.fog;
  const windowNear=me.y<2.6&&arena.boxes.some(b=>b.h>5&&Math.abs(me.z-b.z)<1.42&&Math.abs(Math.abs(me.x-b.x)-b.w/2)<1.65);
  const jumpButton=touch.enabled?'Sprung':keyLabel('Space');
  pickups.update(mode==='training'?training.time*1000:netTime,time,active,me,keys.has("KeyE"),dt,keyLabel("KeyE"),
    me.climbing?'Aufstieg …':nearby(me,arena.layout)>=0?jumpButton+' · Leiter hoch':windowNear?jumpButton+' · Durchs Fenster':'');
  arena.damage.update(dt);explosions.update(dt,renderer.domElement.height*.5*camera.projectionMatrix.elements[5]);hits.update(dt,active);motionBlur.uniforms['damp'].value=blurReset||zoom>.01 ? 0 : (active ? .18 : 0);blurReset=false;hudTimer+=dt;if(hudTimer>.1){updateHud();hudTimer=0}shading(!!video.ao,arena.boxes===CANYON_BOXES,arena.sun.position,video.scale>1);if(fast)renderer.render(scene,camera);else composer.render()}frame();addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);composer.setSize(innerWidth,innerHeight);graphics()});
