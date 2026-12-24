export const serializeOrder = (order) => {
  if (!order) return null;

  return {
    ...order,
    _id: order._id?.toString(),
    serviceId: order.serviceId?.toString(),
    createdAt:
      order.createdAt instanceof Date
        ? order.createdAt.toISOString()
        : order.createdAt ?? null,
    cancelledAt:
      order.cancelledAt instanceof Date
        ? order.cancelledAt.toISOString()
        : order.cancelledAt ?? null,
  };
};

export const serializeService = (service) => {
  if (!service) return null;

  return {
    ...service,
    _id: service._id?.toString(),
  };
};
