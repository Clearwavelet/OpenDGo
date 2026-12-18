import * as T from 'three'

// Row-major from the top. Keys are the initials in walls.py.
export const finishes = 'pstcwm'

export function facadeMaterial(atlas?: T.Texture, boxFinish?: 'plaster' | 'tile' | 'concrete' | 'metal') {
  const mat = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.9 })
  if (!atlas) return mat
  atlas.colorSpace = T.NoColorSpace
  atlas.wrapS = atlas.wrapT = T.ClampToEdgeWrapping
  mat.normalMap = atlas
  if (boxFinish) {
    mat.vertexColors = false // instanceColor supplies the original building tint
    mat.name = 'Facade ' + boxFinish
  }
  mat.customProgramCacheKey = () => 'facade-' + (boxFinish ?? 'mesh')
  mat.onBeforeCompile = (s) => {
    s.vertexShader =
      'attribute vec2 finish; varying vec2 vFinish;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      vFinish=finish;`,
      )
    if (boxFinish) {
      // Unit boxes have a different scale per instance. Reconstruct physical UVs
      // for the shared atlas instead of stretching a single cell across the block.
      s.vertexShader = s.vertexShader.replace('attribute vec2 finish;', '').replace(
        'vFinish=finish;',
        `vec3 span=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        vec2 extent=abs(normal.y)>.5?span.xz:abs(normal.x)>.5?span.zy:span.xy;
        vNormalMapUv=uv*extent;
        vFinish=vec2(${({plaster:0,tile:2,concrete:3,metal:5})[boxFinish]}.0,fract(dot(instanceMatrix[3].xz,vec2(.037,.019))));`,
      )
    }
    s.fragmentShader =
      'varying vec2 vFinish;\n' +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
        float kind=floor(vFinish.x+.5);
        float seed=vFinish.y;
        float detail=(1.-smoothstep(22.,95.,length(vViewPosition)))*step(-.5,kind);
        vec2 metres=vNormalMapUv;
        // Preserve the physical pitch across wide walls, doors and windows.
        float span=kind==2.?1.28:kind==1.?1.44:kind==5.?1.6:kind==4.?1.36:2.4;
        vec2 tile=metres/span+vec2(seed,0.);
        vec2 scale=vec2(256.)/vec2(864.,576.);
        vec2 dx=dFdx(tile)*scale,dy=dFdy(tile)*scale;
        vec2 wallSlope=vec2(0.);
        float finishRough=.9;
        float finishMetal=0.;
        if(detail>0.){
          vec2 cell=vec2(mod(kind,3.),1.-floor(kind/3.));
          vec2 tc=cell/vec2(3.,2.)+(fract(tile)+.0625)*scale;
          vec3 sampleWall=textureGrad(normalMap,tc,dx,dy).rgb;
          // Stop sampling coarse mip levels before adjacent atlas cells bleed.
          float crisp=1.-smoothstep(.035,.095,max(length(dx/scale),length(dy/scale)));
          float relief=detail*crisp;
          float grain=sampleWall.b-.502;
          float foot=1.-smoothstep(.22,.6,metres.y);
          float streak=sin(metres.x*1.8+seed*25.)*sin(metres.x*4.+seed*70.);
          float stain=exp(-max(0.,metres.y-.3)*1.32)*(.12+.05*streak);
          diffuseColor.rgb*=max(.3,1.+grain*1.36*relief);
          diffuseColor.rgb*=1.-detail*(stain+.17*foot);
          wallSlope=(sampleWall.rg-.502)*1.75*relief;
          float rough=kind==2.?.46:kind==5.?.55:kind==4.?.8:.91;
          finishRough=mix(.9,rough-.23*grain*crisp,detail);
          if(kind==5.)finishMetal=.28*detail;
        }`,
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=finishRough;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=finishMetal;')
        .replace('#include <normal_fragment_maps>', 'if(detail>0.) normal=normalize(tbn*vec3(wallSlope,1.));')
  }
  return mat
}
