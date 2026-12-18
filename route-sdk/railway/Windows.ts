import * as T from 'three'

// Compact two-character recipe from window_styles.py. Keep glazing opaque so
// windows can share one instanced draw without alpha sorting or room meshes.
export const windowTypes = ['pair', 'balcony', 'lattice', 'vertical', 'small', 'wide', 'store']
export const windowKeys = 'pblvsw'
const up = new T.Vector3(0, 1, 0)
const material = new T.MeshStandardMaterial({ roughness: 0.24, metalness: 0.17, envMapIntensity: 0.68 })

material.onBeforeCompile = (shader) => {
  const vary = `
    varying vec2 paneUv;
    varying vec2 extent;
    varying vec3 viewRay;
    varying vec4 recipe;
  `
  shader.vertexShader =
    vary +
    'attribute vec4 windowData;\n' +
    shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      mat3 basis=mat3(modelViewMatrix)*mat3(instanceMatrix);
      extent=vec2(length(basis[0]),length(basis[1]));
      viewRay=vec3(dot(mvPosition.xyz,normalize(basis[0])),
                   dot(mvPosition.xyz,normalize(basis[1])),
                  -dot(mvPosition.xyz,normalize(basis[2])));
      paneUv=uv;
      recipe=windowData;`,
    )
  shader.fragmentShader =
    vary +
    shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
    float dist=length(viewRay);
    float lod=1.-smoothstep(24.,68.,dist);
    vec2 p=(paneUv-.5)*extent;
    vec2 aa=max(fwidth(p),vec2(.0001));
    if(lod>0.){
      float kind=floor(recipe.x+.5), seed=recipe.y, house=recipe.z;
      float hint=floor(recipe.w+.5);
      bool store=kind==6.;
      vec3 ray=viewRay/max(.025,viewRay.z);
      // Intersect a ray through the aperture with the nearest interior wall.
      vec3 bounds=vec3(extent*.5+vec2(.56,.52),2.4+seed*1.9);
      vec3 origin=vec3(p,0.);
      vec3 t=(bounds-origin*sign(ray))/max(abs(ray),vec3(.0001));
      float hit=min(t.x,min(t.y,t.z));
      vec3 pos=origin+ray*hit;
      vec2 wall=vec2(t.x<hit+.001?pos.z:pos.x,pos.y);
      float light=t.z<=hit?.62:t.x<=hit?.89:pos.y>0.?1.:.42;
      vec3 room=mix(vec3(.145,.128,.10),vec3(.09,.125,.15),house)*light;
      room*=1.-.49*pos.z/bounds.z;
      // Decor, furnishing and curtain choice have independent random streams.
      vec3 picks=fract(vec3(seed)*vec3(71.53,193.13,563.71)+house*vec3(23.7,17.1,31.2));
      float style=store?5.+floor(picks.x*2.):floor(picks.x*5.);
      float flip=picks.y>.5?1.:-1.;
      vec3 timber=mix(vec3(.067,.037,.025),vec3(.25,.17,.092),picks.z);
      vec3 fabric=mix(vec3(.042,.096,.119),vec3(.24,.115,.058),picks.y);
      room*=mix(vec3(1.27,1.07,.88),vec3(.92,1.06,1.3),picks.z);
      if(t.y>hit){
        float u=wall.x*flip;
        vec2 art=abs(vec2(u-.45+picks.z,wall.y-.19-picks.y*.29));
        if(style==1.||style==3.){
          // Tall bookcase or shoji screen on the rear wall.
          if(abs(u)<1.14 && t.z<=hit){
            vec2 grid=fract(wall*vec2(2.2,3.4));
            room=style==3.?vec3(.32,.29,.22):mix(timber,fabric,fract(floor(u*12.)*.61));
            if(grid.x<.07||grid.y<.1)room=timber*.54;
          }
        }else if(max(art.x/.39,art.y/.28)<1.)room=art.x>.34||art.y>.23?timber*.46:fabric*1.6;
        if(pos.y<-.45-picks.y*.37)room*=vec3(.54,.39,.26);
        if(store && pos.y<.72)room*=mix(.36,1.65,step(.18,fract(pos.y*3.)));
      }
      float shelfZ=.72+picks.y*1.32;
      if(hit>shelfZ){
        vec2 q=p+ray.xy*shelfZ;
        q.x=q.x*flip+(picks.z-.5)*extent.x*.73;
        if(style==0.){
          // Sofa and cushions.
          if(abs(q.x)<.95 && q.y<-.14)room=fabric*(.72+.22*step(.05,fract(q.x*1.7)));
          if(length((q-vec2(.47,-.17))*vec2(4.,6.))<1.)room=timber*1.6;
        }else if(style==1.||style==6.){
          // Desk, monitor and stand.
          if(abs(q.x)<.76 && abs(q.y+.27)<.04)room=timber;
          if(abs(q.x)<.05 && q.y>-.27 && q.y<.1)room=vec3(.032);
          if(abs(q.x)<.32 && abs(q.y-.04)<.19)room=vec3(.026,.046,.062);
        }else if(style==2.||style==5.){
          // Storage or shop display.
          if(abs(q.x)<(store?extent.x*.46:.67)){
            if(q.y<-.26)room=timber;
            float book=fract(q.x*8.),id=floor(q.x*8.);
            float h=.12+.22*fract(id*.618+picks.y);
            if(q.y>=-.26 && q.y<h-.26 && book<.88)room=mix(fabric,vec3(.32,.27,.2),fract(id*.37));
          }
        }else if(style==3.){
          if(abs(q.x)<.72 && abs(q.y+.48)<.055)room=timber;
          if(abs(q.x-.46)<.026 && q.y<.2)room=timber;
          if(abs(q.x-.46)<.17-.18*q.y && abs(q.y-.21)<.115)room=vec3(.56,.44,.27);
        }else{
          if(abs(q.x)<.92 && q.y<-.24)room=timber;
          if(abs(q.x)<.54 && abs(q.y-.14)<.29)room=vec3(.018,.028,.039);
        }
      }
      // Pot and offset foliage on a second plane closer to the sill.
      if(picks.y>.46 && hit>.36){
        vec2 pot=p+ray.xy*.36;
        pot.x-=flip*.29*extent.x;
        pot.y+=extent.y*.5;
        if(abs(pot.x)<.074+.17*pot.y && pot.y<.17)room=vec3(.31,.17,.085);
        if(length((pot-vec2(.041,.295))*vec2(9.,6.4))<1.||
           length((pot-vec2(-.075,.235))*vec2(10.,10.))<1.)room=vec3(.048,.13,.051);
      }
      // Curtain plane is set behind the glass. Limit displacement at grazing angles.
      vec2 cloth=p+ray.xy*min(hit,.105);
      float opening=hint==4.?.13:seed<.17?0.:seed<.67?.12+1.06*seed:1.8;
      float fold=cos(cloth.x*51.+seed*8.);
      float coverage=smoothstep(-aa.x,aa.x,abs(cloth.x)-opening*extent.x*.5);
      vec3 linen=mix(vec3(.33,.31,.26),vec3(.17,.24,.26),fract(seed*7.));
      linen*=.88+.15*fold*(1.-smoothstep(.025,.095,aa.x))+.08*cloth.y;
      if(hint==3. || (seed>.85 && hint!=4. && !store)){
        coverage=step((.34-seed*.76)*extent.y,cloth.y);
        linen=vec3(.235,.23,.212)*(.96+.22*cos(cloth.y*94.)*(1.-smoothstep(.012,.052,aa.y)));
      }
      if(!store)room=mix(room,linen,.91*coverage);
      float grazing=1.-clamp(viewRay.z/dist,0.,1.);
      vec3 glass=mix(room,outgoingLight,.21+.56*grazing*grazing);
      // Sash widths in metres with screen-space filtering for motion.
      float panes=kind==2.?8.:kind==3.?1.:kind==5.?4.:store?max(2.,floor(extent.x/1.22)):2.;
      vec2 edge=.5*extent-abs(p);
      float bar=abs(fract(paneUv.x*panes+.5)-.5)*extent.x/panes;
      float transom=(kind==2.||kind==5.||store)?abs(p.y-.27*extent.y):2.;
      vec2 gap=min(edge-.046,vec2(bar-(kind==2.?.014:.024),transom-.022));
      vec2 clearPane=smoothstep(-aa,aa,gap);
      vec3 frame=hint==2.|| (hint!=1. && house>.48)?vec3(.56,.54,.49):vec3(.065,.057,.049);
      glass*=.79+.21*smoothstep(.0,.12,edge.y);
      outgoingLight=mix(outgoingLight,mix(frame,glass,clearPane.x*clearPane.y),lod);
    }
    #include <opaque_fragment>`,
    )
}

