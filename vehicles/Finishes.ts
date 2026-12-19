import * as T from 'three'

// Reuse a small, deterministic height field for the moulded desk and brushed trim.
export function cabFinishes(scene: T.Scene, display: T.Texture, left: number) {
  let seed = 731
  function grain(brushed: boolean) {
    const n = 256,
      bytes = new Uint8Array(n * n * 4)
    for (let y = 0; y < n; y++) {
      let line = 0
      for (let x = 0; x < n; x++) {
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
        const sample = seed / 4294967296 - 0.5
        line = brushed ? 0.91 * line + 0.36 * sample : sample
        const p = (y * n + x) * 4
        bytes[p] = bytes[p + 1] = bytes[p + 2] = T.MathUtils.clamp(128 + line * 210, 0, 255)
        bytes[p + 3] = 255
      }
    }
    const tex = new T.DataTexture(bytes, n, n)
    tex.wrapS = tex.wrapT = T.RepeatWrapping
    tex.magFilter = T.LinearFilter
    tex.minFilter = T.LinearMipmapLinearFilter
    tex.generateMipmaps = true
    tex.needsUpdate = true
    return tex
  }
  const polymer = grain(false),
    steel = grain(true)
  scene.traverse((obj) => {
    if (
      !(obj instanceof T.Mesh) ||
      !(obj.material instanceof T.MeshStandardMaterial) ||
      !obj.material.vertexColors
    )
      return
    const mat = obj.material,
      metal = mat.metalness > 0.5
    mat.bumpMap = mat.roughnessMap = metal ? steel : polymer
    mat.roughness = metal ? 0.7 : 1
    mat.bumpScale = metal ? 0.00011 : 0.00022
    // Use metre-scaled planar UVs, including the long ledge below the window.
    const { position, normal, uv } = obj.geometry.attributes
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i),
        y = position.getY(i),
        z = position.getZ(i)
      uv.setXY(
        i,
        5 * (Math.abs(normal.getX(i)) > 0.72 ? z : x),
        5 * (Math.abs(normal.getY(i)) > 0.72 ? z : y),
      )
    }
  })
  const glare = { value: 0 }
  const pane = new T.Mesh(
    new T.PlaneGeometry(1.68 - left, 0.922),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { display: { value: display }, glare, grain: { value: polymer } },
      vertexShader: `varying vec2 pos;void main(){pos=(modelMatrix*vec4(position,1.)).xy;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform sampler2D display,grain;uniform float glare;varying vec2 pos;
  void main(){
    vec2 uv=vec2(.54-pos.x*.875,(-pos.y-.218)*5.);
    vec3 reflection=vec3(0.);
    if(all(greaterThan(uv,vec2(.0)))&&all(lessThan(uv,vec2(1.)))){
      for(int i=-1;i<=1;i++)reflection+=texture2D(display,uv+vec2(.003,.008)*float(i)).rgb/3.;
    }
    float dust=texture2D(grain,pos*2.6).r;
    float haze=texture2D(grain,pos*.065).r;
    float edge=smoothstep(.29,.49,abs(pos.y));
    float alpha=.019+edge*.032+(.035+.095*glare)*length(reflection)+.023*haze*dust;
    gl_FragColor=vec4(vec3(.105,.17,.20)+reflection*.69,alpha);
    #include <colorspace_fragment>
  }`,
    }),
  )
  pane.position.set((1.68 + left) / 2, 0, -1.155)
  scene.add(pane)
  return (open: number) => {
    glare.value = 1 - open
  }
}
