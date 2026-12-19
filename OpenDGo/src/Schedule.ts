export function schedule<S extends { name: string; signalOnly?: boolean }>(stops: S[], kind: string) {
  if (kind !== 'express') return stops
  const calls = ['代々木上原', '下北沢', '経堂', '成城学園前', '登戸']
  return stops.filter((s, i) => !i || i === stops.length - 1 || s.signalOnly || calls.includes(s.name))
}
