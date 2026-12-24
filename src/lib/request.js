import { headers } from "next/headers";

function readHeader(headerSource, name) {
  if (!headerSource) return "";
  if (typeof headerSource.get === "function") {
    return headerSource.get(name) || "";
  }
  return headerSource[name] || headerSource[name.toLowerCase()] || "";
}

export function extractClientIp(headerSource) {
  const forwarded = String(readHeader(headerSource, "x-forwarded-for") || "");
  if (forwarded.trim()) {
    return forwarded.split(",")[0].trim() || "unknown";
  }

  const realIp = String(readHeader(headerSource, "x-real-ip") || "").trim();
  return realIp || "unknown";
}

export async function getClientIp() {
  try {
    return extractClientIp(await headers());
  } catch {
    return "unknown";
  }
}
