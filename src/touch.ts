import './touch.css';

interface Actions {
  press:(code:string)=>void;
  release:(code:string)=>void;
  look:(dx:number,dy:number)=>void;
  fire:(held:boolean)=>void;
  pause:()=>void;
  next:()=>void;
}

export function touchControls(actions:Actions){
  const choice=document.querySelector<HTMLSelectElement>('#input-mode')!;
  const layer=document.createElement('div');
  layer.id='touch';layer.hidden=true;
  layer.innerHTML=`
    <div id="stick" data-action="move"><i></i></div>
    <button hidden id="use-kit" data-action="KeyE">Öffnen</button>
    <button data-action="pause" aria-label="Pause">Ⅱ</button>
    <button data-action="Tab">Ränge</button>
    <button data-action="KeyG">Granate</button>
    <button data-action="Space">Sprung</button>
    <button data-action="aim">Visier</button>
    <button data-action="fire">Feuer</button>
    <button data-action="KeyR">Laden</button>
    <button data-action="next">Wechsel</button>`;
  document.body.append(layer);
  const stick=layer.querySelector<HTMLElement>('#stick')!;
  const knob=stick.querySelector('i')!;
  let lastTouch=matchMedia('(pointer:coarse)').matches;
  document.addEventListener('pointerdown',e=>{
    if(layer.hidden)lastTouch=e.pointerType==='touch'||e.pointerType==='pen';
  },true);
  const contacts=new Map<number,{action:string,x:number,y:number,target:HTMLElement}>();
  const input={
    forward:0,strafe:0,sprint:false,
    get enabled(){return choice.value==='touch'||choice.value==='auto'&&lastTouch},
    show(on:boolean){
      for(const id of contacts.keys())end(id);
      layer.hidden=!on;
      document.body.classList.toggle('touching',on);
    }
  };
  function steer(x:number,y:number){
    const rect=stick.getBoundingClientRect(),r=rect.width*.36;
    const dx=x-rect.left-rect.width/2,dy=y-rect.top-rect.height/2;
    const length=Math.hypot(dx,dy),scale=Math.max(length,r);
    input.strafe=length<r*.1?0:dx/scale;
    input.forward=length<r*.1?0:-dy/scale;
    input.sprint=input.forward>.72&&length>r*.94;
    stick.classList.toggle('running',input.sprint);
    knob.style.transform='translate('+input.strafe*r+'px,'+(-input.forward*r)+'px)';
  }
  function end(id:number){
    const contact=contacts.get(id);
    if(!contact)return;
    contacts.delete(id);
    const {action,target}=contact;
    target.classList.remove('held');
    if(action==='move'){
      input.forward=input.strafe=0;input.sprint=false;
      stick.classList.remove('running');knob.style.transform='';
    }else if(action==='fire')actions.fire(false);
    else actions.release(action);
  }
  layer.onpointerdown=e=>{
    e.preventDefault();
    const target=(e.target as HTMLElement).closest<HTMLElement>('[data-action]')??layer;
    const action=target.dataset.action??'look';
    if(action==='pause'){actions.pause();return}
    if([...contacts.values()].some(p=>p.action===action))return;
    layer.setPointerCapture(e.pointerId);
    contacts.set(e.pointerId,{action,x:e.clientX,y:e.clientY,target});
    target.classList.add('held');
    if(action==='move')steer(e.clientX,e.clientY);
    else if(action==='fire')actions.fire(true);
    else if(action==='next')actions.next();
    else if(action==='aim')actions.press('AimToggle');
    else if(action!=='look')actions.press(action);
  };
  layer.onpointermove=e=>{
    const p=contacts.get(e.pointerId);
    if(!p)return;
    if(p.action==='move')steer(e.clientX,e.clientY);
    if(p.action==='look'||p.action==='fire'){
      const sensitivity=2.2/Math.min(innerHeight,innerWidth);
      actions.look((e.clientX-p.x)*sensitivity,(e.clientY-p.y)*sensitivity);
      p.x=e.clientX;p.y=e.clientY;
    }
  };
  for(const event of ['pointerup','pointercancel','lostpointercapture'] as const)
    layer.addEventListener(event,e=>end(e.pointerId));
  layer.oncontextmenu=e=>e.preventDefault();
  function interrupt(){if(!layer.hidden)actions.pause()}
  window.addEventListener('blur',interrupt);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupt()});
  return input;
}
