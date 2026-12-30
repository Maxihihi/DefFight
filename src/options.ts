export function options(apply:()=>void){
  const menu=document.querySelector<HTMLSelectElement>('#quality')!;
  const dialog=document.createElement('dialog');
  dialog.id='video';
  const fields=[
    ['scale','Auflösung','0.5:50 %','0.67:67 %','0.85:85 %','1:100 %','1.25:125 %','1.5:150 %'],
    ['limit','FPS-Limit','0:Unbegrenzt','30:30','45:45','60:60','90:90','120:120','144:144'],
    ['shadow','Schatten','0:Aus','1:An'],
    ['bloom','Lichtschein','0:Aus','1:An'],
    ['blur','Bewegungsunschärfe','0:Aus','1:An'],
    ['dust','Staub und Rauch','0:Aus','1:An'],
    ['ao','Schatten, Farbe & SMAA','0:Aus','1:An'],
    ['fov','Sichtfeld','60:60°','70:70°','75:75°','80:80°','90:90°','100:100°'],
    ['reticle','Fadenkreuz','0:Kreuz','1:Punkt','2:Ring'],
    ['tone','Zielfarbe','0:Weiß','1:Mint','2:Gold','3:Rot'],
    ['compass','Kompass','1:An','0:Aus'],
    ['blood','Bluteffekte','0:Aus','1:Dezent','2:Normal'],
    ['meter','FPS anzeigen','0:Aus','1:An']
  ];
  dialog.innerHTML='<form method="dialog"><small>DEATHFIGHT / SYSTEM</small><h2>Grafik & FPS</h2>'+fields.map(([id,label,...values])=>
    '<label>'+label+'<select id="opt-'+id+'">'+values.map(pair=>{
      const [v,text]=pair.split(':');
      return '<option value="'+v+'">'+text+'</option>';
    }).join('')+'</select></label>').join('')+'<button class="primary">FERTIG</button></form>';
  document.body.append(dialog);
  document.getElementById('tune')!.onclick=()=>dialog.showModal();
  const presets:Record<string,number[]>={
    low:[.67,0,0,0,0,0,0],medium:[.85,0,0,0,0,1,0],high:[1,0,1,1,0,1,1],ultra:[1.5,0,1,1,0,1,1]
  };
  const state:Record<string,number>={blood:2,meter:1,ao:0,fov:75,reticle:0,tone:0,compass:1};
  const controls=Array.from(dialog.querySelectorAll('select'));
  function sync(){
    controls.forEach((select,i)=>select.value=String(state[fields[i][0]]));
    document.body.classList.toggle('hide-meter',!state.meter);
    document.body.dataset.reticle=String(state.reticle);
    document.body.style.setProperty('--reticle',['#fff','#65ffbd','#ffd253','#ff553e'][state.tone]);
    localStorage.setItem('df.video',JSON.stringify({preset:menu.value,state}));
  }
  function preset(){
    presets[menu.value]?.forEach((value,i)=>state[fields[i][0]]=value);
    sync();
  }
  const saved=JSON.parse(localStorage.getItem('df.video')||'null');
  menu.value=saved?.preset??(matchMedia('(pointer:coarse)').matches?'low':'high');
  if(saved){state.ao=presets[menu.value]?.[6]??0;Object.assign(state,saved.state);sync()}else preset();
  menu.onchange=()=>{preset();apply()};
  controls.forEach((select,i)=>select.onchange=()=>{
    state[fields[i][0]]=Number(select.value);
    if(i<7)menu.value='custom';
    sync();apply();
  });
  return state;
}
