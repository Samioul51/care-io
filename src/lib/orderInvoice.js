import { escapeHtml } from "./escapeHtml";

export const orderInvoiceTemplate = ({ order }) => {
  const orderId = escapeHtml(order._id);
  const serviceName = escapeHtml(order.service_name);
  const duration = escapeHtml(order.duration);
  const price = escapeHtml(order.price);

  return `
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f4; padding:20px; font-family:Arial;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff; padding:20px; border-radius:8px;">
          
          <tr>
            <td align="center" style="padding-bottom:20px;">
              <img src="https://i.ibb.co.com/pjjPrX35/logo.png" width="120" alt="Care.IO" />
              <h2 style="margin:10px 0;">🧾 Order Invoice</h2>
              <p style="color:#555;">Order ID: <strong>${orderId}</strong></p>
            </td>
          </tr>

          <tr>
            <td>
              <table width="100%" border="1" cellspacing="0" cellpadding="8" style="border-collapse:collapse;">
                <thead>
                  <tr style="background:#f0f0f0;">
                    <th align="left">Service</th>
                    <th align="center">Duration (hours)</th>
                    <th align="right">Price</th>
                  </tr>
                </thead>
                <tbody>
                    <tr>
                      <td>${serviceName}</td>
                      <td align="center">${duration}</td>
                      <td align="right">৳${price}</td>
                    </tr>
                </tbody>
              </table>
            </td>
          </tr>

          <tr>
            <td align="center" style="padding-top:20px; color:#777;">
              <p>Thank you for choosing <strong>Care IO</strong></p>
              <p style="font-size:12px;">This is an automated email. Please do not reply.</p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
`;
};
