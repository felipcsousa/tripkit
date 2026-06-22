export interface TravelerMatchCandidate {
  id: string
  full_name: string
  email: string
  phone: string
  submission_count: number
  matched_by: "email" | "phone"
}

export interface TravelerDraft {
  full_name: string
  email: string
  phone: string
}