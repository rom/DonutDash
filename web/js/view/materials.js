// One physical material with procedural surface detail: fur, shark skin,
// rock, icing, cheese, scales, lava, galaxy, ... The detail is computed from
// the bind pose position, so it sticks to the skin when a character moves.
import * as THREE from '../../vendor/three/three.module.min.js';

export const U = { time: { value: 0 }, rim: { value: new THREE.Color(0x8fb4ff) }, hero: { value: new THREE.Vector3(0, -999, 0) } };

export const NOISE = /* glsl */ `
float h31(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return .5*vn(p)+.27*vn(p*2.1)+.15*vn(p*4.3)+.08*vn(p*8.7);}
vec3 h33(vec3 p){p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));return fract(sin(p)*43758.5453);}
vec2 voro(vec3 x){vec3 n=floor(x),f=fract(x);float a=8.,b=8.;for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec3 g=vec3(i,j,k),r=g+h33(n+g)-f;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(vec2(a,b));}
`;
// each kind sets h (height), may change col, rgh (roughness), emi
const KINDS = {
  none: '',
  fur: 'float n=vn(vec3(p.x*26.,p.y*7.,p.z*26.)),n2=vn(vec3(p.x*60.,p.y*16.,p.z*60.));h=(n+n2*.6)*.016*vDet;col*=mix(1.,.72+.5*n+.18*n2,vDet);rgh=mix(.85,.78,vDet);',
  shark: 'float n=fbm(p*3.),n2=vn(p*46.);h=n2*.004+n*.012;col*=.84+.32*n;col*=.95+.1*n2;rgh=.38+.22*n;',
  rock: 'vec2 v=voro(p*1.1);float n=fbm(p*2.6),c=smoothstep(.0,.13,v.y-v.x);h=n*.22+c*.1+vn(p*14.)*.025;col*=(.55+.75*n)*(.45+.55*c);col=mix(col,vec3(.16,.3,.07),smoothstep(.55,.8,fbm(p*1.3+4.))*smoothstep(.2,.8,wn.y));rgh=.93;',
  icing: 'float n=fbm(p*1.7);h=n*.05;col*=.92+.16*n;rgh=.24;',
  cloud: 'float n=fbm(p*1.6),n2=fbm(p*5.);h=n*.12+n2*.04;col*=.86+.25*n+.08*n2;rgh=.8;',
  cheese: 'vec2 v=voro(p*1.8);float n=fbm(p*2.2),b=smoothstep(.45,.15,v.x);h=n*.07-b*.05;col*=.8+.4*n;col=mix(col,col*vec3(.62,.32,.12),smoothstep(.52,.75,fbm(p*3.4+2.))*.75);rgh=.42+.25*n;',
  scales: 'vec2 v=voro(p*vec3(3.6,3.,3.6));float e=v.y-v.x;h=smoothstep(0.,.32,e)*.045+(1.-v.x)*.03;col*=(.62+.45*smoothstep(0.,.22,e))*(.85+.3*fbm(p*1.5));rgh=.34;',
  lava: 'vec2 v=voro(p*1.15+fbm(p*1.5)*.5);float e=v.y-v.x,n=fbm(p*3.);h=smoothstep(.02,.3,e)*.16+n*.07;float g=smoothstep(.17,.0,e);float pu=.75+.35*sin(uTime*2.+p.y*2.+p.z);col*=(.35+.7*n);emi=(vec3(1.9,.3,.02)*g+vec3(.9,.42,.06)*pow(g,4.))*pu*vDet;rgh=.85;',
  galaxy: 'float n=fbm(p*.9+uTime*.03),m=fbm(p*1.7-uTime*.05+7.);vec3 q=p*9.;vec3 c=floor(q);float s=h31(c);float st=step(.93,s)*smoothstep(.42,.05,length(fract(q)-.5))*(.5+.5*sin(uTime*3.+s*90.));emi=(vec3(.35,.06,.75)*smoothstep(.42,.8,n)+vec3(.0,.42,.75)*smoothstep(.45,.8,m)+vec3(1.,.25,.55)*smoothstep(.6,.85,n*m*2.))*1.15*vDet+vec3(2.6)*st*vDet;h=n*.02;rgh=.22;',
  metal: 'float n=vn(vec3(p.x*3.,p.y*70.,p.z*3.)),r=smoothstep(.55,.8,fbm(p*2.3));h=n*.002;col*=.85+.2*n;col=mix(col,vec3(.32,.13,.05),r*.55*vDet);rgh=.28+.3*r+.12*n;',
  bread: 'float n=fbm(p*2.6),q=vn(p*38.);h=n*.03+q*.006;col*=.74+.42*n;col*=.93+.14*q;rgh=.62;',
  pasta: 'float a=atan(p.x,p.z)*2.;float n=fbm(p*1.6);float w=sin(p.y*17.+n*13.+sin(a*3.+p.y*2.)*2.4);h=w*.045;col*=.72+.32*smoothstep(-1.,.7,w)+.16*n;rgh=.4;',
  licorice: 'float w=sin(p.z*13.+p.y*4.);h=w*.018+fbm(p*4.)*.02;col*=.8+.35*fbm(p*2.);rgh=.16;',
  ice: 'vec2 v=voro(p*1.6);float n=fbm(p*2.);h=(v.y-v.x)*.05+n*.05;col=mix(col,vec3(.9,.97,1.),smoothstep(.5,.8,n)*.7);emi=vec3(.02,.09,.16)*(1.-n)*vDet;rgh=.13+.3*n;',
  sprinkle: 'float n=fbm(p*1.5);h=n*.06;rgh=.26;col*=.9+.2*n;vec3 q=p*3.1;vec3 c=floor(q),f=fract(q)-.5;vec3 r=h33(c)-.5;vec3 d=normalize(r+.01);f-=r*.35;f-=d*clamp(dot(f,d),-.22,.22);float s=smoothstep(.1,.07,length(f))*step(.25,h31(c+3.))*vDet;vec3 pc=.5+.5*cos(6.283*(h31(c+9.)+vec3(0.,.33,.67)));col=mix(col,pc*pc*1.1,s);h+=s*.035;',
  leaf: 'float n=fbm(p*4.);h=n*.06;col*=.62+.75*n;rgh=.7;',
  velvet: 'float n=vn(p*30.);h=n*.006;col*=.9+.2*n;rgh=.75;',
};

