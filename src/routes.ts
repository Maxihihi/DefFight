import type {Box3} from 'three';
const N=79,offset=39;
const cell=(x:number,z:number)=>Math.round(x)+offset+N*(Math.round(z)+offset);
const directions=[1,-1,N,-N];
// A shared distance field per destination keeps routing work independent of frame rate.
export class Routes{
  private free=new Uint8Array(N*N);
  private fields=new Map<number,Int16Array>();
  constructor(boxes:Box3[]){
    for(let z=-38;z<=38;z++)for(let x=-38;x<=38;x++)
      this.free[cell(x,z)]=+!boxes.some(b=>b.min.y<1.8&&x>b.min.x-.56&&x<b.max.x+.56&&z>b.min.z-.56&&z<b.max.z+.56);
  }
  private field(goal:number){
    const cached=this.fields.get(goal);
    if(cached)return cached;
    const dist=new Int16Array(N*N).fill(32000),queue=new Int16Array(N*N);
    let read=0,write=1;queue[0]=goal;dist[goal]=0;
    while(read<write){
      const i=queue[read++];
      for(const d of directions){
        const j=i+d;
        if(!this.free[j]||dist[j]<=dist[i]+1)continue;
        queue[write++]=j;dist[j]=dist[i]+1;
      }
    }
    if(this.fields.size>=40)this.fields.delete(this.fields.keys().next().value!);
    this.fields.set(goal,dist);
    return dist;
  }
  next(x:number,z:number,gx:number,gz:number){
    gx=Math.min(38,Math.max(-38,gx));gz=Math.min(38,Math.max(-38,gz));
    let goal=cell(gx,gz);
    const start=cell(x,z);
    if(!this.free[goal]){
      let cost=Infinity;
      for(let dz=-8;dz<=8;dz++)for(let dx=-8;dx<=8;dx++){
        const next=cell(gx+dx,gz+dz);
        const d=dx*dx+dz*dz+.08*Math.hypot(x-gx-dx,z-gz-dz);
        if(Math.abs(gx+dx)<=38&&Math.abs(gz+dz)<=38&&this.free[next]&&d<cost){goal=next;cost=d}
      }
      gx=goal%N-offset;gz=Math.floor(goal/N)-offset;
    }
    if(start===goal)return [gx,gz];
    const dist=this.field(goal);
    let best=start,score=Infinity;
    for(const a of [-1,0,1])for(const b of [-1,0,1]){
      const index=start+a+b*N;
      if(!this.free[index]||dist[index]>=dist[start])continue;
      if(a&&b&&(!this.free[start+a]||!this.free[start+b*N]))continue;
      const weight=dist[index]+Math.hypot(index%N-offset-gx,Math.floor(index/N)-offset-gz)*.2;
      if(weight<score){score=weight;best=index}
    }
    return best===start?[gx,gz]:[best%N-offset,Math.floor(best/N)-offset];
  }
}