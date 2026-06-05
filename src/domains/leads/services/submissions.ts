import "server-only"
import {
  getSubmissionStats,
  selectSubmissionById,
  selectSubmissionsByTrip,
  selectSubmissionsByTraveler,
} from "../repositories/submissions"
import { selectStatusHistory } from "../repositories/status-history"

export async function listSubmissions(tripGroupId: string) {
  return await selectSubmissionsByTrip(tripGroupId)
}

export async function getSubmission(submissionId: string) {
  return await selectSubmissionById(submissionId)
}

export async function getOtherSubmissionsForTraveler(travelerId: string, excludeTripId: string) {
  return await selectSubmissionsByTraveler(travelerId, excludeTripId)
}

export async function getStatusHistory(submissionId: string) {
  return await selectStatusHistory(submissionId)
}

export async function getStats(tripGroupId: string) {
  return await getSubmissionStats(tripGroupId)
}