export function skin(kind = 'none', o = {}) {
  const phys = o.clearcoat || o.transmission || o.sheen || o.iridescence;
  const { rim = 0.5, bump = 1, scale = 1, uniforms, nodet, wind, fade, kind: _k, ...rest } = o;
  const m = new (phys ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({ vertexColors: true, roughness: 0.6, ...rest });
  if (rest.sheenColor) m.sheenColor = new THREE.Color(rest.sheenColor);
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = U.time; s.uniforms.uRim = U.rim; if (uniforms) Object.assign(s.uniforms, uniforms);
    if (fade) { s.uniforms.uHero = U.hero; s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n{vec3 H=(viewMatrix*vec4(uHero,1.)).xyz,F=-vViewPosition;float k=smoothstep(4.5,1.5,-F.z);if(uHero.y>-900.&&F.z>H.z+1.){vec3 hd=normalize(H);float d=length(F-hd*dot(F,hd));k=max(k,smoothstep(3.6,2.2,d)*.86);}float b=fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))));if(b<k)discard;}').replace('#include <common>', '#include <common>\nuniform vec3 uHero;'); }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBind;varying float vDet;varying vec3 vWn;\n#ifdef HASDET\nattribute float aDet;\n#endif\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvBind=position;\n#ifdef HASDET\nvDet=aDet;\n#else\nvDet=1.;\n#endif\n
