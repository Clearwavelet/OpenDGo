import type { Frame } from '../Route'
import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

const vertexShader = `varying vec2 v;
void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`
function pass(uniforms: Record<string, T.IUniform>, fragmentShader: string) {
  return new FullScreenQuad(
    new T.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader: 'varying vec2 v;\n' + fragmentShader,
      depthTest: false,
      depthWrite: false,
    }),
  )
}

// All metering stays on the GPU. The 1x1 ping-pong pair stores exposure between frames.
export function cabCamera(
  renderer: T.WebGLRenderer,
  camera: T.PerspectiveCamera,
  frame: Frame,
  portalM?: number,
) {
  const hdr = renderer.extensions.has('EXT_color_buffer_float')
  const type = hdr ? T.HalfFloatType : T.UnsignedByteType
  const color = new T.WebGLRenderTarget(1, 1, {
    type,
    samples: Math.min(4, renderer.capabilities.maxSamples),
    depthTexture: new T.DepthTexture(1, 1),
  })
  const meter = () => new T.WebGLRenderTarget(1, 1, { type, depthBuffer: false })
  let last = meter(),
    current = meter()
  const size = new T.Vector2()
  const sceneColor = { value: color.texture },
    exposure = { value: last.texture },
    elapsed = { value: 0 }
  const adapt = pass(
    { sceneColor, exposure, elapsed },
    `
 uniform sampler2D sceneColor,exposure;
 uniform float elapsed;
 void main(){
  float light=0.;
  for(int j=0;j<12;j++)for(int i=0;i<16;i++){
   vec2 p=(vec2(float(i),float(j))+.5)/vec2(16.,12.);
   vec3 c=texture2D(sceneColor,.1+.8*p).rgb;
   light+=log(.035+min(dot(c,vec3(.2126,.7152,.0722)),1.));
  }
  float target=clamp(.53*pow(.195/exp(light/192.),.55),.39,.97);
  float prev=texture2D(exposure,vec2(.5)).r;
  float k=prev<.1?1.:1.-exp(-elapsed*(target<prev?4.5:1.65));
  gl_FragColor=vec4(mix(prev,target,k),0.,0.,1.);
 }`,
  )
  const portal = frame(portalM ?? 0)
  const rainClock = { value: -1 },
    pitchAngle = { value: 0 }
  const final = pass(
    {
      sceneColor,
      exposure,
      rainClock,
      pitchAngle,
      depth: { value: color.depthTexture },
      origin: { value: portal.center },
      axis: { value: portalM === undefined ? new T.Vector3() : portal.forward },
      world: { value: camera.matrixWorld },
      inv: { value: camera.projectionMatrixInverse },
      size: { value: size },
    },
    `
 uniform sampler2D sceneColor,exposure,depth;
 uniform mat4 inv,world;
 uniform vec3 origin,axis;
 uniform vec2 size;
 uniform float rainClock,pitchAngle;
 // Intersect the camera ray with the cab glass in eye-relative metres.
 // Rewet each point according to the last time the blade crossed its angle.
 vec3 droplets(vec2 uv){
   vec3 ray=(inv*vec4(uv*2.-1.,1.,1.)).xyz;
   float c=cos(pitchAngle),s=sin(pitchAngle);
   ray.yz=mat2(c,-s,s,c)*ray.yz;
   vec2 p=ray.xy*(-1.175/ray.z);
   if(p.x<-.75||p.x>1.67||abs(p.y)>.46)return vec3(0.);
   vec2 d=p-vec2(.059,-.461);
   float a=atan(-d.x,d.y);
   float t=rainClock*3.6;
   float wet=1.;
   if(length(d)<.786&&length(d)>.284&&a> -1.38&&a<.60){
     float k=acos(clamp((-a-.39)/.99,-1.,1.));
     float age=min(mod(t-k,6.283185),mod(t+k,6.283185));
     wet=smoothstep(.25,5.,age);
   }
   vec2 grid=p*47.;
   vec2 cell=floor(grid);
   vec3 h=fract(vec3(cell.xyx)*vec3(.1031,.11369,.13787));
   h+=dot(h,h.yzx+19.19);
   h=fract((h.xxy+h.yzz)*h.zyx);
   float life=fract(rainClock*(.19+.17*h.z)+h.x);
   float radius=(.065+.13*h.y)*smoothstep(.0,.22,life)*(1.-smoothstep(.85,1.,life));
   if(h.z>wet*.42||radius<.01)return vec3(0.);
   vec2 q=(fract(grid)-.5-(h.xy-.5)*.46+vec2(0.,.075*life))/radius;
   float mask=1.-smoothstep(.67,1.,length(q));
   float shine=1.-smoothstep(.08,.47,length(q-vec2(-.21,.41)));
   return vec3(q*mask*.006,shine*.44-mask*.046);
 }
 vec3 viewAt(vec2 uv){
  vec4 q=inv*vec4(uv*2.-1.,texture2D(depth,uv).r*2.-1.,1.);
  return q.xyz/q.w;
 }
 vec3 slope(vec3 p,vec2 delta){
  vec3 a=viewAt(v+delta)-p,b=p-viewAt(v-delta);
  return abs(a.z)<abs(b.z)?a:b;
 }
 float ssao(){
  vec3 p=viewAt(v);
  if(p.z< -80.)return 1.;
  vec3 n=cross(slope(p,vec2(1./size.x,0.)),slope(p,vec2(0.,1./size.y)));
  n/=max(length(n),1.e-9);
  float radius=clamp(.72*size.y/(-2.*p.z*inv[1][1]),3.,56.);
  float angle=6.283*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
  vec2 dir=vec2(cos(angle),sin(angle));
  float sum=0.;
  for(int i=0;i<16;i++){
   dir=mat2(-.737,.676,-.676,-.737)*dir;
   vec3 diff=viewAt(v+dir*(1.5+radius*float(i)/16.)/size)-p;
   float d=length(diff);
   sum+=max(0.,(dot(n,diff)-.012)/max(.001,d)-.09)*(1.-smoothstep(.25,1.05,d));
  }
  return 1.-min(.45,sum*.105)*(1.-smoothstep(38.,80.,-p.z));
 }
 void main(){
  vec3 drop=rainClock>=0.?droplets(v):vec3(0.);
  vec3 x=texture2D(sceneColor,v+drop.xy).rgb*ssao()*texture2D(exposure,vec2(.5)).r*2.;
  // Approximate the loss of sky light inside the covered approach in world space.
  vec3 offset=(world*vec4(viewAt(v),1.)).xyz-origin;
  float inside=-dot(offset,axis);
  float lateral=abs(dot(offset.xz,vec2(axis.z,-axis.x)));
  float roof=smoothstep(0.,24.,inside)*(1.-smoothstep(58.,120.,inside))
      *(1.-smoothstep(10.,14.,lateral))*(1.-smoothstep(7.,9.,offset.y));
  x*=mix(vec3(1.),vec3(.14,.19,.25),roof*(1.-smoothstep(.38,1.,max(x.r,max(x.g,x.b)))));
  x=max(vec3(0.),x+drop.z);
  vec3 hi=max(x-.65,0.);
  gl_FragColor=vec4(min(x,vec3(.65))+.35*hi/(hi+.35),1.);
  #include <colorspace_fragment>
 }`,
  )
  return (scene: T.Scene, dt: number, cabin?: T.Scene, rainTime = -1, pitch = 0) => {
    rainClock.value = rainTime
    pitchAngle.value = pitch
    renderer.getDrawingBufferSize(size)
    color.setSize(size.x, size.y)
    renderer.setRenderTarget(color)
    renderer.render(scene, camera)
    if (cabin) {
      const clear = renderer.autoClear
      renderer.autoClear = false
      renderer.clearDepth()
      renderer.render(cabin, camera)
      renderer.autoClear = clear
    }
    renderer.setRenderTarget(current)
    elapsed.value = dt
    adapt.render(renderer)
    exposure.value = current.texture
    renderer.setRenderTarget(null)
    final.render(renderer)
    ;[current, last] = [last, current]
  }
}
