import type {Training,Fighter} from './game';
import {ARENA_BOXES,CANYON_BOXES} from '../shared/world';

export function preview(select:HTMLSelectElement){
  const cards=document.createElement('div');
  cards.className='maps';
  select.after(cards);
  for(const [i,boxes] of [ARENA_BOXES,CANYON_BOXES].entries()){
    const button=document.createElement('button');
    const name=select.options[i].value;
    button.type='button';
    button.innerHTML='<svg viewBox="-42 -42 84 84" aria-hidden="true">'+boxes.map(b=>
      '<rect x="'+(b.x-b.w/2)+'" y="'+(b.z-b.d/2)+'" width="'+b.w+'" height="'+b.d+'"/>'
    ).join('')+'</svg><span><small>0'+(i+1)+' / '+(i?'STEINBRUCH':'INDUSTRIE')+'</small>'+(i?'Quarry 12':'Forward Depot')+'</span>';
    button.onclick=()=>{select.value=name;select.dispatchEvent(new Event('change'))};
    cards.append(button);
  }
  select.hidden=true;
  const sync=()=>Array.from(cards.children).forEach((el,i)=>el.setAttribute('aria-pressed',String(i===select.selectedIndex)));
  select.addEventListener('change',sync);
  sync();return sync;
}

export function compass(){
  const dial=document.createElement('canvas');
  dial.id='bearing';dial.width=860;dial.height=96;
  document.body.append(dial);
  const c=dial.getContext('2d')!;
  c.scale(2,2);c.textAlign='center';
  let last=0;
  return (show:boolean,p:Fighter,yaw:number,game:Training)=>{
    dial.hidden=!show;
    if(!show||performance.now()-last<40)return;
    last=performance.now();
    const hdg=(-yaw*180/Math.PI%360+360)%360;
    c.clearRect(0,0,430,48);
    c.fillStyle='#061521a8';c.fillRect(0,17,430,31);
    c.fillStyle='#fff';c.font='bold 11px monospace';
    for(let d=Math.ceil((hdg-75)/5)*5;d<=hdg+75;d+=5){
      const x=215+(d-hdg)*2.8;
      c.fillRect(x,18,1,d%15?4:8);
      if(d%15===0)c.fillText(['N','NO','O','SO','S','SW','W','NW'][((d+360)%360)/45]||String((d+360)%360),x,40);
    }
    c.fillStyle='#ffcb6c';c.fillRect(213,17,4,10);
    if(game.conquest)for(const z of game.zones){
      const bearing=Math.atan2(z.x-p.x,p.z-z.z)*180/Math.PI;
      const diff=(bearing-hdg+540)%360-180;
      if(Math.abs(diff)>75)continue;
      const x=215+diff*2.8;
      c.fillStyle=z.owner===0?'#62d7ff':z.owner===1?'#ff8b67':'#ffdf95';
      c.fillRect(x-8,0,16,16);
      c.fillStyle='#111b1f';c.fillText(z.label,x,12);
    }
  };
}
