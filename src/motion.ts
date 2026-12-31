import * as T from 'three';
import {weapons,type Fighter} from './game';

const {damp,smoothstep,clamp}=T.MathUtils;
const recoil=[1,1.55,1.85,.64,1.18,.92];
export class ViewMotion {
  private last=new T.Vector3();
  private phase=0;
  private gait=0;
  private sprint=0;
  private height=0;
  private tilt=0;
  private yaw=0;
  private change=0;
  private weapon=0;
  private loading=0;
  private throwAge=1;
  private landing=1;
  private inAir=false;
  throwGrenade(){this.throwAge=0}
  get throwing(){return this.throwAge<.42}
  constructor(private gun:T.Group,private hand:T.Group,private magazine:T.Object3D,private drum:T.Object3D){}
  update(camera:T.PerspectiveCamera,p:Fighter,weapon:number,remaining:number,dt:number,time:number,zoom:number,age:number,active:boolean){
    const gun=this.gun;
    const dx=camera.position.x-this.last.x,dz=camera.position.z-this.last.z;
    const distance=Math.hypot(dx,dz);
    const speed=active&&distance<.85?distance/Math.max(.001,dt):0;
    const vertical=clamp((camera.position.y-this.last.y)/Math.max(.001,dt),-9,9);
    this.last.copy(camera.position);
    const turn=camera.rotation.y-this.yaw;
    this.yaw=camera.rotation.y;
    if(!active||p.hp<=0){
      this.gait=this.sprint=this.height=this.tilt=this.loading=this.change=0;
      this.weapon=weapon;
      return 0;
    }
    const grounded=p.grounded??(p.y<1.73);
    if(this.inAir&&grounded)this.landing=0;
    this.inAir=!grounded;
    this.landing+=dt;
    const impact=Math.sin(this.landing*23)*Math.exp(-this.landing*11);
    this.throwAge+=dt;
    const cast=smoothstep(this.throwAge,0,.12)*(1-smoothstep(this.throwAge,.21,.56));
    this.gait=damp(this.gait,grounded?Math.min(speed/5,1):0,11,dt);
    this.sprint=damp(this.sprint,grounded&&age>.22&&remaining<=0?smoothstep(speed,6.6,9.2):0,12,dt);
    this.height=damp(this.height,vertical*.004,grounded?18:9,dt);
    this.tilt=damp(this.tilt,clamp(turn/Math.max(.001,dt),-4,4)*.009,14,dt);
    this.phase+=dt*(8+Math.min(speed,10)*.84)*this.gait;
    if(this.weapon!==weapon){this.change=1;this.weapon=weapon}
    this.change=Math.max(0,this.change-dt*3.1);
    const swap=Math.sin(this.change*Math.PI);
    const progress=clamp(1-remaining/weapons[weapon-1].reload,0,1);
    const envelope=(a:number,b:number,c:number,d:number)=>smoothstep(progress,a,b)*(1-smoothstep(progress,c,d));
    this.loading=damp(this.loading,envelope(0,.18,.77,1),24,dt);
    const reach=envelope(.08,.27,.68,.91),pull=envelope(.26,.46,.54,.7);
    this.hand.position.set(.045*reach-.38*cast,-.14*reach-.32*pull+.32*cast,.19*reach+.06*pull-.43*cast);
    this.hand.rotation.x=.35*cast;
    this.hand.rotation.z=-.22*reach;
    this.magazine.position.y=-.225-.32*pull;
    this.drum.position.y=-.17-.32*pull;
    const hip=1-zoom,sprint=this.sprint*hip;
    const wave=Math.sin(this.phase)*this.gait*hip;
    const bob=Math.cos(this.phase*2)*this.gait*hip;
    const breath=Math.sin(time*2.35)*.004*hip;
    const kick=age>=0&&age<.38?Math.exp(-age*17)*Math.sin(age*32)*1.95*recoil[weapon-1]:0;
    gun.position.set(
      (camera.aspect < .8 ? .16 : .29)*hip+wave*.018+this.tilt*hip-.105*sprint-.14*this.loading,
      T.MathUtils.lerp(-.263,-.222*gun.scale.y,zoom)+bob*.009+breath-this.height*hip-.08*sprint-.14*swap-.15*cast-.065*impact*hip+.12*this.loading,
      -.67+kick*.05+.04*sprint+.035*this.loading
    );
    gun.rotation.set(kick*.062*(1-.65*zoom)-.24*sprint-.33*swap-.19*cast-.08*impact*hip+.15*this.loading+hip*(this.height+bob*.012),
      .145*hip+.55*sprint+.11*this.loading+wave*.018,
      (-.06+this.tilt+wave*.025)*hip-.22*sprint-.86*this.loading-.28*swap);
    return age>=0&&age<.075?(1-age/.075)*recoil[weapon-1]:0;
  }
}

