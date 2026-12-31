import {weapons} from './game';

export function bindings(press:(action:string)=>void,release:(action:string)=>void,active:()=>boolean){
  const actions:Record<string,string>={
    KeyW:'Vorwärts',KeyS:'Zurück',KeyA:'Links',KeyD:'Rechts',ShiftLeft:'Sprint',
    Space:'Springen',KeyR:'Nachladen',KeyG:'Granate',Tab:'Rangliste',Mouse0:'Feuern',Mouse2:'Zielen (halten)'
  };
  weapons.forEach((w,i)=>actions['Digit'+(i+1)]=w.name);
  actions.KeyE='Medkit öffnen';
  const defaults=Object.keys(actions);
  const storage='deathfight.bindings.v1';
  let codes=defaults.slice();
  try{
    const saved=JSON.parse(localStorage.getItem(storage)||'null');
    if(Array.isArray(saved)&&saved.length===defaults.length-1)saved.push(['KeyE','KeyF','KeyH',...defaults].find(c=>!saved.includes(c)));
    if(Array.isArray(saved)&&saved.length===defaults.length&&saved.every(c=>typeof c==='string'&&c!=='Escape')&&new Set(saved).size===saved.length)codes=saved;
  }catch{}
  const dialog=document.createElement('dialog');
  dialog.id='bindings';
  dialog.innerHTML='<header><strong>Tastenbelegung</strong><button id="done">Fertig</button></header><p>Aktion wählen, dann Taste oder Maustaste drücken. Doppelte Belegungen werden getauscht. Esc bricht ab.</p><section></section><button id="reset">Standard wiederherstellen</button>';
  document.body.append(dialog);
  const grid=dialog.querySelector('section')!;
  let selected=-1;
  const labels:Record<string,string>={Mouse0:'LMT',Mouse1:'MMT',Mouse2:'RMT',Mouse3:'M4',Mouse4:'M5',Space:'Leertaste',ShiftLeft:'Shift L',ShiftRight:'Shift R'};
  const label=(action:string)=>{
    const code=codes[defaults.indexOf(action)];
    return labels[code]||code.replace(/^(Key|Digit)/,'');
  };
  function draw(){
    grid.replaceChildren();
    defaults.forEach((action,i)=>{
      const button=document.createElement('button');
      button.type='button';button.textContent=actions[action];
      const key=document.createElement('kbd');key.textContent=i===selected?'…':label(action);
      button.append(key);button.classList.toggle('waiting',selected===i);
      button.onclick=()=>{selected=i;draw()};
      grid.append(button);
    });
    document.querySelectorAll('.controls kbd').forEach((el,i)=>{
      el.textContent=i===0?['KeyW','KeyA','KeyS','KeyD'].map(label).join(' '):label(['','ShiftLeft','KeyR','KeyG','Tab','Mouse2'][i]);
    });
  }
  function save(){
    selected=-1;draw();
    try{localStorage.setItem(storage,JSON.stringify(codes))}catch{}
  }
  document.getElementById('edit-keys')!.onclick=()=>{selected=-1;draw();dialog.showModal()};
  dialog.querySelector<HTMLButtonElement>('#done')!.onclick=()=>dialog.close();
  dialog.querySelector<HTMLButtonElement>('#reset')!.onclick=()=>{codes=defaults.slice();save()};
  dialog.oncancel=e=>{if(selected>=0){e.preventDefault();selected=-1;draw()}};
  dialog.oncontextmenu=e=>e.preventDefault();
  function down(code:string,event:Event){
    if(dialog.open){
      if(selected<0||code==='Escape')return;
      event.preventDefault();
      if(!code||code==='Unidentified')return;
      const taken=codes.indexOf(code);
      if(taken>=0)codes[taken]=codes[selected];
      codes[selected]=code;save();return;
    }
    if(!active())return;
    const action=defaults[codes.indexOf(code)];
    if(action){event.preventDefault();press(action)}
  }
  function up(code:string){const action=defaults[codes.indexOf(code)];if(action)release(action)}
  document.addEventListener('keydown',e=>{
    if(e.repeat){if(active()&&codes.includes(e.code))e.preventDefault();return}
    down(e.code,e);
  });
  document.addEventListener('keyup',e=>up(e.code));
  document.addEventListener('mousedown',e=>{
    if(dialog.open&&e.target instanceof Element&&e.target.closest('#done,#reset'))return;
    if(dialog.open&&selected>=0&&e.button===0)document.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation()},{once:true,capture:true});
    if(document.pointerLockElement||dialog.open)down('Mouse'+e.button,e);
  });
  document.addEventListener('mouseup',e=>up('Mouse'+e.button));
  document.addEventListener('contextmenu',e=>{if(active())e.preventDefault()});
  draw();return label;
}
