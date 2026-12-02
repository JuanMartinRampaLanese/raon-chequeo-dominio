import { ImageResponse } from "next/og";

export const alt = "RAON — Chequeo de dominio y correo";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function ImagenOpenGraph() {
  return new ImageResponse(
    <div
      style={{
        alignItems: "stretch",
        background: "#f7f8fa",
        color: "#14213d",
        display: "flex",
        flexDirection: "column",
        fontFamily: "Arial, sans-serif",
        height: "100%",
        justifyContent: "space-between",
        padding: "72px 80px",
        width: "100%",
      }}
    >
      <div style={{ display: "flex", fontSize: 30, fontWeight: 700 }}>RAON</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
        <div
          style={{
            display: "flex",
            fontSize: 72,
            fontWeight: 700,
            letterSpacing: "-3px",
            lineHeight: 1.05,
            maxWidth: 940,
          }}
        >
          Chequeo de dominio y correo
        </div>
        <div style={{ display: "flex", fontSize: 28, maxWidth: 820 }}>
          Siete controles públicos, explicados en lenguaje claro.
        </div>
      </div>
      <div style={{ display: "flex", gap: 10, width: "100%" }}>
        {["#1d7a5c", "#8a5700", "#a33b32", "#65717f"].map((color) => (
          <div
            key={color}
            style={{ background: color, display: "flex", flex: 1, height: 18 }}
          />
        ))}
      </div>
    </div>,
    size,
  );
}
