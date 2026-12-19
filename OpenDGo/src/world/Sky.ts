import * as T from 'three'
// Sample the upper hemisphere directly, aligning the photographed sun with the shadow camera.
export function skyDome(
  panorama: T.Texture,
  sunDirection: T.Vector3,
  sunset: boolean,
  cloud: number,
  horizon: T.Color,
) {
  panorama.wrapS = T.RepeatWrapping
  panorama.wrapT = T.ClampToEdgeWrapping
  const mat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    depthTest: true,
    uniforms: {
      dusk: { value: Number(sunset) },
      cloud: { value: cloud },
      horizon: { value: horizon },
      panorama: { value: panorama },
      sunDir: { value: sunDirection },
    },
    vertexShader: `varying vec3 ray;
   void main(){
    ray=position;
    vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
    gl_Position=p.xyww;
   }`,
    fragmentShader: `uniform float dusk,cloud;uniform vec3 horizon;uniform sampler2D panorama;uniform vec3 sunDir;varying vec3 ray;
  void main(){
   vec3 d=normalize(ray);
   float u=.603+(atan(d.z,d.x)-atan(sunDir.z,sunDir.x))/6.2831853;
   float v=asin(clamp(d.y,-1.,1.))/3.14159265;
   // atan jumps by one turn. Wrap derivatives before mip selection.
   vec2 uv=vec2(u,.535+max(v,0.)*.91);
   vec2 dx=dFdx(uv), dy=dFdy(uv);
   dx.x-=floor(dx.x+.5); dy.x-=floor(dy.x+.5);
   vec3 sky=textureGrad(panorama,uv,dx,dy).rgb;
   float edge=min(fract(u),1.-fract(u));
   if(edge<.035){
     vec3 bridge=textureGrad(panorama,uv+vec2(.13,0.),dx,dy).rgb;
     sky=mix(bridge,sky,smoothstep(0.,.035,edge));
   }
   sky=mix(sky,vec3(.23,.45,.81),smoothstep(.96,1.,d.y));
   sky=mix(vec3(dot(sky,vec3(.2126,.7152,.0722))),sky,1.44);
   sky*=vec3(.79,1.03,1.28);
   float cosine=max(dot(d,sunDir),0.);
   sky=max(sky,vec3(.035));sky+=vec3(1.,.89,.7)*(.18*pow(cosine,12.)+.46*pow(cosine,170.));
   sky=mix(sky,sky*vec3(1.,.55,.42)+vec3(.38,.105,.02)*pow(cosine,4.),dusk);
   sky=mix(sky,horizon*(.6+.35*dot(sky,vec3(.333))),cloud);
   gl_FragColor=vec4(mix(horizon,sky,smoothstep(-.045,.112,d.y)),1.);
   #include <colorspace_fragment>
  }`,
  })
  const mesh = new T.Mesh(new T.SphereGeometry(1, 40, 20), mat)
  mesh.frustumCulled = false
  mesh.renderOrder = 10
  return mesh
}
