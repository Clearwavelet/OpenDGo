let base = '/'
export function setAssetBase(url: string) {
  base = url
}
export function asset(file: string) {
  return base + 'nature/' + file
}
