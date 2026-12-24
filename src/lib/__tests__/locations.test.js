import { describe, expect, it } from "vitest";
import { isValidLocation } from "../locations";

describe("isValidLocation", () => {
  it("accepts an active location and covered area from locations.json", () => {
    expect(
      isValidLocation({
        division: "Dhaka",
        district: "Dhaka",
        city: "Dhaka",
        area: "Uttara",
      })
    ).toBe(true);
  });

  it("rejects mismatched or missing location parts", () => {
    expect(
      isValidLocation({
        division: "Dhaka",
        district: "Faridpur",
        city: "Dhaka",
        area: "Uttara",
      })
    ).toBe(false);
    expect(
      isValidLocation({
        division: "Dhaka",
        district: "Dhaka",
        city: "Dhaka",
        area: "Not Covered",
      })
    ).toBe(false);
    expect(
      isValidLocation({
        division: "Dhaka",
        district: "Dhaka",
        city: "Dhaka",
        area: "",
      })
    ).toBe(false);
    expect(isValidLocation({})).toBe(false);
  });
});
