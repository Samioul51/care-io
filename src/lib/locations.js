import locationsData from "../../public/data/locations.json";

export function isValidLocation({ division, district, city, area }) {
  if (!division || !district || !city || !area) {
    return false;
  }

  return locationsData.some(
    (location) =>
      location.region === division &&
      location.district === district &&
      location.city === city &&
      (!location.status || location.status === "active") &&
      Array.isArray(location.covered_area) &&
      location.covered_area.includes(area)
  );
}
