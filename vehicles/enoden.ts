import { coach } from './body'
export function localCar(destination = '藤沢', index = 0) {
  const car = coach('enoden', index === 0 || index === 3, destination, index === 3)
  return car
}
