import * as T from 'three';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import type {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';

// Reuse scene depth for contact shading, without drawing the world a second time.
export function finish(composer:EffectComposer,camera:T.PerspectiveCamera){
  for(const target of [composer.renderTarget1,composer.renderTarget2]){
    target.depthTexture=new T.DepthTexture(target.width,target.height);
  }
  const pass=new ShaderPass({
    uniforms:{tDiffuse:{value:null},depthMap:{value:null},clip:{value:new T.Vector2(camera.near,camera.far)},
      focal:{value:new T.Vector2()},desert:{value:0}},
    vertexShader:`varying vec2 coord;
    void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 coord;
    uniform sampler2D tDiffuse,depthMap;
    uniform vec2 clip,focal;
    uniform float desert;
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
      rgb*=1.-ao*.064;
      vec3 tint=mix(vec3(.78,.97,1.13),vec3(.95,.94,1.02),desert);
      float l=dot(rgb,vec3(.2126,.7152,.0722));
      rgb=mix(vec3(l),rgb,.91)*mix(tint,vec3(1.09,1.02,.96),smoothstep(.045,.65,l));
      gl_FragColor=vec4(max(vec3(0.),rgb),1.);
    }`
  });
  composer.addPass(pass);
  return (enabled:boolean,quarry:boolean)=>{
    pass.enabled=enabled;
    if(!enabled)return;
    pass.uniforms.depthMap.value=composer.readBuffer.depthTexture;
    pass.uniforms.desert.value=Number(quarry);
    const m=camera.projectionMatrix.elements;
    pass.uniforms.focal.value.set(.5*m[0],.5*m[5]);
  };
}
