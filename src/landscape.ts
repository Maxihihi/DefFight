import * as T from 'three';
import {detail} from './detail';
import type {ARENA_BOXES} from '../shared/world';

export function escarpment(scene:T.Scene,rand:()=>number){
  const vertices:number[]=[],uv:number[]=[],indices:number[]=[],colors:number[]=[];
  // Two overlapping ridges. Keep an open valley above the playable footprint.
  for(let ridge=0;ridge<2;ridge++){
    const count=440,steps=17;
    for(let i=0;i<=count;i++){
      const a=i/count*Math.PI*2;
      const crag=Math.sin(9*a)+.46*Math.cos(a*34)+.18*Math.sin(a*72);
      const h=21+ridge*17+10*crag+6*Math.cos(4*a+ridge)+rand()*2;
      const base=62+ridge*29+4*Math.cos(a*13)+rand()*2;
      for(let j=0;j<=steps;j++){
        const t=j/steps;
        const radius=base+t*6+Math.sin(j*.93)*1.3+rand()*2+(t>.84?6:0);
        const y=t*h-3+rand()*.95;
        const id=vertices.length/3;
        vertices.push(Math.sin(a)*radius,y,Math.cos(a)*radius);
        uv.push(i*.075,y*.079);
        const shade=(.58+.42*t)*(.95+.12*Math.sin(j));
        colors.push(shade,shade*.62,shade*.35);
        if(i&&j)indices.push(id-steps-2,id-1,id,id-steps-2,id,id-steps-1);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(indices);g.computeVertexNormals();
  const mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,
    map:detail('rock_face_03_diff'),normalMap:detail('rock_face_03_nor_gl'),roughness:1}));
  scene.add(mesh);
}

export function verge(scene:T.Scene,boxes:typeof ARENA_BOXES,quarry:boolean,rand:()=>number){
  const vertices:number[]=[],colors:number[]=[];
  for(const b of boxes){
    for(let j=0;j<21;j++){
      const side=rand()<.5?-1:1;
      const x=b.x+side*(b.w*.5+.24+rand()*.26),z=b.z+(rand()-.5)*b.d;
      const size=.09+rand()*.38;
      for(let k=0;k<16;k++){
        const angle=rand()*6.28,dx=Math.sin(angle),dz=Math.cos(angle);
        const len=size*(.35+rand()*.85),width=.012+rand()*.023;
        const bx=x+dx*len*.37,bz=z+dz*len*.37;
        vertices.push(bx+width*dz,0,bz-width*dx,bx-width*dz,0,bz+width*dx,
          bx+len*dx*.52,len,bz+len*dz*.52);
        const s=.24+rand()*.55;
        colors.push(.025,.023,.013,.045,.04,.027,s*(quarry?.9:.47),s*.61,s*.22);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
  const grass=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide}));
  grass.receiveShadow=true;scene.add(grass);
}
