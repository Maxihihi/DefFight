import {WEAPONS} from './world';
export const drops=[
  [0,25],[10,12],[-10,1],[22,4],[9,23],[-26,10]
].flatMap(([x,z],i)=>[1,-1].map(s=>({x:x*s,z:z*s,med:i%2===0})));

export class Supplies {
  ready=drops.map(()=>0);
  collect(p:{hp:number,x:number,y:number,z:number,ammo:number,weapon:number,reloadAt:number},now:number){
    if(p.hp<=0||p.y>2.45)return;
    for(let i=0;i<drops.length;i++){
      const d=drops[i];
      if(now<this.ready[i]||(p.x-d.x)**2+(p.z-d.z)**2>1.55**2)continue;
      if(d.med){
        if(p.hp>=100)continue;
        p.hp=Math.min(100,p.hp+40);
      }else{
        const max=WEAPONS[p.weapon as keyof typeof WEAPONS].ammo;
        if(p.ammo>=max)continue;
        p.ammo=max;p.reloadAt=0;
      }
      this.ready[i]=now+20000;
      return d.med?'Medkit':'Magazin voll';
    }
  }
}
