import { describe, expect, it } from "vitest";
import { escapeHtml } from "../escapeHtml";
import { orderInvoiceTemplate } from "../orderInvoice";

describe("escapeHtml", () => {
  it("escapes HTML-sensitive characters", () => {
    expect(escapeHtml(`<script>alert("x") & 'y'</script>`)).toBe(
      "&lt;script&gt;alert(&quot;x&quot;) &amp; &#39;y&#39;&lt;/script&gt;"
    );
  });

  it("handles nullish values", () => {
    expect(escapeHtml(null)).toBe("");
    expect(escapeHtml(undefined)).toBe("");
  });
});

describe("orderInvoiceTemplate", () => {
  it("escapes interpolated order fields", () => {
    const html = orderInvoiceTemplate({
      order: {
        _id: "<b>id</b>",
        service_name: `<img src=x onerror="alert(1)">`,
        duration: `1<script>`,
        price: `0 & 1`,
      },
    });

    expect(html).not.toContain(`<img src=x`);
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<b>id</b>");
    expect(html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
    expect(html).toContain("&lt;b&gt;id&lt;/b&gt;");
    expect(html).toContain("0 &amp; 1");
  });

  it("renders normal invoice values", () => {
    const html = orderInvoiceTemplate({
      order: {
        _id: "507f1f77bcf86cd799439011",
        service_name: "Baby Care",
        duration: 2,
        price: 500,
      },
    });

    expect(html).toContain("Baby Care");
    expect(html).toContain("507f1f77bcf86cd799439011");
    expect(html).toContain(">2<");
    expect(html).toContain("৳500");
  });
});
