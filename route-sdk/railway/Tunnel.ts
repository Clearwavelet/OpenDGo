import * as T from 'three'

type At = (x: number, y: number) => T.Vector3
type Beam = (color: number, x: number, y: number, w: number, h: number, endX?: number) => void
type Post = (color: number, x: number, y: number, w: number, h: number, l?: number) => void
type Section = {
  j: number
  a: At
  b: At
  outer: number
  far: number
  split: boolean
  edge: number
  station: boolean
  shield: boolean
  beam: Beam
  post: Post
}

// Continuous metric UVs across chunks. The lamp irradiance repeats at the
// actual fixture spacing without adding a shadow-casting light per fitting.
export function liningMaterial(map?: T.Texture) {
  const m = new T.MeshStandardMaterial({
    map: map ?? null,
    bumpMap: map ?? null,
    bumpScale: 0.046,
    side: T.DoubleSide,
    roughness: 0.87,
    vertexColors: true,
  })
  m.onBeforeCompile = (s) => {
    const decl = 'varying vec3 tunnelUV;\n'
    s.vertexShader =
      decl +
      'attribute vec3 lining;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    tunnelUV=lining;`,
      )
    s.fragmentShader =
      decl +
      `
    float seam(float x){
     float d=max(fwidth(x),.0001);
     return (1.-smoothstep(.006,d+.006,abs(fract(x+.5)-.5)))*(1.-smoothstep(.08,.55,d));
    }
  ` +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
    #include <color_fragment>
    float s=tunnelUV.x,v=tunnelUV.y,mode=tunnelUV.z;
    float ring=step(1.5,mode);
    float roof=step(.5,mode)-ring;
    float y=mix(v,3.74+3.35*sin(v),ring);
    float joint=seam(s/mix(5.,1.25,ring));
    float groove=1.-smoothstep(.018,.093+fwidth(s),abs(mod(s+.625,1.25)-.625));
    float fastener=length(vec2(abs(mod(s+.625,1.25)-.625)-.14,(fract(v*4.45634)-.5)*.68));
    float bolt=1.-smoothstep(.027,.046+fwidth(s),fastener);
    float sharp=1.-smoothstep(.02,.12,fwidth(s));
    diffuseColor.rgb*=1.-ring*sharp*(.38*groove+.56*bolt);
    float panel=seam(mix(v/1.17,v*1.90986+.5*mod(floor(s/1.25),2.),ring));
    float weep=pow(max(0.,sin(s*2.8+sin(s*4.9))*.58+.4),4.)*(1.-smoothstep(25.,65.,length(vViewPosition)));
    float grime=mix(.48,1.,smoothstep(.45,2.55,y));
    float wet=weep*smoothstep(1.,6.,y);
    diffuseColor.rgb*=grime*(1.-.38*joint-.22*panel)*(1.-wet*.28);
    float along=mod(s+5.,10.)-5.;
    float dy=roof>.5?1.8:abs(y-5.25);
    float spill=1./(1.+along*along*.31+dy*dy*.68);
    float bounce=.028+.045*roof+.32*spill;
    diffuseColor.rgb*=mix(1.,.68,ring);
  `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
    #include <roughnessmap_fragment>
    roughnessFactor-=.34*wet;`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `
    #include <emissivemap_fragment>
    totalEmissiveRadiance+=diffuseColor.rgb*bounce*vec3(1.,.93,.8);`,
        )
  }
  return m
}

