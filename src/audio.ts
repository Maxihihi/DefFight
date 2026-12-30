const profiles=[
  [145,.24,.68],[95,.48,.86],[118,.59,.97],[205,.145,.55],[108,.33,.79],[180,.21,.9],
];
export class AudioEffects {
  context?:AudioContext;
  volume=.35;
  private clips=new Map<string,AudioBuffer>();
  private master?:DynamicsCompressorNode;
  async enable(){
    if(!this.context){
      const ctx=this.context=new AudioContext();
      this.master=ctx.createDynamicsCompressor();this.master.connect(ctx.destination);
      for(const [i,[hz,duration,brightness]] of profiles.entries())
        this.render('shot'+(i+1),hz,duration,brightness);
      this.render('glass',1470,.44,.98);
      this.render('explosion',67,1.15,.22);
      this.render('hit',840,.09,.38);
      this.render('death',125,.52,.09);
      this.render('reload',340,.45,.82);
    }
    await this.context.resume();
  }
  private render(key:string,hz:number,duration:number,brightness:number){
    const c=this.context!,buffer=c.createBuffer(1,Math.ceil(duration*c.sampleRate),c.sampleRate);
    const out=buffer.getChannelData(0);
    let low=0,phase=0;
    for(let i=0;i<out.length;i++){
      const t=i/c.sampleRate,u=t/duration,n=Math.random()*2-1;
      low+=.09*(n-low);
      phase+=Math.PI*2*hz*(.42+.9*Math.exp(-u*11))/c.sampleRate;
      const body=Math.sin(phase);
      const click=(delay:number)=>t<delay?0:Math.exp(-(t-delay)*62);
      let value=body*.52*Math.exp(-u*8)+brightness*(n-low)*Math.exp(-u*23)+low*1.35*Math.exp(-u*4);
      if(key==='reload')value=(n*.55+body*.3)*(click(0)+click(.18)+click(.34));
      if(key==='hit')value=(body*.38+n*.3)*Math.exp(-u*6);
      if(key==='glass')value=(.32*n+.23*Math.sin(t*19800)+.18*Math.sin(t*26500))*(click(0)+click(.054)+click(.13)+click(.19));
      if(key==='explosion')value=(low*3+body*.52)*Math.exp(-u*4);
      out[i]=Math.tanh(value)*Math.min(1,(1-u)*30);
    }
    this.clips.set(key,buffer);
  }
  play(kind:'glass'|'shot'|'hit'|'death'|'reload'|'explosion',weapon=1,distance=0){
    const c=this.context;
    if(!c||!this.volume||distance>35)return;
    const source=c.createBufferSource(),gain=c.createGain();
    source.buffer=this.clips.get(kind==='shot'?kind+weapon:kind)!;
    source.playbackRate.value=.965+Math.random()*.07;
    gain.gain.value=this.volume*(distance?.32/(1+distance*.09):.74);
    source.connect(gain).connect(this.master!);source.start();
  }
}
