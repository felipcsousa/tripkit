// Shared fixtures for SubmissionsDrawer tests. Lives here so the
// split test files (responsive, eyebrows, status dropdown) can reuse
// the same submission payload without re-declaring it.

export const fetchedSubmission = {
  id: "sub-1",
  trip_group_id: "trip-uuid-1234567890abcdef",
  traveler_id: "trav-1",
  party_size: 1,
  status: "contacted" as const,
  notes: null,
  custom_field_values: { "f-custom-1": "Aventura com snorkel" },
  submitted_at: "2026-06-07T15:21:00Z",
  created_at: "2026-06-07T15:21:00Z",
  updated_at: "2026-06-07T15:21:00Z",
  source: "public_form" as const,
  created_by_user_id: null,
  travelers: {
    id: "trav-1",
    full_name: "Maria Silva",
    email: "maria@example.com",
    phone: "11999998888",
  },
  trip_groups: { name: "Maragogi", agency_id: "agency-1" },
}

export const fetchedResponse = {
  submission: fetchedSubmission,
  others: [],
  history: [],
  formFields: [],
  paymentPlan: null,
  notes: [],
  userNames: {},
}