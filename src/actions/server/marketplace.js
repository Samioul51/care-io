"use server";

import { GetObjectCommand, HeadObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "node:crypto";
import { ObjectId } from "mongodb";
import { collections, dbConnect } from "@/lib/dbConnect";
import { hasBookingConflict, providerCanCoverBooking } from "@/lib/availability";
import { canTransitionBooking } from "@/lib/bookingLifecycle";
import { getPrivateObjectStorage } from "@/lib/objectStorage";
import { getOrderOwnershipFilter } from "@/lib/booking";
import { serializeOrder } from "@/lib/serializers";
import { isValidLocation } from "@/lib/locations";
import { requireRole, requireUser } from "@/lib/session";
import {
  formatZodError,
  objectIdSchema,
  providerApplicationSchema,
  providerAvailabilitySchema,
  bookingIssueSchema,
  customerProfileSchema,
  reviewSchema,
} from "@/lib/validation";

const documentTypes = new Set(["identity", "certification", "reference"]);
const supportedDocumentTypes = new Set(["application/pdf", "image/jpeg", "image/png"]);
const maxDocumentBytes = 10 * 1024 * 1024;
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function serializeProfile(profile) {
  if (!profile) return null;
  return {
    ...profile,
    _id: profile._id?.toString(),
    userId: profile.userId?.toString?.() || String(profile.userId || ""),
    createdAt: profile.createdAt?.toISOString?.() || profile.createdAt || null,
    updatedAt: profile.updatedAt?.toISOString?.() || profile.updatedAt || null,
    reviewedAt: profile.reviewedAt?.toISOString?.() || profile.reviewedAt || null,
    documents: (profile.documents || []).map((document) => ({
      ...document,
      uploadedAt: document.uploadedAt?.toISOString?.() || document.uploadedAt || null,
    })),
  };
}

async function recordAudit({ actor, action, entityType, entityId, details = {} }) {
  const audit = await dbConnect(collections.AUDIT_LOG);
  await audit.insertOne({
    actorId: actor.id,
    actorRole: actor.role,
    action,
    entityType,
    entityId: String(entityId),
    details,
    createdAt: new Date(),
  });
}

async function notifyUser(userId, type, message, bookingId = null) {
  const notifications = await dbConnect(collections.NOTIFICATIONS);
  await notifications.insertOne({
    userId: String(userId),
    type,
    message,
    bookingId: bookingId ? String(bookingId) : null,
    readAt: null,
    createdAt: new Date(),
  });
}

async function releaseProviderReservation(providerUserId, bookingId) {
  if (!providerUserId || !bookingId) return;
  const providers = await dbConnect(collections.PROVIDER_PROFILES);
  await providers.updateOne(
    { userId: String(providerUserId) },
    { $pull: { reservations: { bookingId: String(bookingId) } } }
  );
}

export async function getMyProviderProfile() {
  const user = await requireUser();
  const providers = await dbConnect(collections.PROVIDER_PROFILES);
  return serializeProfile(await providers.findOne({ userId: String(user.id) }));
}

export async function getCustomerProfile() {
  const user = await requireUser();
  const users = await dbConnect(collections.USERS);
  const filter = ObjectId.isValid(String(user.id))
    ? { _id: new ObjectId(String(user.id)) }
    : { email: user.email };
  const account = await users.findOne(filter, {
    projection: { name: 1, email: 1, contact: 1, savedAddresses: 1 },
  });
  if (!account) return null;
  return {
    name: account.name || "",
    email: account.email || user.email,
    contact: account.contact || "",
    savedAddresses: (account.savedAddresses || []).map((address) => ({ ...address, id: String(address.id) })),
  };
}

export async function updateCustomerProfile(payload) {
  const user = await requireUser();
  const parsed = customerProfileSchema.safeParse(payload ?? {});
  if (!parsed.success) return { success: false, error: formatZodError(parsed.error) };
  if (!parsed.data.savedAddresses.every((address) => isValidLocation(address))) {
    return { success: false, error: "Choose a covered division, district, city, and area for every saved address" };
  }
  const addresses = parsed.data.savedAddresses.map((address) => ({ ...address, id: address.id || randomUUID() }));
  const users = await dbConnect(collections.USERS);
  const filter = ObjectId.isValid(String(user.id))
    ? { _id: new ObjectId(String(user.id)) }
    : { email: user.email };
  const result = await users.updateOne(filter, {
    $set: { name: parsed.data.name, contact: parsed.data.contact, savedAddresses: addresses, profileUpdatedAt: new Date() },
  });
  return result.matchedCount === 1
    ? { success: true, savedAddresses: addresses }
    : { success: false, error: "Your account could not be found" };
}

export async function getMyNotifications(limit = 12) {
  const user = await requireUser();
  const notifications = await dbConnect(collections.NOTIFICATIONS);
  const values = await notifications.find({ userId: String(user.id) })
    .sort({ createdAt: -1 })
    .limit(Math.min(30, Math.max(1, Number(limit) || 12)))
    .toArray();
  return values.map((notification) => ({
    _id: notification._id.toString(),
    type: notification.type,
    message: notification.message,
    bookingId: notification.bookingId || null,
    readAt: notification.readAt?.toISOString?.() || null,
    createdAt: notification.createdAt?.toISOString?.() || null,
  }));
}

export async function markMyNotificationRead(notificationId) {
  const user = await requireUser();
  if (!objectIdSchema.safeParse(notificationId).success) return { success: false };
  const notifications = await dbConnect(collections.NOTIFICATIONS);
  await notifications.updateOne(
    { _id: new ObjectId(notificationId), userId: String(user.id), readAt: null },
    { $set: { readAt: new Date() } }
  );
  return { success: true };
}

export async function reportBookingIssue(payload) {
  const user = await requireUser();
  const parsed = bookingIssueSchema.safeParse(payload ?? {});
  if (!parsed.success) return { success: false, error: formatZodError(parsed.error) };
  const orders = await dbConnect(collections.ORDERS);
  const order = await orders.findOne({
    _id: new ObjectId(parsed.data.bookingId),
    $or: getOrderOwnershipFilter(user),
    paymentStatus: "paid",
    status: { $in: ["requested", "accepted", "in_progress", "completed"] },
  });
  if (!order) return { success: false, error: "This booking is not available for a support report" };

  const now = new Date();
  const supportCases = await dbConnect(collections.SUPPORT_CASES);
  const inserted = await supportCases.insertOne({
    bookingId: order._id.toString(),
    userId: String(user.id),
    message: parsed.data.message,
    status: "open",
    createdAt: now,
    updatedAt: now,
  });
  const updated = await orders.updateOne(
    { _id: order._id, status: order.status, paymentStatus: "paid" },
    {
      $set: { status: "disputed", disputePreviousStatus: order.status, disputeCaseId: inserted.insertedId.toString(), updatedAt: now },
      $push: { statusHistory: { status: "disputed", actorId: String(user.id), actorRole: user.role || "user", reason: parsed.data.message, at: now } },
    }
  );
  if (updated.modifiedCount !== 1) {
    await supportCases.deleteOne({ _id: inserted.insertedId });
    return { success: false, error: "Booking changed while the report was being submitted; refresh and try again" };
  }
  await recordAudit({ actor: user, action: "booking.issue_reported", entityType: "booking", entityId: order._id.toString(), details: { caseId: inserted.insertedId.toString() } });
  await notifyUser(user.id, "support_case_opened", "Your booking issue was sent to Care.IO operations.", order._id.toString());
  return { success: true, caseId: inserted.insertedId.toString() };
}

export async function submitProviderApplication(payload) {
  const user = await requireRole("user");
  const parsed = providerApplicationSchema.safeParse(payload ?? {});
  if (!parsed.success) return { success: false, error: formatZodError(parsed.error) };
  const data = parsed.data;

  if (!data.areas.every((area) => isValidLocation({
    division: data.division,
    district: data.district,
    city: data.city,
    area,
  }))) {
    return { success: false, error: "Choose service areas that are covered by Care.IO" };
  }

  const services = await dbConnect(collections.SERVICES);
  const serviceCount = await services.countDocuments({
    _id: { $in: data.serviceIds.map((id) => new ObjectId(id)) },
  });
  if (serviceCount !== new Set(data.serviceIds).size) {
    return { success: false, error: "One or more selected services are unavailable" };
  }

  const providers = await dbConnect(collections.PROVIDER_PROFILES);
  const current = await providers.findOne({ userId: String(user.id) });
  if (current && current.verificationStatus !== "rejected") {
    return { success: false, error: "Your provider application is already being reviewed or approved" };
  }

  const now = new Date();
  const profile = {
    userId: String(user.id),
    displayName: user.name,
    headline: data.headline,
    bio: data.bio,
    experienceYears: data.experienceYears,
    serviceIds: [...new Set(data.serviceIds)],
    coverage: [{
      division: data.division,
      district: data.district,
      city: data.city,
      areas: [...new Set(data.areas)],
    }],
    availability: data.availability,
    blackoutDates: data.blackoutDates,
    verificationStatus: "pending_review",
    operationalStatus: "active",
    documents: current?.documents || [],
    createdAt: current?.createdAt || now,
    updatedAt: now,
  };

  if (current) {
    await providers.updateOne({ _id: current._id }, { $set: profile, $unset: { reviewNotes: "", reviewedAt: "", reviewedBy: "" } });
    return { success: true, profileId: current._id.toString() };
  }

  const inserted = await providers.insertOne(profile);
  return { success: true, profileId: inserted.insertedId.toString() };
}

export async function createProviderDocumentUpload(payload) {
  const user = await requireUser();
  const { fileName, contentType, size, documentType } = payload || {};
  if (!documentTypes.has(documentType)) return { success: false, error: "Choose a supported document type" };
  if (!supportedDocumentTypes.has(contentType) || !Number.isInteger(size) || size < 1 || size > maxDocumentBytes) {
    return { success: false, error: "Upload a PDF, JPEG, or PNG file up to 10 MB" };
  }

  const providers = await dbConnect(collections.PROVIDER_PROFILES);
  const profile = await providers.findOne({ userId: String(user.id) });
  if (!profile || profile.verificationStatus !== "pending_review") {
    return { success: false, error: "Submit your provider application before uploading documents" };
  }
  if ((profile.documents || []).length >= 5) {
    return { success: false, error: "A maximum of five verification documents is allowed" };
  }

  let storage;
  try {
    storage = getPrivateObjectStorage();
  } catch (error) {
    return { success: false, error: error.message };
  }

  const safeName = String(fileName || "document")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(-100);
  const key = `private/provider-documents/${user.id}/${randomUUID()}-${safeName}`;
  const command = new PutObjectCommand({
    Bucket: storage.bucket,
    Key: key,
    ContentType: contentType,
    ContentLength: size,
    ServerSideEncryption: "AES256",
  });

  try {
    return {
      success: true,
      key,
      uploadUrl: await getSignedUrl(storage.client, command, { expiresIn: 300 }),
    };
  } catch (error) {
    console.error("Could not sign provider document upload", { userId: user.id, error });
    return { success: false, error: "Private document uploads are temporarily unavailable" };
  }
}

export async function attachProviderDocument(payload) {
  const user = await requireUser();
  const { key, documentType, fileName, contentType } = payload || {};
  if (!documentTypes.has(documentType) || !supportedDocumentTypes.has(contentType) || typeof fileName !== "string" || !fileName.trim() || fileName.length > 120) {
    return { success: false, error: "Invalid verification document" };
  }
  const prefix = `private/provider-documents/${user.id}/`;
  if (typeof key !== "string" || !key.startsWith(prefix)) {
    return { success: false, error: "Invalid document upload" };
  }

  const providers = await dbConnect(collections.PROVIDER_PROFILES);
  const profile = await providers.findOne({ userId: String(user.id), verificationStatus: "pending_review" });
  if (!profile) return { success: false, error: "Provider application is not available" };

  let head;
  try {
    const storage = getPrivateObjectStorage();
    head = await storage.client.send(new HeadObjectCommand({ Bucket: storage.bucket, Key: key }));
  } catch (error) {
    console.error("Could not verify uploaded provider document", { userId: user.id, error });
    return { success: false, error: "The uploaded document could not be verified. Please try again." };
  }
  if (head.ContentType !== contentType || !head.ContentLength || head.ContentLength > maxDocumentBytes) {
    return { success: false, error: "Uploaded file did not pass document checks" };
  }

  await providers.updateOne(
    { _id: profile._id, verificationStatus: "pending_review" },
    { $addToSet: { documents: { key, documentType, fileName: String(fileName).slice(0, 120), contentType, size: head.ContentLength, uploadedAt: new Date() } }, $set: { updatedAt: new Date() } }
  );
  return { success: true };
}

export async function getProviderDocumentUrl(providerUserId, key) {
  const viewer = await requireRole("admin", "provider");
  if (viewer.role !== "admin" && viewer.id !== String(providerUserId)) {
    return { success: false, error: "Document access denied" };
  }
  const providers = await dbConnect(collections.PROVIDER_PROFILES);
  const profile = await providers.findOne({ userId: String(providerUserId) });
  if (!profile || !profile.documents?.some((document) => document.key === key)) {
    return { success: false, error: "Document not found" };
  }
  try {
    const storage = getPrivateObjectStorage();
    const url = await getSignedUrl(
      storage.client,
      new GetObjectCommand({ Bucket: storage.bucket, Key: key }),
      { expiresIn: 90 }
    );
    return { success: true, url };
  } catch (error) {
    console.error("Could not sign provider document access", { providerUserId, error });
    return { success: false, error: "Private document access is temporarily unavailable" };
  }
}

export async function getAdminDashboard() {
  await requireRole("admin");
  const [providers, orders, services, reviews] = await Promise.all([
    dbConnect(collections.PROVIDER_PROFILES),
    dbConnect(collections.ORDERS),
    dbConnect(collections.SERVICES),
    dbConnect(collections.REVIEWS),
  ]);
  const supportCollection = await dbConnect(collections.SUPPORT_CASES);
  const [pendingProviders, requestedBookings, activeProviders, serviceCount, reviewCount, openSupportCases] = await Promise.all([
    providers.countDocuments({ verificationStatus: "pending_review" }),
    orders.countDocuments({ status: "requested", paymentStatus: "paid", providerId: { $exists: false } }),
    providers.countDocuments({ verificationStatus: "verified", operationalStatus: "active" }),
    services.countDocuments({ active: { $ne: false } }),
    reviews.countDocuments({}),
    supportCollection.countDocuments({ status: "open" }),
  ]);
  const applications = await providers.find({ verificationStatus: "pending_review" }).sort({ createdAt: 1 }).limit(8).toArray();
  const bookings = await orders.find({ status: "requested", paymentStatus: "paid", providerId: { $exists: false } }).sort({ createdAt: -1 }).limit(8).toArray();
  const supportCases = await supportCollection.find({ status: "open" }).sort({ createdAt: 1 }).limit(8).toArray();
  const casesWithBookings = await Promise.all(supportCases.map(async (supportCase) => {
    const booking = ObjectId.isValid(supportCase.bookingId)
      ? await orders.findOne({ _id: new ObjectId(supportCase.bookingId) })
      : null;
    return {
      _id: supportCase._id.toString(),
      bookingId: supportCase.bookingId,
      userId: supportCase.userId,
      message: supportCase.message,
      createdAt: supportCase.createdAt?.toISOString?.() || null,
      booking: booking ? {
        service_name: booking.service_name,
        name: booking.name,
        status: booking.status,
        paymentStatus: booking.paymentStatus,
        scheduledAt: booking.scheduledAt?.toISOString?.() || booking.scheduledAt || null,
      } : null,
    };
  }));
  return {
    metrics: { pendingProviders, requestedBookings, activeProviders, serviceCount, reviewCount, openSupportCases },
    applications: applications.map(serializeProfile),
    bookings: bookings.map(serializeOrder),
    supportCases: casesWithBookings,
  };
}

export async function searchAdminQueue(queue, query = "", page = 1) {
  await requireRole("admin");
  if (!["providers", "bookings", "support"].includes(queue)) return { items: [], total: 0, page: 1, pages: 0 };
  const safeQuery = typeof query === "string" ? query.trim().slice(0, 80) : "";
  const currentPage = Number.isInteger(Number(page)) ? Math.max(1, Number(page)) : 1;
  const pageSize = 8;
  const pattern = safeQuery ? { $regex: escapeRegex(safeQuery), $options: "i" } : null;
  if (queue === "providers") {
    const collection = await dbConnect(collections.PROVIDER_PROFILES);
    const filter = { verificationStatus: "pending_review" };
    if (pattern) filter.$or = [
      { displayName: pattern }, { headline: pattern },
      { "coverage.city": pattern }, { "coverage.district": pattern },
    ];
    const [values, total] = await Promise.all([
      collection.find(filter).sort({ createdAt: 1 }).skip((currentPage - 1) * pageSize).limit(pageSize).toArray(),
      collection.countDocuments(filter),
    ]);
    return { items: values.map(serializeProfile), total, page: currentPage, pageSize, pages: Math.ceil(total / pageSize) };
  }
  if (queue === "bookings") {
    const collection = await dbConnect(collections.ORDERS);
    const filter = { status: "requested", paymentStatus: "paid", providerId: { $exists: false } };
    if (pattern) filter.$or = [{ service_name: pattern }, { name: pattern }, { city: pattern }, { area: pattern }];
    const [values, total] = await Promise.all([
      collection.find(filter).sort({ createdAt: -1 }).skip((currentPage - 1) * pageSize).limit(pageSize).toArray(),
      collection.countDocuments(filter),
    ]);
    return { items: values.map(serializeOrder), total, page: currentPage, pageSize, pages: Math.ceil(total / pageSize) };
  }
  const cases = await dbConnect(collections.SUPPORT_CASES);
  const filter = { status: "open" };
  if (pattern) filter.$or = [{ message: pattern }, { bookingId: pattern }];
  const [values, total] = await Promise.all([
    cases.find(filter).sort({ createdAt: 1 }).skip((currentPage - 1) * pageSize).limit(pageSize).toArray(),
    cases.countDocuments(filter),
  ]);
  const orders = await dbConnect(collections.ORDERS);
  const items = await Promise.all(values.map(async (supportCase) => {
    const booking = ObjectId.isValid(supportCase.bookingId) ? await orders.findOne({ _id: new ObjectId(supportCase.bookingId) }) : null;
    return {
      _id: supportCase._id.toString(),
      bookingId: supportCase.bookingId,
      userId: supportCase.userId,
      message: supportCase.message,
      createdAt: supportCase.createdAt?.toISOString?.() || null,
      booking: booking ? { service_name: booking.service_name, name: booking.name, status: booking.status, paymentStatus: booking.paymentStatus, scheduledAt: booking.scheduledAt?.toISOString?.() || booking.scheduledAt || null } : null,
    };
  }));
  return { items, total, page: currentPage, pageSize, pages: Math.ceil(total / pageSize) };
}

export async function adminResolveBookingDispute(caseId, outcome, notes = "") {
  const admin = await requireRole("admin");
  if (!objectIdSchema.safeParse(caseId).success || !["resume", "complete", "cancel"].includes(outcome)) {
    return { success: false, error: "Choose a valid dispute outcome" };
  }
  const supportCases = await dbConnect(collections.SUPPORT_CASES);
  const supportCase = await supportCases.findOne({ _id: new ObjectId(caseId), status: "open" });
  if (!supportCase || !objectIdSchema.safeParse(supportCase.bookingId).success) {
    return { success: false, error: "Support case is no longer open" };
  }
  const orders = await dbConnect(collections.ORDERS);
  const order = await orders.findOne({ _id: new ObjectId(supportCase.bookingId), status: "disputed" });
  if (!order) return { success: false, error: "The booking is no longer disputed" };
  const nextStatus = outcome === "complete"
    ? "completed"
    : outcome === "cancel"
      ? "cancelled"
      : (["requested", "accepted", "in_progress", "completed"].includes(order.disputePreviousStatus)
        ? order.disputePreviousStatus
        : "requested");
  const now = new Date();
  const safeNotes = String(notes || "").trim().slice(0, 1500);
  if (safeNotes.length < 10) return { success: false, error: "Add at least 10 characters describing the resolution" };
  const updated = await orders.updateOne(
    { _id: order._id, status: "disputed", disputeCaseId: caseId },
    {
      $set: { status: nextStatus, disputeResolvedAt: now, disputeResolvedBy: admin.id, disputeResolution: safeNotes, updatedAt: now },
      $unset: { disputePreviousStatus: "", disputeCaseId: "" },
      $push: { statusHistory: { status: nextStatus, actorId: admin.id, actorRole: "admin", action: `dispute.${outcome}`, reason: safeNotes, at: now } },
    }
  );
  if (updated.modifiedCount !== 1) return { success: false, error: "Booking changed during review; refresh and try again" };
  await supportCases.updateOne(
    { _id: supportCase._id, status: "open" },
    { $set: { status: "resolved", outcome, resolution: safeNotes, resolvedBy: admin.id, resolvedAt: now, updatedAt: now } }
  );
  if (["cancelled", "completed"].includes(nextStatus)) {
    await releaseProviderReservation(order.providerId, order._id.toString());
  }
  await recordAudit({ actor: admin, action: `booking.dispute_${outcome}`, entityType: "booking", entityId: order._id.toString(), details: { caseId, notes: safeNotes } });
  await notifyUser(order.userId, "support_case_resolved", `Care.IO resolved your booking issue. ${safeNotes}`, order._id.toString());
  return { success: true, status: nextStatus };
}

export async function reviewProviderApplication(profileId, decision, notes = "") {
  const admin = await requireRole("admin");
  if (!objectIdSchema.safeParse(profileId).success || !["approve", "reject"].includes(decision)) {
    return { success: false, error: "Invalid provider review" };
  }
  const providers = await dbConnect(collections.PROVIDER_PROFILES);
  const profile = await providers.findOne({ _id: new ObjectId(profileId), verificationStatus: "pending_review" });
  if (!profile) return { success: false, error: "Application is no longer awaiting review" };
  if (decision === "approve" && !profile.documents?.some((document) => document.documentType === "identity")) {
    return { success: false, error: "An identity document is required before approval" };
  }

  const status = decision === "approve" ? "verified" : "rejected";
  const now = new Date();
  const result = await providers.updateOne(
    { _id: profile._id, verificationStatus: "pending_review" },
    { $set: { verificationStatus: status, reviewedAt: now, reviewedBy: admin.id, reviewNotes: String(notes).slice(0, 1000), updatedAt: now } }
  );
  if (result.modifiedCount !== 1) return { success: false, error: "Application changed during review; refresh and try again" };

  if (decision === "approve") {
    await (await dbConnect(collections.USERS)).updateOne({ _id: new ObjectId(profile.userId) }, { $set: { role: "provider" } });
  }
  await recordAudit({ actor: admin, action: `provider.${decision}`, entityType: "provider_profile", entityId: profileId, details: { notes: String(notes).slice(0, 1000) } });
  await notifyUser(profile.userId, "provider_application_reviewed", decision === "approve" ? "Your caregiver profile is verified." : "Your caregiver application needs an update.");
  return { success: true, status };
}

async function assignableProviders(order) {
  const providers = await dbConnect(collections.PROVIDER_PROFILES);
  const matches = await providers.find({ verificationStatus: "verified", operationalStatus: "active", serviceIds: String(order.serviceId) }).toArray();
  const availabilityMatches = matches.filter((profile) => providerCanCoverBooking(profile, order));
  if (!availabilityMatches.length) return [];
  const schedule = new Date(order.scheduledAt);
  const orders = await dbConnect(collections.ORDERS);
  const existingBookings = await orders.find({
    providerId: { $in: availabilityMatches.map((profile) => String(profile.userId)) },
    status: { $in: ["requested", "accepted", "in_progress"] },
    scheduledAt: {
      $gte: new Date(schedule.getTime() - 168 * 60 * 60 * 1000),
      $lte: new Date(schedule.getTime() + order.duration * 60 * 60 * 1000),
    },
  }).toArray();
  return availabilityMatches.filter((profile) => !hasBookingConflict(
    existingBookings.filter((booking) => booking.providerId === String(profile.userId)),
    order
  ));
}

export async function getAssignableProviders(orderId) {
  await requireRole("admin");
  if (!objectIdSchema.safeParse(orderId).success) return [];
  const orders = await dbConnect(collections.ORDERS);
  const order = await orders.findOne({ _id: new ObjectId(orderId), paymentStatus: "paid", status: "requested" });
  if (!order) return [];
  const matches = await assignableProviders(order);
  const users = await dbConnect(collections.USERS);
  const result = [];
  for (const profile of matches) {
    const account = await users.findOne({ _id: new ObjectId(profile.userId) }, { projection: { name: 1, image: 1 } });
    result.push({ id: String(profile.userId), name: account?.name || profile.displayName, image: account?.image || null, headline: profile.headline, experienceYears: profile.experienceYears });
  }
  return result;
}

export async function assignProviderToBooking(orderId, providerUserId) {
  const admin = await requireRole("admin");
  if (!objectIdSchema.safeParse(orderId).success || !objectIdSchema.safeParse(providerUserId).success) {
    return { success: false, error: "Invalid booking or provider" };
  }
  const orders = await dbConnect(collections.ORDERS);
  const order = await orders.findOne({ _id: new ObjectId(orderId), status: "requested", paymentStatus: "paid" });
  if (!order) return { success: false, error: "Booking is not available for assignment" };
  const candidates = await assignableProviders(order);
  const selectedProvider = candidates.find((profile) => String(profile.userId) === providerUserId);
  if (!selectedProvider) {
    return { success: false, error: "Provider is not available for this service, location, or time" };
  }

  const now = new Date();
  const startAt = new Date(order.scheduledAt);
  const endAt = new Date(startAt.getTime() + order.duration * 60 * 60 * 1000);
  const profiles = await dbConnect(collections.PROVIDER_PROFILES);
  const profileVersion = selectedProvider.updatedAt
    ? { updatedAt: selectedProvider.updatedAt }
    : { updatedAt: { $exists: false } };
  const reserved = await profiles.updateOne(
    {
      userId: providerUserId,
      verificationStatus: "verified",
      operationalStatus: "active",
      ...profileVersion,
      reservations: { $not: { $elemMatch: { startAt: { $lt: endAt }, endAt: { $gt: startAt } } } },
    },
    { $set: { updatedAt: now }, $push: { reservations: { bookingId: orderId, startAt, endAt, createdAt: now } } }
  );
  if (reserved.modifiedCount !== 1) return { success: false, error: "Caregiver availability changed during assignment. Refresh the matching list and try again." };

  const updated = await orders.updateOne(
    { _id: order._id, status: "requested", paymentStatus: "paid", providerId: { $exists: false } },
    { $set: { providerId: providerUserId, assignedAt: now }, $push: { statusHistory: { status: "requested", actorId: admin.id, actorRole: "admin", action: "provider_assigned", reason: "Operations assignment", at: now } } }
  );
  if (updated.modifiedCount !== 1) {
    await releaseProviderReservation(providerUserId, orderId);
    return { success: false, error: "Booking was assigned by another operator; refresh and try again" };
  }
  await recordAudit({ actor: admin, action: "booking.provider_assigned", entityType: "booking", entityId: orderId, details: { providerUserId } });
  await notifyUser(providerUserId, "booking_assigned", `A care booking in ${order.city} has been assigned to you.`, orderId);
  await notifyUser(order.userId, "provider_assigned", "A caregiver has been assigned to your booking.", orderId);
  return { success: true };
}

export async function getProviderDashboard() {
  const provider = await requireRole("provider");
  const profiles = await dbConnect(collections.PROVIDER_PROFILES);
  const profile = await profiles.findOne({ userId: provider.id, verificationStatus: "verified" });
  if (!profile) return { profile: null, bookings: [] };
  const orders = await dbConnect(collections.ORDERS);
  const bookings = await orders.find({ providerId: provider.id }).sort({ scheduledAt: 1 }).limit(100).toArray();
  const notifications = await dbConnect(collections.NOTIFICATIONS);
  const messages = await notifications.find({ userId: provider.id }).sort({ createdAt: -1 }).limit(6).toArray();
  return {
    profile: serializeProfile(profile),
    bookings: bookings.map(serializeOrder),
    notifications: messages.map((notification) => ({ _id: notification._id.toString(), message: notification.message, readAt: notification.readAt?.toISOString?.() || null, createdAt: notification.createdAt?.toISOString?.() || null })),
  };
}

export async function updateProviderAvailability(payload) {
  const provider = await requireRole("provider");
  const parsed = providerAvailabilitySchema.safeParse(payload ?? {});
  if (!parsed.success) return { success: false, error: formatZodError(parsed.error) };
  const providers = await dbConnect(collections.PROVIDER_PROFILES);
  const profile = await providers.findOne({ userId: provider.id, verificationStatus: "verified" });
  if (!profile) return { success: false, error: "Provider profile not found" };
  const orders = await dbConnect(collections.ORDERS);
  const activeBookings = await orders.find({
    providerId: provider.id,
    status: { $in: ["requested", "accepted", "in_progress"] },
  }).toArray();
  const proposedProfile = { ...profile, availability: parsed.data.availability, blackoutDates: parsed.data.blackoutDates };
  if (!activeBookings.every((order) => providerCanCoverBooking(proposedProfile, order))) {
    return { success: false, error: "Keep your current availability for dates with assigned bookings, or contact operations to reschedule them first" };
  }
  const profileVersion = profile.updatedAt ? { updatedAt: profile.updatedAt } : { updatedAt: { $exists: false } };
  const result = await providers.updateOne(
    { _id: profile._id, verificationStatus: "verified", ...profileVersion },
    { $set: { availability: parsed.data.availability, blackoutDates: parsed.data.blackoutDates, updatedAt: new Date() } }
  );
  if (result.modifiedCount !== 1) return { success: false, error: "Provider availability changed at the same time. Refresh and try again" };
  await recordAudit({ actor: provider, action: "provider.availability_updated", entityType: "provider_profile", entityId: provider.id });
  return { success: true };
}

export async function transitionProviderBooking(orderId, nextStatus, reason = "") {
  const provider = await requireRole("provider");
  if (!objectIdSchema.safeParse(orderId).success || !["accepted", "declined", "in_progress", "completed"].includes(nextStatus)) {
    return { success: false, error: "Invalid booking update" };
  }
  const orders = await dbConnect(collections.ORDERS);
  const order = await orders.findOne({ _id: new ObjectId(orderId), providerId: provider.id });
  if (!order || !canTransitionBooking(order.status, nextStatus, "provider")) {
    return { success: false, error: "This booking can no longer be updated" };
  }

  const now = new Date();
  const persistedStatus = nextStatus === "declined" ? "requested" : nextStatus;
  const updated = await orders.updateOne(
    { _id: order._id, providerId: provider.id, status: order.status },
    {
      $set: { status: persistedStatus, updatedAt: now },
      ...(nextStatus === "declined" ? { $unset: { providerId: "", assignedAt: "" } } : {}),
      $push: { statusHistory: { status: persistedStatus, action: nextStatus === "declined" ? "provider_declined" : `booking.${nextStatus}`, actorId: provider.id, actorRole: "provider", reason: String(reason).slice(0, 500), at: now } },
    }
  );
  if (updated.modifiedCount !== 1) return { success: false, error: "Booking changed; refresh and try again" };
  await recordAudit({ actor: provider, action: `booking.${nextStatus}`, entityType: "booking", entityId: orderId, details: { reason: String(reason).slice(0, 500) } });
  if (["declined", "completed"].includes(nextStatus)) {
    await releaseProviderReservation(provider.id, orderId);
  }
  await notifyUser(order.userId, `booking_${nextStatus}`, nextStatus === "declined"
    ? "Your assigned caregiver is unavailable; Care.IO operations will find another match."
    : `Your booking is now ${nextStatus.replaceAll("_", " ")}.`, orderId);
  return { success: true };
}

export async function submitBookingReview(payload) {
  const user = await requireRole("user");
  const parsed = reviewSchema.safeParse(payload ?? {});
  if (!parsed.success) return { success: false, error: formatZodError(parsed.error) };
  const orders = await dbConnect(collections.ORDERS);
  const ownershipFilters = getOrderOwnershipFilter(user);
  const order = await orders.findOne({ _id: new ObjectId(parsed.data.bookingId), status: "completed", $or: ownershipFilters });
  if (!order) return { success: false, error: "Only your completed bookings can be reviewed" };

  const reviews = await dbConnect(collections.REVIEWS);
  try {
    await reviews.insertOne({
      bookingId: order._id.toString(),
      serviceId: String(order.serviceId),
      providerId: order.providerId || null,
      userId: user.id,
      userName: user.name,
      rating: parsed.data.rating,
      comment: parsed.data.comment,
      createdAt: new Date(),
    });
  } catch (error) {
    if (error?.code === 11000) return { success: false, error: "This booking already has a review" };
    throw error;
  }
  return { success: true };
}

export async function getServiceReviews(serviceId) {
  if (!objectIdSchema.safeParse(serviceId).success) return { average: 0, count: 0, reviews: [] };
  const reviews = await dbConnect(collections.REVIEWS);
  const values = await reviews.find({ serviceId }).sort({ createdAt: -1 }).limit(12).toArray();
  const count = await reviews.countDocuments({ serviceId });
  const aggregate = await reviews.aggregate([
    { $match: { serviceId } },
    { $group: { _id: null, average: { $avg: "$rating" } } },
  ]).next();
  const average = aggregate?.average || 0;
  return {
    average: Number(average.toFixed(1)),
    count,
    reviews: values.map((review) => ({ ...review, _id: review._id.toString(), createdAt: review.createdAt?.toISOString?.() || null })),
  };
}

export async function getRecentReviews(limit = 6) {
  const reviews = await dbConnect(collections.REVIEWS);
  const values = await reviews.find({}).sort({ createdAt: -1 }).limit(Math.min(12, Math.max(1, Number(limit) || 6))).toArray();
  return values.map((review) => ({
    _id: review._id.toString(),
    userName: review.userName || "Care.IO customer",
    rating: review.rating,
    comment: review.comment,
    createdAt: review.createdAt?.toISOString?.() || null,
  }));
}

export async function getProviderPublicProfile(providerUserId) {
  if (!objectIdSchema.safeParse(providerUserId).success) return null;
  const profiles = await dbConnect(collections.PROVIDER_PROFILES);
  const profile = await profiles.findOne({ userId: providerUserId, verificationStatus: "verified", operationalStatus: "active" });
  if (!profile) return null;
  const users = await dbConnect(collections.USERS);
  const account = await users.findOne({ _id: new ObjectId(providerUserId) }, { projection: { name: 1, image: 1 } });
  return {
    id: providerUserId,
    name: account?.name || profile.displayName,
    image: account?.image || null,
    headline: profile.headline,
    bio: profile.bio,
    experienceYears: profile.experienceYears,
    coverage: profile.coverage,
    serviceIds: profile.serviceIds,
    availability: profile.availability || [],
  };
}

export async function getPublicProvidersForService(serviceId) {
  if (!objectIdSchema.safeParse(serviceId).success) return [];
  const profiles = await dbConnect(collections.PROVIDER_PROFILES);
  const providers = await profiles.find({
    verificationStatus: "verified",
    operationalStatus: "active",
    serviceIds: serviceId,
  }).limit(6).toArray();
  const users = await dbConnect(collections.USERS);
  const result = [];
  for (const profile of providers) {
    const account = await users.findOne(
      { _id: new ObjectId(profile.userId) },
      { projection: { name: 1, image: 1 } }
    );
    result.push({
      id: String(profile.userId),
      name: account?.name || profile.displayName,
      image: account?.image || null,
      headline: profile.headline,
      experienceYears: profile.experienceYears,
      coverage: profile.coverage,
      availability: profile.availability || [],
    });
  }
  return result;
}
