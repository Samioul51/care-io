"use client";

export default function GlobalError({ reset }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#fbfaf7", color: "#142b3d", fontFamily: "Arial, sans-serif" }}>
        <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: "1.5rem", textAlign: "center" }}>
          <section style={{ width: "min(100%, 34rem)", padding: "3rem 2rem", border: "1px solid #e5e9ee", borderRadius: "2rem", background: "#fff", boxShadow: "0 24px 60px -44px rgba(24,45,70,.4)" }}>
          <p style={{ color: "#1d4ed8", fontSize: ".75rem", fontWeight: 700, letterSpacing: ".16em", textTransform: "uppercase" }}>Care.IO</p>
          <h1 style={{ marginTop: ".5rem", fontSize: "1.6rem", fontWeight: 700 }}>Something went wrong</h1>
          <p style={{ color: "#64748b", lineHeight: 1.7 }}>An unexpected error occurred. Your care information is still safe. Please try again.</p>
          <button
            type="button"
            onClick={() => reset()}
            style={{ marginTop: ".75rem", background: "#2563eb", color: "#fff", border: 0, borderRadius: 9999, padding: "0.75rem 1.5rem", fontWeight: 600, cursor: "pointer" }}
          >
            Try again
          </button>
          </section>
        </main>
      </body>
    </html>
  );
}
