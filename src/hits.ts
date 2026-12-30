import * as T from 'three';

export function hitEffects(scene:T.Scene,level:()=>number){
  const edge=document.createElement('div');
  edge.id='hit-drops';
  edge.setAttribute('aria-hidden','true');
  Object.assign(edge.style,{position:'fixed',inset:'0',pointerEvents:'none',zIndex:'1',opacity:'0'});
  document.body.append(edge);
  const texture=document.createElement('canvas');
  texture.width=texture.height=128;
  const ctx=texture.getContext('2d')!;
  for(let i=0;i<40;i++){
    const angle=Math.random()*Math.PI*2,r=8+Math.random()*48;
    ctx.beginPath();
    ctx.arc(64+r*Math.cos(angle),64+r*Math.sin(angle),2+Math.random()*6,0,Math.PI*2);
    ctx.fillStyle='#ffffffde';ctx.fill();
  }
  const map=new T.CanvasTexture(texture);
  const pool=Array.from({length:12},()=>{
    const sprite=new T.Sprite(new T.SpriteMaterial({map,color:0x9b1920,depthWrite:false}));
    scene.add(sprite);sprite.visible=false;
    return {sprite,life:0};
  });
  let next=0,fade=0;
  return {
    hit(p:{x:number,y:number,z:number},own:boolean){
      if(!level())return;
      if(own){
        const left=Math.random()<.5;
        const y=25+Math.random()*40;
        edge.style.background=Array.from({length:level()===1?10:28},()=>{
          const x=Math.random()**2*17;
          return 'radial-gradient(circle at '+(left?x:100-x)+'% '+(y+Math.random()*24-12)+'%, #8e0d19 42%, transparent 100%)';
        }).map(s=>s.replace('circle at','circle '+(3+Math.random()*11)+'px at')).join(',');
        fade=level()===1?.44:.84;
        return;
      }
      const effect=pool[next++%pool.length];
      effect.life=level()===1?.26:.46;
      effect.sprite.position.set(p.x,p.y-.36,p.z);
      effect.sprite.material.rotation=Math.random()*6.28;
    },
    update(dt:number,active:boolean){
      active=active&&!!level();
      fade=active?Math.max(0,fade-dt):0;
      edge.style.opacity=String(fade);
      for(const effect of pool){
        if(!effect.life)continue;
        effect.life=active?Math.max(0,effect.life-dt):0;
        const {sprite,life}=effect;
        sprite.visible=life>0;
        sprite.scale.setScalar((level()===1?.75:1.75)-life*(level()===1?1.8:2.5));
        sprite.material.opacity=Math.min(.94,life*3);
        sprite.position.y-=dt*(.46-life)*3;
      }
    }
  };
}