export class WindowBatch {
  private matrices: T.Matrix4[] = []
  private params: number[] = []
  private colors: number[] = []
  add(
    a: T.Vector3,
    b: T.Vector3,
    out: T.Vector3,
    height: number,
    kind: string,
    house: number,
    hint: string,
    tint: number,
  ) {
    const center = a.clone().lerp(b, 0.5).addScaledVector(out, 0.065)
    const rotation = new T.Quaternion().setFromRotationMatrix(
      new T.Matrix4().lookAt(out, new T.Vector3(), up),
    )
    const size = new T.Vector3(a.distanceTo(b), height, 1)
    this.matrices.push(new T.Matrix4().compose(center, rotation, size))
    const seed = Math.sin(center.x * 12.9898 + center.y * 78.233 + center.z * 37.719) * 43758.5453
    this.params.push(
      Math.max(0, windowTypes.indexOf(kind)),
      seed - Math.floor(seed),
      house,
      Math.max(0, '-dfrc'.indexOf(hint)),
    )
    this.colors.push(...new T.Color(tint).toArray())
  }
  flush(group: T.Object3D) {
    if (!this.matrices.length) return
    const geometry = new T.PlaneGeometry()
    geometry.setAttribute('windowData', new T.InstancedBufferAttribute(new Float32Array(this.params), 4))
    const mesh = new T.InstancedMesh(geometry, material, this.matrices.length)
    this.matrices.forEach((m, i) => mesh.setMatrixAt(i, m))
    mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(this.colors), 3)
    mesh.name = 'Interior windows'
    mesh.receiveShadow = true
    group.add(mesh)
  }
}
