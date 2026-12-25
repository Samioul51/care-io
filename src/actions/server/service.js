"use server";

import { ObjectId } from "mongodb";
import { collections, dbConnect } from "@/lib/dbConnect";
import { serializeService } from "@/lib/serializers";
import { formatZodError, objectIdSchema, serviceSchema } from "@/lib/validation";
import { requireRole } from "@/lib/session";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const getServices = async () => {
  const collection = await dbConnect(collections.SERVICES);
  const services = await collection.find({ active: { $ne: false } }).sort({ service_name: 1 }).toArray();
  return services.map(serializeService);
};

export const getFeaturedServices = async () => {
  const collection = await dbConnect(collections.SERVICES);
  const services = await collection
    .find({ active: { $ne: false } })
    .sort({ pricePerHour: -1 })
    .limit(6)
    .toArray();
  return services.map(serializeService);
};

export const getSingleService = async (id) => {
  if (!objectIdSchema.safeParse(id).success) {
    return null;
  }

  const collection = await dbConnect(collections.SERVICES);
  const service = await collection.findOne({ _id: new ObjectId(id), active: { $ne: false } });
  return serializeService(service);
};

export async function searchServices(filters = {}) {
  const query = typeof filters.query === "string" ? filters.query.trim().slice(0, 80) : "";
  const category = typeof filters.category === "string" ? filters.category.trim().slice(0, 100) : "";
  const parsePriceBound = (value) => {
    if (value === null || value === undefined || value === "") return null;
    const number = Number(value);
    return Number.isFinite(number) ? Math.max(0, number) : null;
  };
  const minimum = parsePriceBound(filters.minimum);
  const maximum = parsePriceBound(filters.maximum);
  const page = Number.isInteger(Number(filters.page)) ? Math.max(1, Number(filters.page)) : 1;
  const pageSize = 12;
  const clauses = [{ active: { $ne: false } }];
  if (query) clauses.push({ service_name: { $regex: escapeRegex(query), $options: "i" } });
  if (category) clauses.push({ category });
  if (minimum !== null || maximum !== null) {
    const price = {};
    if (minimum !== null) price.$gte = minimum;
    if (maximum !== null) price.$lte = maximum;
    clauses.push({ pricePerHour: price });
  }
  const filter = { $and: clauses };
  const collection = await dbConnect(collections.SERVICES);
  const [services, total] = await Promise.all([
    collection.find(filter).sort({ service_name: 1 }).skip((page - 1) * pageSize).limit(pageSize).toArray(),
    collection.countDocuments(filter),
  ]);
  return { services: services.map(serializeService), total, page, pageSize, pages: Math.ceil(total / pageSize) };
}

export async function getServiceCategories() {
  const collection = await dbConnect(collections.SERVICES);
  return collection.distinct("category", { active: { $ne: false } });
}

export async function adminSaveService(id, payload) {
  const admin = await requireRole("admin");
  const parsed = serviceSchema.safeParse(payload ?? {});
  if (!parsed.success) return { success: false, error: formatZodError(parsed.error) };
  const collection = await dbConnect(collections.SERVICES);
  const service = { ...parsed.data, updatedAt: new Date(), updatedBy: admin.id, active: true };
  if (id) {
    if (!objectIdSchema.safeParse(id).success) return { success: false, error: "Invalid service id" };
    const result = await collection.updateOne({ _id: new ObjectId(id) }, { $set: service });
    if (result.matchedCount) {
      const audit = await dbConnect(collections.AUDIT_LOG);
      await audit.insertOne({ actorId: admin.id, actorRole: "admin", action: "service.updated", entityType: "service", entityId: id, createdAt: new Date() });
    }
    return result.matchedCount ? { success: true, serviceId: id } : { success: false, error: "Service not found" };
  }
  const result = await collection.insertOne({ ...service, createdAt: new Date() });
  const audit = await dbConnect(collections.AUDIT_LOG);
  await audit.insertOne({ actorId: admin.id, actorRole: "admin", action: "service.created", entityType: "service", entityId: result.insertedId.toString(), createdAt: new Date() });
  return { success: true, serviceId: result.insertedId.toString() };
}

export async function adminArchiveService(id) {
  const admin = await requireRole("admin");
  if (!objectIdSchema.safeParse(id).success) return { success: false, error: "Invalid service id" };
  const collection = await dbConnect(collections.SERVICES);
  const result = await collection.updateOne(
    { _id: new ObjectId(id), active: { $ne: false } },
    { $set: { active: false, archivedAt: new Date(), archivedBy: admin.id } }
  );
  if (result.modifiedCount) {
    const audit = await dbConnect(collections.AUDIT_LOG);
    await audit.insertOne({ actorId: admin.id, actorRole: "admin", action: "service.archived", entityType: "service", entityId: id, createdAt: new Date() });
  }
  return result.modifiedCount ? { success: true } : { success: false, error: "Service not found" };
}
