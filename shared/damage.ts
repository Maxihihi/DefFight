import type {ARENA_BOXES} from './world';

export type Panel={x:number,y:number,z:number,nx:number,nz:number,w:number,h:number,glass:boolean};
export function panels(boxes:typeof ARENA_BOXES){
  const out:Panel[]=[];
  for(const b of boxes){
    if(b.h<=5)continue;
    for(const [nx,nz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const width=(nx?b.d:b.w-.9),height=nz?b.h-.8:b.h;
      for(let col=0;col<4;col++){
        const along=width*((col+.5)/4-.5);
        const portal=nx!==0&&(col===1||col===2);
        for(let row=0;row<3;row++){
          const y=b.y+height*(.5-(row+.47)/3);
          if(portal&&y-height*.087<3.6)continue;
          if(nz&&Math.abs(along)<1.9&&y<4.2)continue;
          out.push({x:b.x+nx*b.w/2+(nz?along:0),z:b.z+nz*b.d/2+(nx?along:0),
            y,nx,nz,w:width*.196,h:height*.174,glass:true});
        }
        if(!portal&&(!nz||Math.abs(along)>1.9))out.push({
          x:b.x+nx*b.w/2+(nz?along:0),z:b.z+nz*b.d/2+(nx?along:0),
          y:.49,nx,nz,w:width*.243,h:.78,glass:false});
      }
    }
  }
  return out;
}

export function breaks(panel:Panel,x:number,y:number,z:number,blast:boolean){
  const dx=x-panel.x,dz=z-panel.z,dy=y-panel.y;
  const front=dx*panel.nx+dz*panel.nz;
  if(blast)return front>=-.01&&dx*dx+dy*dy+dz*dz<24;
  return panel.glass&&Math.abs(front)<.025&&Math.abs(dy)<panel.h/2&&
    Math.abs(panel.nx?dz:dx)<panel.w/2;
}

// Clip the landing point to the near side of the first obstacle in the lane.
export function landing(x:number,z:number,dx:number,dz:number,boxes:typeof ARENA_BOXES,eye=1.7){
  let distance=11;
  for(const b of boxes){
    if(b.y-b.h/2>eye||b.y+b.h/2<=eye-1.7+.001)continue;
    const ax=(b.x-b.w/2-x)/(dx||1e-10),bx=(b.x+b.w/2-x)/(dx||1e-10);
    const az=(b.z-b.d/2-z)/(dz||1e-10),bz=(b.z+b.d/2-z)/(dz||1e-10);
    const near=Math.max(Math.min(ax,bx),Math.min(az,bz)),far=Math.min(Math.max(ax,bx),Math.max(az,bz));
    if(far>=near&&near>=0)distance=Math.min(distance,Math.max(0,near-.38));
  }
  const clamp=(n:number)=>Math.max(-38,Math.min(38,n));
  const tx=clamp(x+dx*distance),tz=clamp(z+dz*distance);
  let y=.25;
  for(const b of boxes)if(Math.abs(tx-b.x)<b.w/2&&Math.abs(tz-b.z)<b.d/2&&b.y+b.h/2<eye)
    y=Math.max(y,b.y+b.h/2+.25);
  return [tx,y,tz] as [number,number,number];
}
