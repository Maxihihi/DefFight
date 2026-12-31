import * as T from 'three';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import type {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';

// Reuse scene depth for contact shading, without drawing the world a second time.
export function finish(composer:EffectComposer,camera:T.PerspectiveCamera){
  for(const target of [composer.renderTarget1,composer.renderTarget2]){
    target.depthTexture=new T.DepthTexture(target.width,target.height);
  }
  const light=new T.Vector3();
  const pass=new ShaderPass({
    uniforms:{tDiffuse:{value:null},depthMap:{value:null},clip:{value:new T.Vector2(camera.near,camera.far)},
      focal:{value:new T.Vector2()},desert:{value:0},sunScreen:{value:new T.Vector3()}},
    vertexShader:`varying vec2 coord;
    void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 coord;
    uniform sampler2D tDiffuse,depthMap;
    uniform vec2 clip,focal;
    uniform float desert;
    uniform vec3 sunScreen;
    float depthAt(vec2 uv){
      float d=texture2D(depthMap,uv).r;
      return clip.x*clip.y/(clip.y-d*(clip.y-clip.x));
    }
    void main(){
      vec3 rgb=texture2D(tDiffuse,coord).rgb;
      float z=depthAt(coord);
      vec2 px=1./vec2(textureSize(tDiffuse,0));
      vec3 blur=(texture2D(tDiffuse,coord+vec2(px.x,0)).rgb+
        texture2D(tDiffuse,coord-vec2(px.x,0)).rgb+
        texture2D(tDiffuse,coord+vec2(0,px.y)).rgb+
        texture2D(tDiffuse,coord-vec2(0,px.y)).rgb)*.25;
      rgb+=clamp((rgb-blur)*.32,-rgb*.14,rgb*.14);
      float ao=0.;
      if(z<55.){
        float radius=clamp(.05*z,.023,.82);
        vec2 extent=focal*radius/z;
        // Opposite samples cancel depth gradients along flat surfaces.
        for(int i=0;i<8;i++){
          float a=float(i)*2.39996;
          vec2 offset=vec2(cos(a),sin(a))*extent*(.14+.112*float(i));
          float x=(z-depthAt(coord+offset))/radius;
          float y=(z-depthAt(coord-offset))/radius;
          ao+=smoothstep(.06,.68,x+y)*(1.-smoothstep(.75,1.9,max(abs(x),abs(y))));
        }
      }
      rgb*=1.-ao*.073;
      vec3 tint=mix(vec3(.78,.97,1.13),vec3(.95,.94,1.02),desert);
      float l=dot(rgb,vec3(.2126,.7152,.0722));
      rgb=mix(vec3(l),rgb,1.01)*mix(tint,vec3(1.09,1.02,.96),smoothstep(.045,.65,l));

      vec2 frame=coord*(1.-coord);
      rgb*=.86+.14*smoothstep(0.,.042,frame.x*frame.y);
      if(sunScreen.z>0.&&z>1.3){
        vec2 delta=sunScreen.xy-coord;
        float scatter=0.;
        float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
        for(int i=0;i<12;i++){
          float t=(float(i)+jitter)/12.;
          vec2 uv=coord+delta*t*.88;
          scatter+=(1.-t)*step(.99998,texture2D(depthMap,uv).r);
        }
        rgb+=vec3(1.,.72,.41)*(.045*scatter)*exp(-3.2*length(delta))*sunScreen.z;
      }
      gl_FragColor=vec4(max(vec3(0.),rgb),1.);
    }`
  });
  composer.addPass(pass);
  return (enabled:boolean,quarry:boolean,sun:T.Vector3,shafts:boolean)=>{
    pass.enabled=enabled;
    if(!enabled)return;
    const screen=pass.uniforms.sunScreen.value;
    screen.z=0;
    if(shafts){
      light.copy(sun).normalize().transformDirection(camera.matrixWorldInverse);
      if(light.z<-.1){
        light.applyMatrix4(camera.projectionMatrix);
        screen.set(.5+.5*light.x,.5+.5*light.y,1-T.MathUtils.smoothstep(Math.max(Math.abs(light.x),Math.abs(light.y)),.91,1.24));
      }
    }
    pass.uniforms.depthMap.value=composer.readBuffer.depthTexture;
    pass.uniforms.desert.value=Number(quarry);
    const m=camera.projectionMatrix.elements;
    pass.uniforms.focal.value.set(.5*m[0],.5*m[5]);
  };
}
