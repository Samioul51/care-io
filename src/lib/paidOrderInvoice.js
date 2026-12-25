import { orderInvoiceTemplate } from "./orderInvoice";
import { sendEmail } from "./sendEmail";

export async function sendPaidOrderInvoice(order) {
  try {
    await sendEmail({
      to: order.email,
      subject: "Your Care.IO booking payment receipt",
      html: orderInvoiceTemplate({ order }),
    });
    return true;
  } catch (error) {
    console.error("Failed to send paid booking invoice", {
      orderId: order._id?.toString?.() || order._id,
      error,
    });
    return false;
  }
}
