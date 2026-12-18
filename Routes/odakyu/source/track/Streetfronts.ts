// Elevations in railway coordinates. +z is the end visible in the inbound video.
// Each string is a bay schedule, ordered along the wall. A dash leaves masonry.
// The two end elevations are independent of the long track-facing wall.
type Design = [front: string, inbound: string, outbound: string, cap: string, depth: number]
// p casement, s small, h high, v stair slit, a arch, g curtain, r ribbon,
// b masonry balcony, t frosted balcony, c open rail, l louvred vent.
const buildings: Record<number, Design> = {
  602: ['--s---', '--s', '---', 'shed', 7],
  1090: ['btbtb', 'bb-', '-pt', 'gallery', 9],
  1192: ['-tt-p', '--p', '-t-', 'step', 7],
  1754: ['c--pp', '-c-', '--v', 'cornice', 8],
  1825: ['-pcp', '-p', 'h-', 'gable', 7],
  1843: ['-sh-', 's-', '--', 'shed', 7],
  1968: ['pc-p', '-c', '--p', 'gallery', 7],
  2059: ['p-s', 'p-', '--', 'gable', 7],
  2091: ['b-c', '-b', 's-', 'brick', 7],
  2211: ['s--s', '-p', '--', 'shed', 8],
  2245: ['p-p-cc', '-s', 'c-', 'gable', 7],
  2306: ['-bbv', '--p', 's--', 'step', 8],
  2331: ['-v-p', '-h', 'p-', 'gable', 7],
  2372: ['p-hh', '-p', '-s', 'cornice', 8],
  2541: ['c-cc', '--v', '-cp', 'tower', 8],
  3040: ['h-p', '--', 'pp', 'shed', 7],
  3270: ['-ss--p', 'v-', '-h', 'parapet', 7],

  // 01:41:26–01:41:16 service gallery, blue landing, cherry stair, black stair core and arches.
  628: ['-s--ss---', '---s', '-s--', 'plant', 11],
  661: ['s-s---p-', '--v-', '-pp-', 'shed', 9],
  707: ['v----s', '-v--', '--v-', 'step', 11],
  756: ['ggg-gg', 'gg-v', 'vggg', 'fin', 9],
  758: ['aa-aa-aa', '-aa-', 'aa-', 'cornice', 12],
  778: ['rrr-v', '-rr', 'rrr', 'plant', 9],
  // 01:40:50–01:41:10 cyan curtain wall above the platform.
  885: ['gggggggggggggggggggg', 'ggggg', 'ggggg', 'truss', 14],
  940: ['rrrrrrrrrr', 'gggg', '-ggg', 'blade', 12],
  971: ['-h-h-h--', '---p', '-v-', 'cornice', 11],
  // 01:40:37–01:40:19 yellow bridge, inset galleries and ochre strip windows.
  1011: ['-pp-p', 'bbbb', '-bv', 'gallery', 12],
  1073: ['v-cc--', '-pp', 'vv-', 'tower', 9],
  1165: ['rrrrrr', 'rrr', '-rr', 'parapet', 11],
  1207: ['p--s-v', 's---', 'v--', 'plant', 8],
  1247: ['ttttt', '-tt', 't--', 'step', 12],
  1290: ['b-tb-t', 't-s', '-tt', 'gallery', 10],
  1510: ['-r-rr-', '--v', '--s', 'fin', 11],
  1660: ['-cbcbc-', '-pp', 'bc-', 'gallery', 12],
  // 01:39:50–01:38:30 low houses, white walk-ups, industrial ventilation, ochre corner.
  1730: ['p--vv', '-v-', '-ps', 'tower', 10],
  1794: ['bb-ttt', '--tt', 'bb-', 'step', 12],
  1841: ['p-pp', '-p', 'p-', 'gable', 7],
  1900: ['-cc-b', '-cc', '-s-', 'cornice', 9],
  1930: ['h-h-p', '--p', 'hh-', 'shed', 10],
  1988: ['ppppppp', '-pp', 'bb-', 'parapet', 10],
  2037: ['v--p-p', 'pp-', '--v', 'tower', 9],
  2120: ['cc-vcc', '-rr', 'v--', 'tower', 12],
  2150: ['-bb-', '---', 'bb-', 'gallery', 9],
  2170: ['lls-l-ls-lls', 'll-s', 's-ll', 'plant', 13],
  2233: ['pp-pp', '-p', 'p-', 'gable', 7],
  2280: ['-t-cc', '-v-', 'tt-', 'blade', 10],
  2358: ['s--p', '--s', '---', 'shed', 7],
  2430: ['cb-cc', '-b-', '--p', 'step', 10],
  2502: ['-p-b', 'p--', '-b-', 'gable', 8],
  2675: ['hh--v-', '-rr', '--p', 'cornice', 10],
  2745: ['bb--c', 'p--', '-cc', 'blade', 9],
  // 01:37:58–01:37:24 elevated section. Window bars, small gables, brick corner loggia.
  2840: ['-ss--', '-p-', 's--', 'plant', 8],
  2890: ['c-bc', '-c', '--b', 'step', 8],
  2982: ['p-cc-p', 'c--', '-pp', 'gallery', 9],
  3065: ['-v-s-', '-s-', '---', 'parapet', 8],
  3150: ['-h--ps', '-pp', '-v', 'gable', 9],
  3234: ['bbb--bb', '-bb', 'bb-', 'brick', 11],
  3333: ['-pp-hp', 'pp-', '-h-', 'shed', 10],
  3420: ['-ctt-', '-cc', 't--', 'blade', 11],
}
type Box = (
  c: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  l: number,
  kind?: string,
) => void
type Bar = (c: number, a: number[], b: number[], size: number) => void
const steel = 0x41494c,
  al = 0xa6adaa,
  cream = 0xe5e2d6
