import type {ARENA_BOXES} from './world';
type Box=typeof ARENA_BOXES[number];
type Body={x:number,y:number,z:number,grounded?:boolean,climbing?:number};
export const sill=.76,lintel=3.55,opening=3.5;
export function shell(b:Box){
  if(b.h<=5)return [b];
  const parts:Box[]=[];
  for(const s of [-1,1]){
    parts.push({...b,z:b.z+s*(b.d/2-.16),d:.32});
    const x=b.x+s*(b.w/2-.16);
    for(const k of [-1,1])parts.push({...b,x,w:.32,z:b.z+k*(b.d+opening)/4,d:(b.d-opening)/2});
    parts.push({x,w:.32,z:b.z,d:opening,y:sill/2,h:sill},
      {x,w:.32,z:b.z,d:opening,y:(b.h+lintel)/2,h:b.h-lintel});
  }
  parts.push({...b,y:b.h-.14,h:.28});
  parts.push({...b,w:b.w*.6,d:b.d*.65,y:b.h+.29,h:.58});
  return parts;
}
export function geometry(boxes:Box[]){
  const solids=boxes.flatMap(shell);
  boxes.forEach((b,i)=>{
    if(b.h>=7)solids.push({x:b.x+(i%2?1:-1)*b.w*.2,z:b.z+(i%3-1)*b.d*.18,
      w:Math.max(1.4,b.w*.23),h:.68,d:Math.max(1.2,b.d*.25),y:b.h+.9});
  });
  const ladders=boxes.filter(b=>b.h>5).flatMap(b=>[-1,1].map(s=>({
    x:b.x+Math.sign(b.x)*.34*b.w,z:b.z+s*(b.d/2+.63),s,top:b.h
  })));
  return {solids,ladders};
}
export type Layout=ReturnType<typeof geometry>;
export function nearby(p:Body,layout:Layout){
  return layout.ladders.findIndex(l=>Math.abs(p.x-l.x)<.94&&Math.abs(p.z-l.z)<.86&&p.y<2.6);
}
export function travel(p:Body,vy:number,dx:number,dz:number,dt:number,jump:boolean,layout:Layout){
  if(jump&&!p.climbing)p.climbing=nearby(p,layout)+1;
  const ladder=layout.ladders[(p.climbing||0)-1];
  if(ladder){
    p.grounded=false;
    p.y=Math.min(ladder.top+1.7,p.y+dt*4.6);
    p.x+= (ladder.x-p.x)*Math.min(1,dt*14);
    p.z=ladder.z;
    if(p.y>=ladder.top+1.7){
      p.z-=ladder.s*1.27;p.climbing=0;p.grounded=true;
    }
    return 0;
  }
  const overlap=(x:number,z:number,b:Box)=>Math.abs(x-b.x)<b.w/2+.36&&Math.abs(z-b.z)<b.d/2+.36;
  const free=(x:number,z:number)=>Math.abs(x)<=38.5&&Math.abs(z)<=38.5&&!layout.solids.some(b=>
    overlap(x,z,b)&&p.y+.16>b.y-b.h/2+.001&&p.y-1.7<b.y+b.h/2-.001);
  if(jump&&(p.grounded||p.y<=1.701))vy=7;
  const steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dz),dt*10)/.22));
  for(let n=0;n<steps;n++){
    if(free(p.x+dx/steps,p.z))p.x+=dx/steps;
    if(free(p.x,p.z+dz/steps))p.z+=dz/steps;
    vy-=18*dt/steps;
    let floor=0,ceiling=Infinity;
    for(const b of layout.solids)if(overlap(p.x,p.z,b)){
      const top=b.y+b.h/2,bottom=b.y-b.h/2;
      if(top<=p.y-1.7+.001)floor=Math.max(floor,top);
      if(bottom>=p.y+.16-.001)ceiling=Math.min(ceiling,bottom);
    }
    p.y+=vy*dt/steps;
    if(p.y+.16>=ceiling){p.y=ceiling-.16;vy=0}
    p.grounded=p.y<=floor+1.7;
    if(p.grounded){p.y=floor+1.7;vy=0}
  }
  return vy;
}