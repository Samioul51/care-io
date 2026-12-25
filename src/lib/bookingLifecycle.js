const providerTransitions = {
  requested: ["accepted", "declined"],
  accepted: ["in_progress"],
  in_progress: ["completed"],
};

const adminTransitions = {
  requested: ["cancelled", "disputed"],
  accepted: ["cancelled", "disputed"],
  in_progress: ["disputed"],
  completed: ["disputed"],
  disputed: ["cancelled", "completed"],
};

export function canTransitionBooking(status, nextStatus, actorRole) {
  const allowed = actorRole === "provider"
    ? providerTransitions[status] || []
    : actorRole === "admin"
      ? adminTransitions[status] || []
      : [];
  return allowed.includes(nextStatus);
}
