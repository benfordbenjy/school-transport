import { ImageResponse } from "next/og";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #3b6cf4, #2563eb)",
          color: "#fff",
          fontSize: 13,
          fontWeight: 800,
          letterSpacing: -0.5,
        }}
      >
        STP
      </div>
    ),
    { ...size },
  );
}
