import "server-only"
import { selectTravelerById, selectTravelerByEmail } from "../repositories/travelers"

export async function getTravelerProfile(id: string) {
  return await selectTravelerById(id)
}

export async function findTravelerByEmail(agencyId: string, email: string) {
  return await selectTravelerByEmail(agencyId, email)
}
