// Shared fixtures for SubmissionsDrawer tests. Lives here so the
// split test files (responsive, eyebrows, status dropdown) can reuse
// the same submission payload without re-declaring it.

export const fetchedSubmission = {
  id: "sub-1",
  trip_group_id: "trip-uuid-1234567890abcdef",
  status: "contacted" as const,
  notes: null,
  custom_values: { "f-custom-1": "Aventura com snorkel" },
  submitted_at: "2026-06-07T15:21:00Z",
  travelers: {
    id: "trav-1",
    full_name: "Maria Silva",
    email: "maria@example.com",
    phone: "11999998888",
  },
  trips: { name: "Maragogi", slug: "maragogi" },
}

export const fetchedResponse = {
  submission: fetchedSubmission,
  others: [],
  history: [],
  notes: [],
}