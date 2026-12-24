export const MIN_BOOKING_HOURS = 1;
export const MAX_BOOKING_HOURS = 168;

/**
 * Compute the authoritative booking price in whole cents/poisha.
 * Returns null when either input is invalid so callers can reject the request.
 */
export function calculateBookingPrice(duration, pricePerHour) {
  if (
    !Number.isInteger(duration) ||
    duration < MIN_BOOKING_HOURS ||
    duration > MAX_BOOKING_HOURS
  ) {
    return null;
  }

  const hourlyRate = Number(pricePerHour);
  if (!Number.isFinite(hourlyRate) || hourlyRate < 0) {
    return null;
  }

  return Number((duration * hourlyRate).toFixed(2));
}

/**
 * Build the MongoDB filter used to find bookings belonging to the session user.
 * Missing fields are skipped so null values never match legacy documents.
 */
export function getOrderOwnershipFilter(user) {
  if (!user) return [];

  const filters = [];
  if (user.id) {
    filters.push({ userId: String(user.id) });
  }
  if (user.email) {
    filters.push({ email: String(user.email) });
  }
  return filters;
}

export function isOrderOwner(order, user) {
  if (!order || !user) return false;

  const matchesUserId =
    Boolean(order.userId) &&
    Boolean(user.id) &&
    String(order.userId) === String(user.id);
  const matchesEmail =
    Boolean(order.email) &&
    Boolean(user.email) &&
    String(order.email).trim().toLowerCase() ===
      String(user.email).trim().toLowerCase();

  return matchesUserId || matchesEmail;
}
