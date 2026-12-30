import {drops} from '../shared/supplies';
import * as T from 'three';
import {ARENA_BOXES} from '../shared/world';
import type {Training} from './game';

const colors=['#55cdff','#ff7654','#eee7d3'];
export function sectors(scene:T.Scene,game:Training){
  const group=new T.Group();
  scene.add(group);
  const flags=game.zones.map(z=>{
    const base=new T.Group();
    group.add(base);base.position.set(z.x,0,z.z);
    const pole=new T.Mesh(new T.CylinderGeometry(.035,.058,5,10),new T.MeshStandardMaterial({color:0x585956}));
    pole.position.y=2.5;pole.castShadow=true;base.add(pole);
    const canvas=document.createElement('canvas');canvas.width=384;canvas.height=224;
    const c=canvas.getContext('2d')!;
    c.fillStyle='white';c.fillRect(0,0,384,224);
    c.fillStyle='#192127';c.fillRect(15,0,10,224);
    c.font='900 166px Arial';c.fillText(z.label,64,172);
    for(let i=0;i<3;i++)c.fillRect(248,80+i*26,106,13);
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    const cloth=new T.Mesh(new T.PlaneGeometry(2,1.15,22,6).translate(1,0,0),new T.MeshStandardMaterial({map,side:T.DoubleSide}));
    cloth.castShadow=true;base.add(cloth);
    const ring=new T.Mesh(new T.RingGeometry(3.21,3.3,80),new T.MeshBasicMaterial({transparent:true,opacity:.76}));
    ring.rotation.x=-Math.PI/2;ring.position.y=.045;base.add(ring);
    return {cloth,ring};
  });
  const panel=document.createElement('div');
  panel.id='sectors';
  panel.innerHTML='<canvas width="360" height="360"></canvas><div></div>';
  document.body.append(panel);
  const ctx=panel.querySelector('canvas')!.getContext('2d')!;
  const bar=panel.querySelector('div')!;
  return (g:Training,yaw:number,active:boolean,time:number,boxes=ARENA_BOXES,ready:number[]=[])=>{
    group.visible=g.conquest;
    panel.hidden=!active||!g.conquest;
    if(!group.visible)return;
    const me=g.players[0];
    const c=ctx;
    c.setTransform(4,0,0,4,180,180);c.clearRect(-45,-45,90,90);
    c.fillStyle='#d5dad74a';
    for(const b of boxes)c.fillRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d);
    drops.forEach(({x,z,med},i)=>{
      if(ready[i]>g.time*1000)return;
      c.fillStyle=med?'#73ffca':'#ffb142';
      c.fillRect(x-1,z-.4,2,.8);
      if(med)c.fillRect(x-.4,z-1,.8,2);
    });
    let status='Mehrheit halten · Gegner verliert Tickets';
    const chips=g.zones.map((z,i)=>{
      const {cloth,ring}=flags[i];
      const color=colors[z.owner<0?2:z.owner];
      cloth.material.color.set(color);ring.material.color.set(z.contested?'#ffc448':color);
      cloth.position.y=2.5+Math.abs(z.value)*1.85;
      const pos=cloth.geometry.attributes.position;
      for(let j=0;j<pos.count;j++){
        const x=pos.getX(j);
        pos.setZ(j,x*.13*Math.sin(x*4+pos.getY(j)-time*5+i));
      }
      pos.needsUpdate=true;cloth.geometry.computeVertexNormals();
      c.fillStyle=color;c.beginPath();c.arc(z.x,z.z,3.4,0,Math.PI*2);c.fill();
      c.fillStyle='#101e27';c.font='bold 4.5px Arial';c.textAlign='center';c.fillText(z.label,z.x,z.z+1.6);
      if(me.hp>0&&Math.hypot(me.x-z.x,me.z-z.z)<=3.3)
        status=z.name+' / '+(z.contested?'UMKÄMPFT':z.value===1?'GESICHERT':(z.value<0?'NEUTRALISIEREN ':'EROBERN ')+Math.round((z.value<0?1+z.value:z.value)*100)+' %');
      return '<b style="color:'+color+'">'+z.label+(z.contested?' !':'')+'<i style="background:'+colors[z.value<0?1:0]+';width:'+Math.abs(z.value)*100+'%"></i></b>';
    });
    const markup=chips.join('')+'<small>'+status+'</small>';
    if(bar.dataset.last!==markup){bar.innerHTML=markup;bar.dataset.last=markup}
    for(const p of g.players)if(!p.team&&p!==me&&p.hp>0){
      c.fillStyle=colors[0];c.beginPath();c.arc(p.x,p.z,1,0,7);c.fill();
    }
    c.translate(me.x,me.z);c.rotate(-yaw);
    c.fillStyle='#ffe186';c.beginPath();c.moveTo(0,-3);c.lineTo(2,2);c.lineTo(0,1);c.lineTo(-2,2);c.fill();
  }
}
