const serializeDate = (value) => value instanceof Date ? value.toISOString() : value ?? null;

export const serializeOrder = (order) => {
  if (!order) return null;

  return {
    ...order,
    _id: order._id?.toString(),
    serviceId: order.serviceId?.toString(),
    createdAt: serializeDate(order.createdAt),
    updatedAt: serializeDate(order.updatedAt),
    scheduledAt: serializeDate(order.scheduledAt),
    assignedAt: serializeDate(order.assignedAt),
    cancelledAt: serializeDate(order.cancelledAt),
    paidAt: serializeDate(order.paidAt),
    checkoutExpiresAt: serializeDate(order.checkoutExpiresAt),
    invoiceEmailUpdatedAt: serializeDate(order.invoiceEmailUpdatedAt),
    disputeResolvedAt: serializeDate(order.disputeResolvedAt),
    statusHistory: Array.isArray(order.statusHistory)
      ? order.statusHistory.map((entry) => ({ ...entry, at: serializeDate(entry.at) }))
      : [],
  };
};

export const serializeService = (service) => {
  if (!service) return null;

  return {
    ...service,
    _id: service._id?.toString(),
    createdAt: serializeDate(service.createdAt),
    updatedAt: serializeDate(service.updatedAt),
  };
};
