import {WEAPONS} from './world';
export const drops=[
  [0,25],[10,12],[-10,1],[22,4],[9,23],[-26,10]
].flatMap(([x,z],i)=>[1,-1].map(s=>({x:x*s,z:z*s,med:i%2===0})));

export const openTime=650;
type Person={hp:number,x:number,y:number,z:number,ammo:number,weapon:number,reloadAt:number};
export class Supplies {
  private opening=new WeakMap<Person,{index:number,start:number}>();
  nearby(p:Person,now:number){
    return p.hp>0&&p.y<2.45?drops.findIndex((d,i)=>d.med&&now>=this.ready[i]&&(p.x-d.x)**2+(p.z-d.z)**2<=1.55**2):-1;
  }
  ready=drops.map(()=>0);
  collect(p:Person,now:number,use=false){
    const med=use&&p.hp<100?this.nearby(p,now):-1;
    const action=this.opening.get(p);
    if(med<0)this.opening.delete(p);
    else if(!action||action.index!==med)this.opening.set(p,{index:med,start:now});
    if(p.hp<=0||p.y>2.45)return;
    for(let i=0;i<drops.length;i++){
      const d=drops[i];
      if(now<this.ready[i]||(p.x-d.x)**2+(p.z-d.z)**2>1.55**2)continue;
      if(d.med){
        if(i!==med||action?.index!==med||now-action.start<openTime)continue;
        this.opening.delete(p);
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
