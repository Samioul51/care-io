"use server";

import { ObjectId } from "mongodb";
import { collections, dbConnect } from "@/lib/dbConnect";
import { serializeService } from "@/lib/serializers";
import { objectIdSchema } from "@/lib/validation";

export const getServices = async () => {
  const collection = await dbConnect(collections.SERVICES);
  const services = await collection.find().toArray();
  return services.map(serializeService);
};

export const getFeaturedServices = async () => {
  const collection = await dbConnect(collections.SERVICES);
  const services = await collection
    .find()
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
  const service = await collection.findOne({ _id: new ObjectId(id) });
  return serializeService(service);
};
