import { coach } from './body'
export const fleet = { '5000': { cars: 10 }, '3000': { cars: 8 } }
export function consist(id: keyof typeof fleet, destination: string) {
  const { cars } = fleet[id],
    trailer = coach(id, false, destination)
  return Array.from({ length: cars }, (_, i) =>
    i === 0 || i === cars - 1 ? coach(id, true, destination, i > 0) : trailer.clone(),
  )
}
