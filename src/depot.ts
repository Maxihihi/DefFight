import {weather,detail} from './detail';
import * as T from 'three';
import {ARENA_BOXES} from '../shared/world';

export function depot(scene:T.Scene,rand:()=>number,boxes=ARENA_BOXES,quarry=false){
  function paint(size:number,draw:(c:CanvasRenderingContext2D)=>void,grain:number){
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=size;
    const c=canvas.getContext('2d')!;
    draw(c);
    const pixels=c.getImageData(0,0,size,size),data=pixels.data;
    for(let i=0;i<data.length;i+=4){
      const n=(rand()-.5)*grain;
      data[i]+=n;data[i+1]+=n;data[i+2]+=n;
    }
    c.putImageData(pixels,0,0);
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
    return map;
  }
  const yard=paint(2048,c=>{
    c.fillStyle=quarry?'#c29770':'#777572';c.fillRect(0,0,2048,2048);
    function stain(x:number,y:number,r:number,color:string){
      const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
      c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
    }
    for(let i=0;i<950;i++)stain(rand()*2048,rand()*2048,12+rand()*145,i%2?'#362f272d':'#cebea524');
    if(!quarry)for(let i=0;i<2048;i+=164){
      c.fillStyle='#251f1950';c.fillRect(i,0,2,2048);c.fillRect(0,i,2048,2);
    }
    for(const s of [-1,1]){
      const x=1024+s*245;
      c.fillStyle='#e3bc69';c.fillRect(x-61,0,4,2048);c.fillRect(x+61,0,4,2048);
      for(let y=0;y<2048;y+=82){c.fillStyle='#ddd7c3';c.fillRect(x,y,4,40)}
      for(let j=0;j<12;j++){
        c.strokeStyle='#19171510';c.lineWidth=7+rand()*5;c.beginPath();
        const lane=x+(j%2?25:-25)+rand()*12;
        c.moveTo(lane,0);c.bezierCurveTo(lane-80,940,lane+75,980,lane,2048);c.stroke();
      }
      c.save();c.translate(1024,1024+s*555);if(s<0)c.rotate(Math.PI);
      c.fillStyle='#e2d6b7';c.font='900 48px Arial';c.textAlign='center';c.fillText(s>0?'01':'02',0,50);
      for(let j=-5;j<=5;j++){c.fillStyle='#e4ae53';c.fillRect(j*19-6,-18,12,10)}
      c.restore();
    }
    for(let i=0;i<45000;i++){
      c.fillStyle=i%3?'#615e5560':'#b8ab9435';c.fillRect(rand()*2048,rand()*2048,rand()*9,rand()*4);
    }
    // Broken patches of grit collect at the road edges.
    for(let i=0;i<1400;i++){
      const x=rand()*2048,y=rand()*2048;
      if(Math.abs(x-1024)<280&&rand()<.75)continue;
      stain(x,y,rand()*50+3,quarry?'#6a36191f':'#16181421');
    }
    for(const b of boxes){
      const x=1024+b.x*24.38,y=1024+b.z*24.38;
      c.shadowColor='#16140f';c.shadowBlur=28;c.fillStyle='#332f29';
      c.fillRect(x-b.w*12.19,y-b.d*12.19,b.w*24.38,b.d*24.38);c.shadowBlur=0;
    }
  },44);
  const surface=new T.Mesh(new T.PlaneGeometry(84,84),new T.MeshStandardMaterial({map:yard,roughness:1,roughnessMap:detail("asphalt_02_rough",14)}));
  weather(surface.material,quarry?'rocky_terrain_02':'asphalt_02',quarry?19:14,quarry?1.15:.88);
  if(!quarry){
    const asphalt=surface.material.onBeforeCompile;
    surface.material.onBeforeCompile=(shader,renderer)=>{
      asphalt.call(surface.material,shader,renderer);
      shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        float wet=smoothstep(.085,.18,texture2D(uGrain,vMapUv*2.7).g);
        wet*=smoothstep(.2,.8,sin(vMapUv.y*47.+vMapUv.x*7.)*.5+.5);
        diffuseColor.rgb*=1.-.44*wet;
        roughnessFactor=mix(roughnessFactor,.18,.9*wet);`).replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        normal=normalize(mix(normal,nonPerturbedNormal,.78*wet));`);
    };
  }
  surface.rotation.x=-Math.PI/2;surface.receiveShadow=true;surface.position.y=.003;scene.add(surface);

  function wall(base:string,rows:number,cols:number,code:string){
    const map=paint(512,c=>{
      c.fillStyle=base;c.fillRect(0,0,512,512);
      for(let i=0;i<1200;i++){
        c.fillStyle=i%3?'#160f090c':'#fff4d912';c.fillRect(rand()*512,rand()*512,rand()*12,rand()*105);
      }
      const h=512/rows,w=512/cols;
      if(rows){
        for(let i=0;i<rows;i++){
          c.fillStyle='#28282788';c.fillRect(0,i*h,512,h*.055);
          for(let j=0;j<cols;j++){
            const x=j*w+w*.1,y=i*h+h*.2;
            c.fillStyle='#24282a';c.fillRect(x-2,y-2,w*.8+4,h*.58+4);
            for(let k=0;k<3;k++){
              c.fillStyle=rand()<.08?'#daa465':rand()<.55?'#35434a':'#50616a';
              c.fillRect(x+k*w*.27,y,w*.253,h*.54);
            }
            c.fillStyle='#929083';c.fillRect(x-3,y+h*.58,w*.8+6,h*.04);
          }
        }
      }else{
        for(let i=10;i<500;i+=21){
          c.fillStyle='#17171850';c.fillRect(i,0,9,512);c.fillStyle='#ffffff35';c.fillRect(i+9,0,2,512);
        }
      }
      if(code){
        c.fillStyle='#f0e2bf';c.font='900 89px Arial';c.fillText(code,28,452);
        c.fillStyle='#edae48';c.fillRect(27,475,135,9);
        c.font='bold 17px monospace';c.fillText('DF  /  LOGISTICS',310,450);
      }
      for(let i=0;i<600;i++){
        c.fillStyle='#2c1e1550';c.fillRect(rand()*512,rand()*512,rand()*4,rand()*6);
      }
    },25);
    return weather(new T.MeshStandardMaterial({map,roughness:.82}),code && !rows?'rusty_painted_metal':'concrete_slab_wall_02',2,.52);
  }
  const skyline=wall('#978f83',12,3,''),factory=wall('#ada696',3,4,'');
  const walls=boxes.map((b,i)=>wall(b.h>5?'#b4ab96':quarry?i%2?'#b87833':'#466063':i%2?'#985139':'#46616a',b.h>5?3:0,4,String(i+1).padStart(2,'0')));
  return {skyline,factory,walls};
}
