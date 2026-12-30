import * as T from 'three';
type Flying={mesh:T.Mesh,from:T.Vector3,to:T.Vector3,age:number};

// Fixed particle buffers. A burst only resets transforms, ages and intensities.
export class ExplosionEffects{
  private grenadeGeo=new T.IcosahedronGeometry(.15,1);
  private grenadeMat=new T.MeshStandardMaterial({color:0x313a34,metalness:.7,roughness:.35});
  private flying:Flying[]=[];
  private flash=new T.PointLight(0xff9d55,0,13,2);
  private age=10;
  private next=0;
  private pool:Array<ReturnType<ExplosionEffects['makeBurst']>>;
  constructor(private scene:T.Scene){
    scene.add(this.flash);
    const geo=new T.BufferGeometry(),positions=new Float32Array(84*3);
    for(let i=0;i<84;i++){
      const a=i*2.39996,h=((i*43)%84)/84,s=Math.sqrt(1-h*h)*(4+(i%11)*.4);
      positions.set([Math.cos(a)*s,h*7,Math.sin(a)*s],i*3);
    }
    geo.setAttribute('position',new T.BufferAttribute(positions,3));
    this.pool=Array.from({length:6},()=>this.makeBurst(geo));
    // Submit a transparent burst during the menu render to warm the shader.
    this.pool[0].visible=true;this.pool[0].material.uniforms.age.value=1.96;
  }
  private makeBurst(geo:T.BufferGeometry){
    const material=new T.ShaderMaterial({
      uniforms:{age:{value:0},resolution:{value:1}},
      transparent:true,depthWrite:false,
      vertexShader:`uniform float age,resolution;
        varying float life,kind,seed;
        void main(){
          float n=float(gl_VertexID);
          kind=step(73.5,n);seed=fract(n*.618);
          float t=age;
          vec3 pos=position*t;
          pos.y-=4.9*t*t;
          life=max(0.,1.-t*1.35);
          float size=.095;
          if(kind>.5){
            pos=position*(.055+.16*t);
            pos.y+=(.38+seed)*t;
            size=(.6+seed)*(1.3+2.6*t);
            life=.69*max(0.,1.-t*.52);
          }
          vec4 mv=modelViewMatrix*vec4(pos,1.);
          gl_Position=projectionMatrix*mv;
          gl_PointSize=clamp(size*resolution/max(.1,-mv.z),1.,220.);
        }`,
      fragmentShader:`varying float life,kind,seed;
        uniform float age;
        void main(){
          vec2 uv=gl_PointCoord-.5;
          float d=length(uv)*2.;
          vec3 color=vec3(3.,1.4,.28);
          if(kind>.5){
            d+=.075*sin(uv.x*27.+seed*21.+age)*cos(uv.y*31.-age);
            color=mix(vec3(.055,.05,.043)+seed*.07,vec3(5.,1.22,.13),1.-smoothstep(.02,.31,age+seed*.07));
          }
          gl_FragColor=vec4(color,life*(1.-smoothstep(.14,1.,d)));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    const cloud=new T.Points(geo,material);
    cloud.visible=false;cloud.frustumCulled=false;this.scene.add(cloud);
    return cloud;
  }
  throw(from:T.Vector3,to:T.Vector3){
    const mesh=new T.Mesh(this.grenadeGeo,this.grenadeMat);
    mesh.castShadow=true;mesh.position.copy(from);this.scene.add(mesh);
    this.flying.push({mesh,from:from.clone(),to:to.clone(),age:0});
  }
  explode(point:T.Vector3){
    const cloud=this.pool[this.next++%this.pool.length];
    cloud.visible=true;cloud.position.copy(point);cloud.rotation.y=this.next*1.7;
    cloud.material.uniforms.age.value=0;
    this.flash.position.copy(point);this.flash.position.y+=.65;
    this.age=0;
  }
  reset(){
    for(const g of this.flying)this.scene.remove(g.mesh);
    this.flying.length=0;this.pool.forEach(p=>p.visible=false);
    this.age=10;this.flash.intensity=0;
  }
  update(dt:number,resolution=520){
    this.age+=dt;this.flash.intensity=46*Math.max(0,1-this.age*5.5)**2;
    for(let i=this.flying.length-1;i>=0;i--){
      const g=this.flying[i],t=Math.min(1,(g.age+=dt)/.9);
      g.mesh.position.lerpVectors(g.from,g.to,t);
      g.mesh.position.y+=Math.sin(t*Math.PI)*2.1;
      g.mesh.rotation.set(t*9,t*13,t*5);
      if(t===1){this.scene.remove(g.mesh);this.flying.splice(i,1)}
    }
    for(const cloud of this.pool)if(cloud.visible){
      const u=cloud.material.uniforms;
      u.resolution.value=resolution;
      if((u.age.value+=dt)>2.12)cloud.visible=false;
    }
  }
}
