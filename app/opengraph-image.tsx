import { ImageResponse } from "next/og";

export const alt =
  "SchoolTransport Pay - automated M-Pesa fees and SMS reminders for school shuttles";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background:
            "linear-gradient(135deg, #040b1d 0%, #071634 30%, #0a1f4d 60%, #040916 100%)",
          color: "#f1f5f9",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 68,
              height: 68,
              borderRadius: 18,
              background: "linear-gradient(135deg, #3b6cf4, #2563eb)",
              color: "#fff",
              fontSize: 26,
              fontWeight: 800,
            }}
          >
            STP
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 22,
              color: "#93c5fd",
              letterSpacing: 2,
              textTransform: "uppercase",
            }}
          >
            schooltransport pay
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div
            style={{
              display: "flex",
              fontSize: 80,
              fontWeight: 800,
              letterSpacing: -2.5,
              lineHeight: 1.05,
            }}
          >
            SchoolTransport Pay
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 36,
              color: "#cbd5e1",
              maxWidth: 920,
              lineHeight: 1.3,
            }}
          >
            Automated M-Pesa Fees &amp; SMS Reminders for School Shuttles
          </div>
        </div>

        <div style={{ display: "flex", gap: 14 }}>
          {["Paybill & Till", "HashBack SMS", "No Parent App"].map((tag) => (
            <div
              key={tag}
              style={{
                display: "flex",
                padding: "10px 22px",
                borderRadius: 999,
                border: "1px solid rgba(255,255,255,.18)",
                background: "rgba(255,255,255,.08)",
                fontSize: 24,
                color: "#e2e8f0",
              }}
            >
              {tag}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size },
  );
}
