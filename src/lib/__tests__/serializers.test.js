import { describe, expect, it } from "vitest";
import { ObjectId } from "mongodb";
import { serializeOrder, serializeService } from "../serializers";

describe("serializers", () => {
  it("returns null for missing documents", () => {
    expect(serializeOrder(null)).toBeNull();
    expect(serializeService(undefined)).toBeNull();
  });

  it("converts order ObjectIds and dates to JSON-safe primitives", () => {
    const id = new ObjectId();
    const serviceId = new ObjectId();
    const createdAt = new Date("2026-01-02T03:04:05.000Z");
    const cancelledAt = new Date("2026-01-03T03:04:05.000Z");

    const result = serializeOrder({
      _id: id,
      serviceId,
      email: "user@example.com",
      status: "cancelled",
      createdAt,
      cancelledAt,
    });

    expect(result._id).toBe(id.toString());
    expect(result.serviceId).toBe(serviceId.toString());
    expect(result.createdAt).toBe("2026-01-02T03:04:05.000Z");
    expect(result.cancelledAt).toBe("2026-01-03T03:04:05.000Z");
    expect(typeof result._id).toBe("string");
  });

  it("keeps string ids and existing ISO timestamps stable", () => {
    const result = serializeOrder({
      _id: "order-1",
      createdAt: "2026-01-02T03:04:05.000Z",
    });

    expect(result._id).toBe("order-1");
    expect(result.createdAt).toBe("2026-01-02T03:04:05.000Z");
  });

  it("converts service ids to strings", () => {
    const id = new ObjectId();
    const result = serializeService({ _id: id, service_name: "Baby Care" });

    expect(result._id).toBe(id.toString());
    expect(result.service_name).toBe("Baby Care");
  });
});
