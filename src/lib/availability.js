const dayNumbers = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

function dhakaParts(date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Dhaka",
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  return Object.fromEntries(parts.map((part) => [part.type, part.value]));
}

export function providerCanCoverBooking(provider, order) {
  if (!provider || !order?.scheduledAt || !Number.isInteger(order.duration)) return false;
  if (provider.verificationStatus !== "verified") return false;
  if (!provider.serviceIds?.includes(String(order.serviceId))) return false;

  const coverageMatch = provider.coverage?.some((coverage) =>
    coverage.division === order.division &&
    coverage.district === order.district &&
    coverage.city === order.city &&
    coverage.areas?.includes(order.area)
  );
  if (!coverageMatch) return false;

  const start = new Date(order.scheduledAt);
  if (Number.isNaN(start.getTime())) return false;
  const parts = dhakaParts(start);
  const day = dayNumbers[parts.weekday];
  const startTime = `${parts.hour}:${parts.minute}`;
  const startMinutes = Number(parts.hour) * 60 + Number(parts.minute);
  const endMinutes = startMinutes + order.duration * 60;
  if (endMinutes > 24 * 60) return false;
  const endTime = `${String(Math.floor(endMinutes / 60)).padStart(2, "0")}:${String(endMinutes % 60).padStart(2, "0")}`;
  const date = `${parts.year}-${parts.month}-${parts.day}`;

  if (provider.blackoutDates?.includes(date)) return false;
  return provider.availability?.some((window) =>
    window.day === day && window.startTime <= startTime && window.endTime >= endTime
  ) || false;
}

export function hasBookingConflict(existingBookings, requestedBooking) {
  const requestedStart = new Date(requestedBooking.scheduledAt).getTime();
  const requestedEnd = requestedStart + requestedBooking.duration * 60 * 60 * 1000;
  if (!Number.isFinite(requestedStart) || !Number.isFinite(requestedEnd)) return true;
  return existingBookings.some((booking) => {
    const start = new Date(booking.scheduledAt).getTime();
    const duration = Number(booking.duration);
    if (!Number.isFinite(start) || !Number.isFinite(duration) || duration <= 0) return false;
    const end = start + duration * 60 * 60 * 1000;
    return start < requestedEnd && end > requestedStart;
  });
}