export function tunnelChunk() {
  const positions: number[] = [],
    uv: number[] = [],
    coords: number[] = [],
    tints: number[] = [],
    idx: number[] = []
  function section({ j, a, b, outer, far, split, edge, station, shield, beam, post }: Section) {
    const ring = shield && split && !station
    const mid = (outer + far) / 2
    const lamp = 0xfff5dd,
      wire = 0x242322,
      metal = 0x87887f
    function strip(mode: number, col: number, points: number[][]) {
      const c = new T.Color(col)
      const offsets =
        mode === 2
          ? [-1.25, -1.21, -1.18, -1.15, -0.1, -0.07, -0.04, 0, 0.04, 0.07, 0.1, 1.15, 1.18, 1.21, 1.25]
          : [-1.25, 1.25]
      for (let k = 0; k < points.length; k++) {
        const [x, y, u, v] = points[k]
        const n = positions.length / 3
        for (const [i, d] of offsets.entries()) {
          const s = j * 2.5 + d
          // Rebated joints and raised shoulders at both ends of each 1.25 m ring.
          const gap = Math.min(Math.abs(d), 1.25 - Math.abs(d))
          const dr = mode === 2 ? (gap < 0.01 ? 0.027 : gap < 0.08 ? -0.038 : 0) : 0
          const px = x + dr * Math.cos(v),
            py = y + dr * Math.sin(v),
            pu = u + dr * Math.cos(v)
          const point = a(px, py).lerp(b(pu, py), (d + 1.25) / 2.5)
          positions.push(point.x, point.y, point.z)
          coords.push(s, v, mode)
          uv.push(s / 5, v * (mode === 2 ? 0.65 : 0.2))
          tints.push(c.r, c.g, c.b)
          const cur = n + i,
            prev = cur - offsets.length
          if (k && i) idx.push(prev - 1, prev, cur - 1, cur - 1, prev, cur)
        }
      }
    }
    if (!station) {
      strip(1, 0x88847d, [
        [-edge, 7.14, -edge, 0],
        [outer + edge, 7.14, far + edge, outer + 2 * edge],
      ])
      if (split && !ring) {
        for (const [x, u] of [
          [2.235, 2.235],
          [outer - 2.235, far - 2.235],
        ])
          strip(0, 0xb6aca0, [
            [x, 0.22, u, 0.22],
            [x, 7.2, u, 7.2],
          ])
      }
    }
    for (const side of [-1, 1]) {
      const x = side < 0 ? -edge : outer + edge,
        u = side < 0 ? -edge : far + edge
      const align = (inset: number) => x - side * inset
      if (!station && !ring)
        strip(0, 0xbbb6ab, [
          [align(0.3), 0.21, u - side * 0.3, 0.21],
          [align(0.3), 7.2, u - side * 0.3, 7.2],
        ])
      if (ring) {
        const cx = side < 0 ? -0.23 : outer + 0.23,
          cu = side < 0 ? -0.23 : far + 0.23
        const arc = []
        for (let k = 0; k <= 40; k++) {
          const t = (k * Math.PI) / 20
          arc.push([cx + 2.45 * Math.cos(t), 3.74 + 3.35 * Math.sin(t), cu + 2.45 * Math.cos(t), t])
        }
        strip(2, 0x908e87, arc)
      }
      if (station) continue
      const line = (c: number, inset: number, y: number, w: number, h: number) =>
        beam(c, align(inset), y, w, h, u - side * inset)
      const at = (c: number, inset: number, y: number, w: number, h: number, l: number) =>
        post(c, align(inset) + (side > 0 ? (far - outer) / 2 : 0), y, w, h, l)
      line(0x7e7973, ring ? 1.23 : 0.78, ring ? 0.925 : 0.72, ring ? 0.68 : 0.88, 0.43)
      line(0xb3a999, ring ? 1.56 : 1.16, ring ? 1.14 : 0.96, 0.1, 0.06)
      line(0x33312d, ring ? 1.27 : 0.78, ring ? 1.14 : 0.962, 0.07, 0.028)
      for (const [y, n] of [
        [ring ? 3.48 : 3.82, 3],
        [ring ? 4.58 : 5.71, 2],
      ]) {
        for (let k = 0; k < n; k++) line(wire, ring ? 0.71 : 0.45, y + k * 0.102, 0.084, 0.079)
        at(metal, ring ? 0.55 : 0.37, y + 0.06, 0.062, 0.48, 0.086)
        at(metal, ring ? 0.69 : 0.51, y - 0.083, 0.43, 0.062, 0.088)
      }
      if (j % 4 === 0) {
        const d = ring ? 0.99 : 0.62
        at(0x444644, d, 5.31, 0.17, 0.25, 1.52)
        at(lamp, d + 0.094, 5.31, 0.088, 0.113, 1.37)
        if (!ring) at(0x676763, 0.41, 5.31, 0.26, 0.09, 0.21)
      }
      if (j % 16 === (side < 0 ? 6 : 14)) {
        at(0x87857e, 0.68, 1.94, 0.44, 1.87, 0.88)
        at(0x514c44, 0.915, 1.95, 0.041, 1.7, 0.76)
        at(0xb3afa1, 0.94, 1.95, 0.026, 1.64, 0.73)
        at(0xb03622, 0.963, 2.31, 0.044, 0.21, 0.39)
        at(lamp, 0.92, 2.94, 0.14, 0.11, 0.28)
        for (let n = 0; n < 5; n++) at(0x4a4742, 0.962, 1.32 + n * 0.064, 0.03, 0.027, 0.49)
      }
      if (split && !ring) {
        const inside = side < 0 ? 2.13 : outer - 2.13
        const end = side < 0 ? inside : far - 2.13
        for (const y of [5.21, 5.31]) beam(wire, inside, y, 0.085, 0.079, end)
        post(metal, inside, 5.24, 0.06, 0.39, 0.057)
        post(metal, inside, 5.12, 0.28, 0.05, 0.065)
      }
      if (!ring && j % 4 === 2) at(0x686763, 0.34, 3.7, 0.077, 6.9, 0.115)
      if (ring) {
        line(0x686867, 1.06, 1.52, 0.04, 0.045)
        line(0xbab7a8, 1.06, 2.02, 0.056, 0.055)
        at(metal, 1.06, 1.5, 0.057, 1.08, 0.063)
        const track = side < 0 ? 0 : mid
        for (const y of [3.71, 3.83, 4.02]) {
          const dx = -side * 1.96
          beam(0x272525, track + dx, y, 0.084, 0.083, track + dx)
        }
        post(0x73746e, track - side * 2.02, 3.88, 0.05, 0.55, 0.083)
        post(0x73746e, track - side * 1.97, 3.63, 0.37, 0.052, 0.085)
        post(0x8e8e89, track, 6.5, 2.64, 0.073, 0.08)
        for (const dx of [-1, 1]) post(metal, track + dx, 6.68, 0.055, 0.43, 0.079)
        post(wire, track, 6.23, 0.065, 0.62, 0.073)
      }
    }
    if (!station && !ring && split && j % 6 === 0) {
      post(0x515149, -0.18, 6.84, 4.82, 0.21, 0.36)
      post(0x8d8b84, 1.97, 4.85, 0.43, 0.12, 0.087)
    }
  }
  function finish(group: T.Group, mat: T.Material) {
    if (!positions.length) return
    const g = new T.BufferGeometry()
    for (const [name, data, size] of [
      ['position', positions, 3],
      ['uv', uv, 2],
      ['lining', coords, 3],
      ['color', tints, 3],
    ] as const)
      g.setAttribute(name, new T.Float32BufferAttribute(data, size))
    g.setIndex(idx)
    g.computeVertexNormals()
    const mesh = new T.Mesh(g, mat)
    mesh.receiveShadow = true
    group.add(mesh)
  }
  return { section, finish }
}