export function animateSoldier(model:T.Group,p:Fighter,dt:number,time:number,online:boolean,now:number){
  const rig=model.userData;
  const dx=p.x-model.position.x,dz=p.z-model.position.z;
  const snap=!rig.ready||Math.hypot(dx,dz)>2;
  const alpha=online&&!snap?1-Math.exp(-dt*23):1;
  model.position.x+=dx*alpha;model.position.z+=dz*alpha;
  model.position.y+=(p.y-1.7-model.position.y)*alpha;
  const delta=p.yaw-model.rotation.y;
  model.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*(snap?1:1-Math.exp(-dt*20));
  rig.ready=p.hp>0;
  if(!rig.ready)return;
  const distance=snap?0:Math.hypot(dx,dz)*alpha;
  const airborne=!(p.grounded??(p.y<=1.75));
  rig.gait=damp(rig.gait,airborne?0:Math.min(1,distance/Math.max(.001,dt*3)),13,dt);
  rig.phase+=distance*2.8;
  const stride=Math.sin(rig.phase)*rig.gait;
  const climbing=p.climbing?Math.sin(time*10):0;
  rig.equipment.visible=!p.climbing;
  for(let i=0;i<2;i++){
    const arm=rig.arms[i];
    arm.rotation.x=damp(arm.rotation.x,p.climbing?1.04+(i?1:-1)*climbing*.58:0,16,dt);
  }
  const side=(dx*Math.cos(p.yaw)-dz*Math.sin(p.yaw))/Math.max(.001,Math.hypot(dx,dz));
  const forward=(-dx*Math.sin(p.yaw)-dz*Math.cos(p.yaw))/Math.max(.001,Math.hypot(dx,dz));
  for(const sign of [-1,1]){
    const leg=sign<0?rig.leftLeg:rig.rightLeg;
    const bend=.06+Math.max(0,sign*Math.cos(rig.phase))*.75*rig.gait;
    leg.rotation.x=damp(leg.rotation.x,p.climbing?.5+sign*climbing*.45:airborne?.45+sign*.35:sign*stride*forward*.63+bend*.48,22,dt);
    leg.rotation.z=damp(leg.rotation.z,sign*(.09+side*stride*.4),18,dt);
    leg.children[0].rotation.x=damp(leg.children[0].rotation.x,p.climbing?-.9-sign*climbing*.55:airborne?-.95:-bend,24,dt);
  }
  const remaining=(p.reloadAt-now)/(online?1000:1);
  const reload=Math.sin(Math.PI*clamp(remaining/weapons[p.weapon-1].reload,0,1));
  const shotAge=time-(rig.shot??-1);
  const recoilPose=shotAge<.3?Math.sin(shotAge*28)*Math.exp(-shotAge*17):0;
  if(rig.airborne&&!airborne)rig.landed=time;
  rig.airborne=airborne;

  rig.stance.rotation.x=damp(rig.stance.rotation.x,p.climbing?0:-.19-.11*rig.gait+.19*Math.exp(-Math.max(0,shotAge)*3)+.21*reload,12,dt);
  rig.head.rotation.set(clamp(p.pitch,-.45,.45)*.38+.09*rig.gait-.2*reload,clamp(Math.sin(delta)*.35,-.28,.28)-stride*.06,.035*stride);
  const land=time-(rig.landed??-1);
  const compression=land<.35?Math.sin(land*17)*Math.exp(-land*10):0;
  rig.torso.position.z=.09*recoilPose;
  rig.torso.position.y=.79+Math.sin(time*2.5+model.id)*.007-.043*Math.abs(stride)-.12*compression;
  rig.torso.rotation.set(-.1*rig.gait+.18*recoilPose-.24*reload-.16*compression+clamp(p.pitch,-.45,.45)*.55,.085*stride,-.04*stride-.21*reload);
}
