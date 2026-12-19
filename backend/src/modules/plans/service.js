// Returns the plan covering today, creating it when there is none.
export async function currentPlan({ db, childId, familyId, today, ask, log }) {
  return { id: 0, startDate: today, days: [] };
}

// Pins an activity to a past or present day on first open and returns the day.
export async function openDay({ db, childId, familyId, today, date }) {
  return null;
}

export async function saveFeedback({ db, childId, familyId, today, date, feedback }) {
  return null;
}
