// Estimated from the inbound POV. Chainage and lateral offsets use the outbound track frame.
export const streetDetails = {
  // crossing, lateral offset, vehicle type, paint, lane offset, road level
  waiting: [
    [578, -17, 0, 0, 2.35, 0.937],
    [578, 17.5, 1, 4, 2.25, 0.937],
    [1045, -8.1, 2, 0, 1.22, 0.922],
    [2078, 13.4, 1, 3, 1.12, 0.922],
    [2565, -8.4, 2, 7, 1.1, 0.922],
  ],
  // start, end, lateral offset, spacing, ground level
  lines: [
    [1080, 1280, 8.4, 31, 0],
    [1718, 1840, 8.5, 29, 0],
    [1880, 2050, -4.15, 30, 0],
    [2100, 2360, 8.42, 28, 0],
    [2402, 2542, -4.15, 31, 0],
  ],
  // start, end, lateral offset, height, spacing, ground level
  verges: [
    [616, 708, 8.6, 2.6, 3.1, 0],
    [741, 754, 8.65, 4.6, 3.2, 0],
    [1250, 1320, -4.3, 3.5, 2.4, 0],
    [1330, 1356, 8.8, 4.8, 3.6, 0],
    [1720, 1800, -4.4, 4.6, 3.1, 0],
    [2405, 2480, 8.6, 2.4, 1.7, 0],
  ],
}