export function streetfront(
  m: number,
  span: number,
  floors: number,
  c: number,
  base: number,
  X: (x: number) => number,
  box: Box,
  bar: Bar,
) {
  const [front, inbound, outbound, cap, depth] = buildings[m]
  const house = floors <= 3
  const roof = base + floors * 3.2,
    half = span / 2
  const masonry =
    cap === 'brick' || m === 1165 || m === 1073 || m === 2120 || m === 2150
      ? 'brick'
      : m === 2170 || m === 628
        ? 'sheetWall'
        : house ? 'renderedWall' : 'tiledWall'
  const body = (
    col: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    l: number,
    kind = 'box',
  ) => box(col, X(x), y, z, w, h, l, kind)
  const line = (
    col: number,
    x: number,
    y: number,
    z: number,
    x2: number,
    y2: number,
    z2: number,
    w: number,
  ) => bar(col, [X(x), y, z], [X(x2), y2, z2], w)
  const tower = cap === 'tower' || cap === 'fin'
  const step = cap === 'step' ? 1.45 : 0
  const top = step ? roof - 3.2 : roof
  body(c, depth / 2, top / 2 - 4, 0, depth, top + 8, span, masonry)
  if (step) body(c, (depth + step) / 2, roof - 1.6, 0, depth - step, 3.2, span - 2 * step, masonry)
  if (tower) {
    const z = half - 1.48
    body(
      m === 756 ? 0x30383d : m === 1073 ? 0x8f554c : c,
      0.2,
      roof * 0.5 + 0.9,
      z,
      2.45,
      roof + 2.6,
      3.08,
      masonry,
    )
    for (let k = 0; k < floors; k++)
      body(0x233a41, -1.05, base + 1.6 + k * 3.2, z, 0.07, 2.7, m === 756 ? 2.64 : 0.55, 'window')
    for (const dz of [-1.46, 1.46])
      body(al, -1.08, roof / 2 + 0.8, z + dz, 0.2, roof + 2.6, 0.09, 'alloy')
  }
  if (house && base > -2 && m !== 602) {
    // High garden walls with a recessed gate and individual concrete capstones.
    const gate = -half + 1.66
    body(0x656760, -1.85, 0.24, 0, 3.7, 0.26, span, 'paving')
    for (let i = 0; i < Math.floor(span / 0.9); i++) {
      const z = -half + 0.45 + i * 0.9
      if (Math.abs(z - gate) < 1.19) continue
      body(0x92928b, -3.25, 0.8, z, 0.16, 1.82, 0.898, 'concrete')
      body(0xb4b3a6, -3.25, 1.76, z, 0.24, 0.092, 0.897)
    }
    for (let i = 0; i < 16; i++)
      body(0x514d48, -3.24, 0.98, gate - 0.86 + i * 0.11, 0.08, 1.31, 0.075, 'alloy')
    for (const z of [gate - 0.99, gate + 0.99]) body(c, -3.25, 1.04, z, 0.3, 1.8, 0.29, 'brick')
    body(steel, -3.43, 1.45, gate + 0.99, 0.19, 0.27, 0.43, 'alloy')
    for (const z of [half - 1.4, half - 2.1]) {
      body(al, -0.36, 1.75, z, 0.13, 3.35, 0.13, 'post')
      body(0xb3ad97, -0.42, 1.63, z, 0.32, 0.48, 0.31, 'panel')
    }
  }
  if (cap === 'gable') {
    // Sloped steel sheets with a filled, stepped gable behind each fascia.
    for (let i = 0; i < 24; i++) {
      const dh = (24 - i) * 0.074
      body(c, depth / 2, roof + dh / 2, 0, (depth * (i + 1)) / 24, dh, span, 'panel')
    }
    for (const x of [-0.45, depth + 0.45])
      for (let i = 0; i <= Math.ceil(span / 0.21); i++) {
        const z = -half - 0.25 + i * 0.21
        line(steel, x, roof - 0.1, z, depth / 2, roof + 1.89, z, 0.235)
      }
  } else {
    const lip = cap === 'cornice' ? 0.64 : cap === 'brick' ? 0.82 : 0.22
    body(
      cap === 'brick' ? c : cap === 'plant' ? steel : cream,
      (depth + step) / 2,
      roof + 0.12,
      0,
      depth - step + lip * 2,
      0.25,
      span - 2 * step + lip * 2,
      'panel',
    )
    if (step) body(cream, depth / 2, top + 0.08, 0, depth + 0.44, 0.16, span + 0.48)
    if (cap === 'plant' || cap === 'blade') {
      body(0xbabbb4, depth * 0.65, roof + 1.54, span * 0.16, 3.7, 2.9, span * 0.39, 'rib')
      for (let j = 0; j < 3; j++) {
        body(0xc8c9c3, 2.2, roof + 0.72, -half + 2 + j * 1.65, 1.32, 1, 1.51, 'panel')
        body(steel, 2.2, roof + 1.28, -half + 2 + j * 1.65, 0.97, 0.17, 0.97, 'post')
      }
    }
  }
  for (const end of [0, 1, -1]) {
    const pattern = end === 0 ? front : end === 1 ? inbound : outbound
    const length = end ? depth : span
    // u along facade, out positive toward exterior. All panes sit behind trim.
    function part(
      col: number,
      u: number,
      y: number,
      out: number,
      w: number,
      h: number,
      d: number,
      kind = 'box',
    ) {
      if (end) body(col, u + depth / 2, y, end * (half + out), w, h, d, kind)
      else body(col, -out, y, u, d, h, w, kind)
    }
    const trim =
      m === 3234 || cap === 'gable' ? 0x422f28 : m === 758 ? cream : cap === 'truss' ? 0x57878a : steel
    const bay = length / pattern.length
    for (let k = 0; k < floors; k++) {
      const y = base + k * 3.2
      const topInset = k === floors - 1 ? step : 0
      const gallery = pattern.includes('b') || pattern.includes('t')
      if (gallery && k > 0 && !topInset) part(c, 0, y + 0.08, 0.04, length - 0.04, 0.17, 0.34, masonry)
      if (m === 1165 || cap === 'brick' || cap === 'truss')
        part(c, 0, y + 0.22, 0.15, length + 0.32, cap === 'truss' ? 0.21 : 0.53, 0.36, masonry)
      for (let j = 0; j < pattern.length; j++) {
        const u = (j + 0.5) * bay - length / 2
        let type = pattern[j]
        if (!end && tower && u + bay * 0.5 > half - 3.02) continue
        if (topInset && (end ? u - bay / 2 < -depth / 2 + step : Math.abs(u) + bay / 2 > half - step))
          continue
        if (type === '-' || (!end && m === 628 && k === 1)) continue
        if (k === 0 && base > -2 && 'tbc'.includes(type)) type = 'p'
        const balcony = 'tbc'.includes(type)
        const curtain = type === 'g',
          strip = type === 'r',
          vent = type === 'l',
          arch = type === 'a' && k < 2
        const width =
          bay *
          (curtain
            ? 0.99
            : strip
              ? 0.97
              : vent
                ? 0.77
                : type === 'v'
                  ? 0.19
                  : type === 's'
                    ? 0.36
                    : balcony
                      ? 0.68
                      : type === 'h'
                        ? 0.8
                        : 0.54)
        const h = curtain
          ? 2.96
          : strip
            ? 1.65
            : type === 'v'
              ? 2.48
              : type === 's'
                ? 0.65
                : type === 'h'
                  ? 0.83
                  : balcony
                    ? 2.22
                    : arch
                      ? 1.32
                      : 1.43
        const yc = y + (type === 's' || type === 'h' ? 2.17 : balcony ? 1.32 : arch ? 1.19 : 1.69)
        const tint = (m + k * 17 + j * 11 + end + 1) % 7
        const pane = curtain
          ? m === 756
            ? 0x20343c
            : [0x278e91, 0x56aaa8, 0x3f9896][tint % 3]
          : [0x536569, 0x263338, 0x98a09b, 0x60767d, 0x435159, 0x344750, 0x798485][tint]
        const put = (
          col: number,
          du: number,
          dy: number,
          o: number,
          w: number,
          hh: number,
          d: number,
          kind = 'alloy',
        ) => part(col, u + du, yc + dy, o - topInset, w, hh, d, kind)
        put(trim, 0, 0, 0.035, width + 0.09, h + 0.11, 0.12)
        put(vent ? steel : pane, 0, 0, 0.113, width, h, 0.054, vent ? 'alloy' : 'window')
        const leaves = strip ? 3 : curtain || type === 's' || type === 'v' ? 1 : 2
        for (let i = 1; i < leaves; i++) put(trim, width * (i / leaves - 0.5), 0, 0.16, 0.051, h, 0.07)
        if (!vent && !curtain && !arch && type !== 'v' && h > 1 && tint % 3 === 1) {
          // A partially drawn blind on one sash, recessed behind the frame.
          const hh = h * (0.25 + 0.075 * tint)
          put(0xbdb7aa, -width * 0.25, (h - hh) / 2, 0.145, width * 0.46, hh, 0.016, 'panel')
          put(0x827b70, -width * 0.25, h / 2 - hh, 0.157, width * 0.46, 0.045, 0.024)
        }
        if (house && k > 0 && type !== 's') {
          put(steel, 0, h * 0.5 + 0.16, 0.32, width + 0.44, 0.081, 0.72)
          for (const s of [-1, 1]) put(al, s * width * 0.42, h * 0.5 + 0.055, 0.22, 0.064, 0.21, 0.46)
        }
        if (vent) for (let i = 0; i < 11; i++) put(al, 0, (i - 5) * 0.126, 0.21, width, 0.048, 0.16)
        if (arch) {
          for (const sign of [-1, 1]) put(cream, sign * width * 0.5, 0, 0.165, 0.094, h, 0.18)
          for (const sign of [-1, 1]) put(al, sign * width * 0.24, 0, 0.164, 0.054, h, 0.08)
          const r = Math.min(width / 2, 1.03)
          for (let i = 0; i < 25; i++) {
            const a = ((i + 0.5) / 25) * 2 - 1,
              dh = r * Math.sqrt(1 - a * a)
            put(pane, a * r, h / 2 + dh / 2, 0.113, (2 * r) / 25 + 0.003, dh, 0.054, 'window')
            put(cream, a * r, h / 2 + dh, 0.16, (2 * r) / 25 + 0.05, 0.103, 0.21)
          }
        }
        if (!balcony && !vent && !curtain && !strip) {
          put(al, 0, -h * 0.5 - 0.075, 0.165, width + 0.19, 0.079, 0.35)
          if ((m === 2982 || m === 3150 || m === 1841 || m === 2233) && k < 3) {
            for (let i = 0; i < 8; i++)
              put(steel, (i / 7 - 0.5) * width, -0.14, 0.3, 0.025, h * 0.87, 0.03)
            put(steel, 0, h * 0.35, 0.3, width + 0.08, 0.046, 0.07)
          }
        }
        if (curtain || strip) {
          put(trim, width * 0.5, 0, 0.19, 0.076, h + 0.14, 0.23)
          if (curtain) put(trim, 0, 0.79, 0.18, width, 0.066, 0.12)
        }
        if (balcony) {
          const reach = type === 'c' ? 0.83 : m === 3234 ? 1.78 : 1.42
          const rail = type === 't' ? 0x8da8a6 : m === 3234 ? 0x98493b : c
          part(c, u, y + 0.14, reach / 2 - topInset, bay, 0.19, reach + 0.08, masonry)
          if (type !== 'c')
            part(
              rail,
              u,
              y + 0.68,
              reach - topInset,
              bay - 0.04,
              0.84,
              0.12,
              type === 't' ? 'window' : masonry,
            )
          else
            for (let i = 0; i < 12; i++)
              part(
                trim,
                u + bay * ((i + 0.5) / 12 - 0.5),
                y + 0.7,
                reach - topInset,
                0.026,
                1,
                0.032,
                'alloy',
              )
          part(trim, u, y + 1.19, reach - topInset, bay, 0.064, 0.094, 'alloy')
          if (m === 3234 || type === 'c') {
            for (const s of [-1, 1]) {
              const x = u + s * (bay / 2 - 0.055)
              part(trim, x, y + 1.19, reach / 2, 0.057, 0.059, reach, 'alloy')
              for (let i = 0; i < 8; i++)
                part(trim, x, y + 0.69, (reach * i) / 8, 0.033, 1, 0.033, 'alloy')
              if (m === 3234) part(c, x, y + 1.6, 0.27, 0.18, 3.2, 0.52, 'brick')
            }
          } else
            for (const s of [-1, 1])
              part(
                type === 't' ? al : c,
                u + s * (bay / 2 - 0.055),
                y + (type === 't' ? 0.72 : 1.65),
                reach / 2 - topInset,
                0.096,
                type === 't' ? 1 : 3.2,
                reach,
                masonry,
              )
          if (tint < 3) {
            put(cream, width * 0.31, -0.66, reach * 0.49, 0.73, 0.57, 0.39, 'panel')
            for (let i = 0; i < 6; i++)
              put(steel, width * 0.31, -0.81 + i * 0.066, reach * 0.49 + 0.2, 0.61, 0.027, 0.035)
          }
        }
      }
    }
    if (!end && cap === 'truss') {
      for (let j = 0; j < 6; j++)
        for (let k = 0; k + 3 <= floors; k += 3) {
          const z = -half + (j * span) / 6,
            y = base + k * 3.2
          for (const s of [-1, 1])
            line(
              0x91b9b6,
              -0.39,
              y,
              z + (s < 0 ? span / 6 : 0),
              -0.39,
              y + 9.6,
              z + (s > 0 ? span / 6 : 0),
              0.185,
            )
        }
    }
    if (end || cap === 'truss' || m === 707 || m === 661) continue
    // Separate street-level entrances and building services.
    const door = -half + 1.66
    if (base > -2 && m !== 758 && m !== 628 && m !== 602 && m !== 885) {
      part(steel, door, base + 1.4, 0.24, 2.44, 2.81, 0.53)
      if (cap === 'plant' || cap === 'shed') {
        for (let i = 0; i < 22; i++)
          part(0x999d98, door, base + 0.14 + i * 0.12, 0.54, 2.31, 0.108, 0.061, 'alloy')
      } else {
        part(0x344e55, door, base + 1.36, 0.53, 2.19, 2.5, 0.066, 'window')
        for (const x of [-0.13, 0.13]) part(al, door + x, base + 1.4, 0.61, 0.045, 0.74, 0.09, 'alloy')
      }
      part(steel, door, base + 2.91, 0.81, 3.03, 0.14, 1.74, 'alloy')
      part(al, door + 1.33, base + 1.57, 0.26, 0.2, 0.36, 0.23, 'alloy')
      if (house) part(cream, door, base + 0.49, 0.58, 2.56, 0.36, 1.2, 'concrete')
    }
    if (cap !== 'truss' && cap !== 'brick') {
      part(al, half - 0.31, top / 2, 0.27, 0.125, top, 0.125, 'post')
      for (let y = 1; y < top; y += 3.2) part(steel, half - 0.31, y, 0.17, 0.18, 0.076, 0.38)
    }
  }
}
