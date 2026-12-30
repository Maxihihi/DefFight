import * as T from 'three';

const library=new Map<string,T.Texture>();
export function detail(name:string,repeat=1){
  const key=name+':'+repeat;
  let map=library.get(key);
  if(!map){
    map=new T.TextureLoader().load('/materials/'+name+'_1k.jpg');
    if(name.endsWith('_diff'))map.colorSpace=T.SRGBColorSpace;
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.repeat.setScalar(repeat);
    map.anisotropy=4;
    library.set(key,map);
  }
  return map;
}

// Keep painted lane markings and warehouse numbers in their original UV space.
export function weather(material:T.MeshStandardMaterial,name:string,repeat:number,strength:number){
  const grain=detail(name+'_diff');
  material.normalMap=detail(name+'_nor_gl',repeat);
  material.normalScale.setScalar(strength);
  material.onBeforeCompile=shader=>{
    shader.uniforms.uGrain={value:grain};
    shader.fragmentShader='uniform sampler2D uGrain;\n'+shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      vec3 wear=texture2D(uGrain,vNormalMapUv).rgb;
      diffuseColor.rgb*=clamp(vec3(0.52)+wear*4.0,vec3(.55),vec3(1.65));`);
  };
  return material;
}
