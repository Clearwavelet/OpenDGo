// N02 engineering chainage in metres. DEM orthometric heights in metres.
// Design estimates, constrained by GSI cross-sections and the project longitudinal drawing.
import survey from './short-route.json'
import stops from './short-stations.json'
import ground from './ground.json'
export { survey, stops, ground }
const terrain = (m: number) => {
  const row = ground[Math.round(m / 20)]
  return row.slice(1).sort((a, b) => a - b)[3]
}
const deck = (m: number, clearance: number) => terrain(m) + clearance
const knots = [
  [3770, 35.4],
  [3950, 34.8],
  [4220, 29.4],
  [4430, 29.1],
  [4730, 23.4],
  [4860, 24],
  [5140, 24.8],
  [5330, 25.8],
  [5540, 23.5],
  [5740, 23.5],
  [5920, 28.8],
  [6260, deck(6400, 7.4)],
  [6540, deck(6400, 7.4)],
  [6930, deck(7000, 7.8)],
  [7180, deck(7000, 7.8)],
  [7900, deck(8000, 7.6)],
  [8190, deck(8000, 7.6)],
  [8680, 45.2],
  [9060, deck(9200, 7.2)],
  [9410, deck(9200, 7.2)],
  [9770, 51.4],
  [10500, deck(10600, 7.5)],
  [10740, deck(10600, 7.5)],
  [11000, 46.7],
  [11530, deck(11600, -8.5)],
  [11790, deck(11600, -8.5)],
  [12250, 33.2],
  [12700, deck(12800, 7.5)],
  [12980, deck(12800, 7.5)],
  [13710, deck(13800, 7.6)],
  [14000, deck(13800, 7.6)],
  [14350, 30.3],
  [14620, 30.3],
  [15190, 29.6],
  [15410, 29.6],
  [15780, 22.5],
  [15900, 22.5],
]
export const grades = knots.map(([m, h]) => [m, h - 36])
// Parallel tracks specified as [chainage, local return offset, express down/up offsets, relative express height].
export const layout = [
  [3705, 21, 8.4, 12.6, 0],
  [3870, 13.2, 4.4, 8.8, 0],
  [4110, 13.2, 4.4, 8.8, 0],
  [4230, 21, 8.4, 12.6, 0],
  [4430, 21, 8.4, 12.6, 0],
  [4540, 13.2, 4.4, 8.8, 0],
  [4740, 13.2, 4.4, 8.8, -7.5],
  [4900, 18.4, 4.4, 14, -11.8],
  [5110, 18.4, 4.4, 14, -12],
  [5370, 13.2, 4.4, 8.8, -10],
  [5740, 13.2, 4.4, 8.8, -6],
  [5990, 13.2, 4.4, 8.8, 0],
  [15900, 13.2, 4.4, 8.8, 0],
]
export const covered = [
  [4150, 5980],
  [11480, 12220],
]
export const cuttings = [
  [3930, 4150],
  [5980, 6200],
  [11160, 11480],
  [12220, 12380],
]
export const river = [[14630, 15190]]
export const merges = [[15430, 15575, 15630, 15780]]
export const islands = [6, 7, 8, 11, 14, 18, 19]

// Visual approximations for the first pass. The inbound footage shows a covered
// concourse at Noborito and the enclosed Seijo station around 01:28:30.
export const stationStyles: Record<
  string,
  {
    lining?: number
    accent?: number
    canopy?: number
    fixedLayout?: boolean
    glazed?: boolean
    vault?: boolean
    expressPlatform?: boolean
    hall?: boolean
    screens?: boolean
  }
> = {
  東北沢: { fixedLayout: true, lining: 0xd9c49a, accent: 0x579b9d },
  下北沢: { expressPlatform: true, lining: 0x8a928f, accent: 0x2171aa },
  世田谷代田: { lining: 0xbcaf9b, accent: 0x977259 },
  梅ヶ丘: { canopy: 0xe0d8c4, accent: 0x33615c },
  豪徳寺: { canopy: 0x999e99, accent: 0x4b6275 },
  経堂: { vault: true, hall: true, canopy: 0x858e93 },
  千歳船橋: { canopy: 0xc3c0b5, accent: 0x566976 },
  祖師ヶ谷大蔵: { canopy: 0x848d8a },
  成城学園前: { lining: 0xbdad91, accent: 0x916c47, screens: false },
  喜多見: { canopy: 0x81918b, accent: 0x527d79 },
  狛江: { canopy: 0x898589, accent: 0x586875 },
  和泉多摩川: { canopy: 0x78817d, accent: 0x346b60 },
  登戸: { glazed: true, vault: true, screens: true, hall: true, canopy: 0x646e72, accent: 0x345c77 },
  向ヶ丘遊園: { hall: true, canopy: 0xada298, accent: 0x746356 },
}

// Inbound reference 01:33:38–01:34:10, approximate single-track bore limits.
export const shield = [[5108, 5535]]
