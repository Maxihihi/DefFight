import {Routes} from './routes';
import {nearby,travel,type Layout} from '../shared/traversal';
import {landing} from '../shared/damage';
import * as T from 'three';
import { WEAPONS,spawn } from '../shared/world';
export const weapons = Object.values(WEAPONS).map((w,i)=>({name:w.name,damage:w.damage,interval:w.cooldown/1000,magazine:w.ammo,reload:w.reload/1000,range:w.range,type:['Sturmgewehr','Schwer','Präzision','MP','Maschinengewehr','Pistole'][i]}));
export interface Fighter { grounded?:boolean;climbing?:number; id:string;name:string;team:number;x:number;y:number;z:number;yaw:number;pitch:number;hp:number;kills:number;deaths:number;respawnAt:number;ammo:number;weapon:number;reloadAt:number;lastShot:number;lastGrenade:number;vy:number; }
export {spawn};
export function fighter(id:string,name:string,team:number,index=0):Fighter { return {id,name,team,...spawn(team,index),yaw:team?Math.PI:0,pitch:0,hp:100,kills:0,deaths:0,respawnAt:0,ammo:30,weapon:1,reloadAt:0,lastShot:-8,lastGrenade:-8,vy:0}; }
export function blocked(x:number,y:number,z:number,boxes:T.Box3[]) { return boxes.some(b=>x>b.min.x-.4&&x<b.max.x+.4&&z>b.min.z-.4&&z<b.max.z+.4&&y-.2>b.min.y&&y-1.7<b.max.y); }
export function move(p:Fighter,dx:number,dz:number,boxes:T.Box3[]) { const x=T.MathUtils.clamp(p.x+dx,-38,38),z=T.MathUtils.clamp(p.z+dz,-38,38);if(!blocked(x,p.y,p.z,boxes))p.x=x;if(!blocked(p.x,p.y,z,boxes))p.z=z; }
export function visible(a:T.Vector3,b:T.Vector3,boxes:T.Box3[]) { const d=a.distanceTo(b),ray=new T.Ray(a,b.clone().sub(a).normalize()),hit=new T.Vector3();return !boxes.some(box=>ray.intersectBox(box,hit)&&hit.distanceTo(a)<d); }
export class Training {
  players:Fighter[]=[]; score=[0,0]; time=0; duration=180; finished=false;
  grenades:{owner:Fighter,at:number,point:T.Vector3}[]=[];
  onGrenade:(from:T.Vector3,to:T.Vector3,team:number)=>void=()=>{};
  onExplosion:(point:T.Vector3)=>void=()=>{};
  onShot:(from:T.Vector3,to:T.Vector3,team:number)=>void=()=>{};
  onHit:(victim:Fighter,killer:Fighter)=>void=()=>{};
  zones=[
    {label:'A',name:'Westtor',x:-11,z:7},
    {label:'B',name:'Radar',x:0,z:0},
    {label:'C',name:'Osttor',x:11,z:-7}
  ].map(z=>({...z,owner:-1,value:0,contested:false}));
  drain=0;
  capture(dt:number){
    for(const z of this.zones){
      const count=[0,0];
      for(const p of this.players)if(p.hp>0&&Math.hypot(p.x-z.x,p.z-z.z)<=3.3)count[p.team]++;
      z.contested=!!(count[0]&&count[1]);
      if(z.contested||!count[0]&&!count[1])continue;
      const side=count[0]?1:-1;
      z.value=T.MathUtils.clamp(z.value+side*dt*Math.min(2,Math.max(...count))*.25,-1,1);
      if(z.owner===0&&z.value<=0||z.owner===1&&z.value>=0)z.owner=-1;
      if(Math.abs(z.value)===1)z.owner=z.value>0?0:1;
    }
    this.drain+=dt;
    while(this.drain>=2){
      this.drain-=2;
      const lead=this.zones.reduce((n,z)=>n+(z.owner===0?1:z.owner===1?-1:0),0);
      const team=lead>0?1:0;
      this.score[team]=Math.max(0,this.score[team]-Math.abs(lead));
    }
  }
  point(killer:Fighter){
    if(this.conquest)this.score[1-killer.team]=Math.max(0,this.score[1-killer.team]-1);
    else this.score[killer.team]++;
  }
  private routes:Routes;
  private patrol(p:Fighter,x:number,z:number,dt:number){
    const [nx,nz]=this.routes.next(p.x,p.z,x,z);
    const dx=nx-p.x,dz=nz-p.z,d=Math.hypot(dx,dz);
    if(d<.08)return;
    const speed=Math.min(d,dt*4.8)/d;
    p.yaw=Math.atan2(-dx,-dz);
    move(p,dx*speed,dz*speed,this.boxes);
  }
  advance(p:Fighter,dt:number,assigned?:number){
    const i=Number(p.id.slice(4));
    const slot=p.team?i-7:i;
    let lane=assigned??i%3;
    const home=this.zones[lane];
    // Leave defenders behind and send the rest to contested or hostile sectors.
    if(this.time>12&&home.owner===p.team&&!home.contested&&slot%2){
      const priority=this.zones.filter(z=>z.owner!==p.team||z.contested);
      if(priority.length)lane=this.zones.indexOf(priority[(i+Math.floor(this.time/18))%priority.length]);
    }
    const z=this.zones[lane];
    this.patrol(p,z.x+Math.sin(slot*4)*(p.team?-1.5:1.5),z.z+Math.cos(slot*4)*(p.team?-1.5:1.5),dt);
  }
  private overwatch(p:Fighter,dt:number){
    const layout=this.layout;
    if(!layout||!layout.ladders.length||p.id!==(p.team?'bot-9':'bot-2'))return false;
    const home=p.team?-1:1;
    const l=layout.ladders.find(l=>l.s===home&&l.z*home>0);
    if(!l)return false;
    if(p.climbing||nearby(p,layout)>=0){
      p.vy=travel(p,p.vy,0,0,dt,true,layout);
    }else if(p.y<2){
      if(Math.hypot(l.x-p.x,l.z-p.z)<1.9){
        const scale=Math.min(1,dt*6);
        move(p,(l.x-p.x)*scale,(l.z-p.z)*scale,this.boxes);
      }else this.patrol(p,l.x,l.z,dt);
    }
    else{
      const dx=l.x+Math.sign(l.x)*.58-p.x,dz=l.z-home*4-p.z;
      const speed=Math.min(1,dt*3/Math.max(.01,Math.hypot(dx,dz)));
      p.vy=travel(p,p.vy,dx*speed,dz*speed,dt,false,layout);
    }
    return true;
  }
  constructor(public boxes:T.Box3[],name:string,public conquest=false,private layout?:Layout) {
    this.routes=new Routes(boxes);
    if(conquest){this.score=[100,100];this.duration=300}
 this.players=[fighter('you',name,0),...Array.from({length:15},(_,i)=>fighter(`bot-${i}`,['ECHO','GHOST','AXIOM','NIX','ORBIT','FLUX','ION','VEGA','KITE','RIFT','LYNX','BOLT','ZERO','NOVA','APEX'][i],i<7?0:1,i<7?i+1:i-7))];
    for(let i=1;i<this.players.length;i++){
      const p=this.players[i];p.weapon=1+((i-1)%7)%weapons.length;p.ammo=weapons[p.weapon-1].magazine;
    }
  }
  reload(p:Fighter) { if(!p.reloadAt&&p.ammo<weapons[p.weapon-1].magazine)p.reloadAt=this.time+weapons[p.weapon-1].reload; }
  throwGrenade(p:Fighter,dir:T.Vector3){if(p.hp<=0||p.climbing||this.time-p.lastGrenade<7||this.finished)return false;p.lastGrenade=this.time;const from=new T.Vector3(p.x,p.y,p.z);
    const bounds=this.layout?.solids??this.boxes.map(b=>({x:(b.min.x+b.max.x)/2,z:(b.min.z+b.max.z)/2,y:(b.min.y+b.max.y)/2,
      w:b.max.x-b.min.x,d:b.max.z-b.min.z,h:b.max.y-b.min.y}));
    const flat=dir.clone().setY(0).normalize();
    const to=new T.Vector3(...landing(p.x,p.z,flat.x,flat.z,bounds,p.y));
    this.grenades.push({owner:p,at:this.time+.9,point:to});this.onGrenade(from,to,p.team);return true}
  shoot(p:Fighter,dir:T.Vector3) {
    const w=weapons[p.weapon-1];if(p.hp<=0||p.climbing||p.reloadAt||this.time-p.lastShot<w.interval||this.finished)return false;
    if(p.ammo<=0){this.reload(p);return false}p.lastShot=this.time;p.ammo--;
    const origin=new T.Vector3(p.x,p.y,p.z),ray=new T.Ray(origin,dir),point=new T.Vector3();let distance:number=w.range;let target:Fighter|undefined;
    for(const box of this.boxes)if(ray.intersectBox(box,point))distance=Math.min(distance,point.distanceTo(origin));
    for(const enemy of this.players){if(enemy.id===p.id||enemy.hp<=0)continue;const bounds=new T.Box3(new T.Vector3(enemy.x-.45,enemy.y-1.7,enemy.z-.45),new T.Vector3(enemy.x+.45,enemy.y+.25,enemy.z+.45));if(ray.intersectBox(bounds,point)){const d=point.distanceTo(origin);if(d<distance){distance=d;target=enemy}}}
    this.onShot(origin,origin.clone().addScaledVector(dir,distance),p.team);
    if(target&&target.team!==p.team){target.hp=Math.max(0,target.hp-w.damage);this.onHit(target,p);if(!target.hp){target.deaths++;target.respawnAt=this.time+3;p.kills++;this.point(p);}}
    return true;
  }
  tick(dt:number) {
    if(this.finished)return;this.time+=dt;for(let i=this.grenades.length-1;i>=0;i--){const g=this.grenades[i];if(this.time<g.at)continue;this.onExplosion(g.point);for(const target of this.players){if(target.hp<=0||target.team===g.owner.team)continue;const center=new T.Vector3(target.x,target.y-.8,target.z),dist=center.distanceTo(g.point);if(dist>=6||!visible(g.point,center,this.boxes))continue;target.hp=Math.max(0,target.hp-Math.ceil(110*(1-dist/6)));this.onHit(target,g.owner);if(!target.hp){target.deaths++;target.respawnAt=this.time+3;g.owner.kills++;this.point(g.owner)}}this.grenades.splice(i,1)}if(this.conquest)this.capture(dt);if(this.time>=this.duration||(this.conquest?Math.min(...this.score)<=0:Math.max(...this.score)>=50)){this.finished=true;return}
    for(const p of this.players){if(p.hp<=0){if(this.time>=p.respawnAt){Object.assign(p,spawn(p.team,Math.floor(Math.random()*8)));p.hp=100;p.ammo=weapons[p.weapon-1].magazine;p.reloadAt=0;p.vy=0;p.grounded=true;p.climbing=0;}continue}if(p.reloadAt&&this.time>=p.reloadAt){p.ammo=weapons[p.weapon-1].magazine;p.reloadAt=0}if(p.id==='you')continue;
      const rooftop=this.overwatch(p,dt);
      if(p.climbing)continue;
      if(this.conquest&&!rooftop){
        const lane=(Number(p.id.slice(4))%7)%3;
        this.advance(p,dt,p.team?2-lane:lane);
      }
      const origin=new T.Vector3(p.x,p.y,p.z);const enemies=this.players.filter(e=>e.team!==p.team&&e.hp>0).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z));const target=enemies.find(e=>visible(origin,new T.Vector3(e.x,e.y,e.z),this.boxes));
      if(!target){
        if(!this.conquest&&!rooftop&&enemies.length){
          const flank=Math.floor(this.time/7+Number(p.id.slice(4)))%3;
          const goal=flank===0?this.zones[1]:enemies.find(e=>e.y<3)??this.zones[flank];
          this.patrol(p,Math.round(goal.x/3)*3,Math.round(goal.z/3)*3,dt);
        }
        continue;
      }
      const goal=new T.Vector3(target.x,target.y,target.z),dir=goal.clone().sub(origin);const distance=dir.length();dir.normalize();p.yaw=Math.atan2(-dir.x,-dir.z);p.pitch=Math.asin(dir.y);
      if(!rooftop&&!this.conquest&&distance>12){const before=[p.x,p.z];move(p,dir.x*dt*3.2,dir.z*dt*3.2,this.boxes);if(Math.hypot(p.x-before[0],p.z-before[1])<dt){const side=Math.sin(this.time*.3+Number(p.id.split('-')[1]))>0?1:-1;move(p,-dir.z*dt*3.5*side,dir.x*dt*3.5*side,this.boxes)}}else if(!rooftop&&!this.conquest){const side=Math.sin(this.time+Number(p.id.split('-')[1]));move(p,-dir.z*side*dt,dir.x*side*dt,this.boxes)}
      const range=[26,19,40,20,28,18][p.weapon-1],delay=[.78,1.35,2.1,.52,.7,.84][p.weapon-1];
      if(distance<range&&this.time-p.lastShot>delay+(Number(p.id.slice(4))%4)*.06){dir.x+=(Math.random()-.5)*.084;dir.y+=(Math.random()-.5)*.065;this.shoot(p,dir.normalize())}
    }
  }
}