#ifdef USE_INSTANCING
vWn=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*objectNormal);
#else
vWn=normalize(mat3(modelMatrix)*objectNormal);
#endif
${o.wind ? 'float wk=max(0.,position.y-.6)*'+o.wind.toFixed(3)+';transformed.x+=sin(uTime*1.4+instanceMatrix[3].x*.7+position.y*.5)*wk;transformed.z+=cos(uTime*1.1+instanceMatrix[3].z*.6)*wk*.7;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vBind;varying float vDet;varying vec3 vWn;uniform float uTime;uniform vec3 uRim;${NOISE}
vec3 bumpN(vec3 pos,vec3 N,float h){vec3 sx=dFdx(pos),sy=dFdy(pos);vec3 r1=cross(sy,N),r2=cross(N,sx);float d=dot(sx,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*N-g);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nfloat h=0.;float rgh=roughness;vec3 emi=vec3(0.);vec3 col=diffuseColor.rgb;vec3 wn=normalize(vWn);{vec3 p=vBind*${scale.toFixed(3)};${KINDS[kind]}}diffuseColor.rgb=col;`)
      .replace('#include <roughnessmap_fragment>', kind === 'none' ? '#include <roughnessmap_fragment>' : 'float roughnessFactor=clamp(rgh,.05,1.);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${kind === 'none' ? '' : `normal=bumpN(-vViewPosition,normal,h*${(bump / scale).toFixed(3)});`}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance+=emi;{float fr=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.);totalEmissiveRadiance+=uRim*fr*${rim.toFixed(2)}*(.35+.65*wn.y*.5+.32);}`);
  };
  m.defines = { ...(m.defines || {}), ...(o.nodet ? {} : { HASDET: '' }) };
  m.customProgramCacheKey = () => kind + rim + bump + scale + (o.nodet ? 1 : 0) + (o.wind || '') + (fade ? 'f' : '');
  return m;
}
// plain helpers for accessories (no aDet attribute, flat colour)
export const plain = (color, o = {}) => new (o.clearcoat || o.transmission || o.sheen ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({ color, roughness: 0.5, ...o });
export const det = (kind, color, o = {}) => skin(kind, { vertexColors: false, color, nodet: true, ...o });

// fur shells: copies of a skinned mesh pushed outwards, thinned out by noise
export function furShells(mesh, n = 9, len = 0.06, dens = 70) {
  const g = new THREE.Group();
  for (let i = 1; i <= n; i++) {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, alphaTest: 0.5 }); const f = i / n;
    m.onBeforeCompile = (s) => {
      s.uniforms.uTime = U.time; s.uniforms.uRim = U.rim;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aDet;varying vec3 vB;varying float vD;uniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvB=position;vD=aDet;transformed+=objectNormal*${(f * len).toFixed(4)}*aDet;transformed.y-=${(f * f * len * 0.55).toFixed(4)}*aDet;transformed.x+=sin(uTime*2.+position.y*4.)*${(f * f * len * 0.12).toFixed(5)}*aDet;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vB;varying float vD;uniform vec3 uRim;${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>\nif(vD<.4)discard;vec3 q=vB*${dens.toFixed(1)};vec3 c=floor(q);float r=h31(c);float d=length(fract(q)-.5);if(d>${((1 - f) * 0.75 + 0.12).toFixed(3)}||r<${(f * 0.72).toFixed(3)})discard;diffuseColor.rgb*=${(0.55 + f * 0.75).toFixed(3)}*(.8+.4*r);diffuseColor.a=1.;`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance+=uRim*pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.)*.22;`);
    };
    m.customProgramCacheKey = () => 'shell' + i + n + len + dens;
    const s = new THREE.SkinnedMesh(mesh.geometry, m); s.bind(mesh.skeleton, mesh.bindMatrix); s.frustumCulled = false; g.add(s);
  }
  return g;
}
