import { ImageResponse } from "next/og";

export const alt = "EBII Green System by PT Sivia Teknologi Indonesia - IoT & AI Smart Aquaculture Monitoring";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px",
          color: "#ffffff",
          background: "linear-gradient(125deg, #020617 0%, #083344 50%, #065f46 100%)",
          fontFamily: "Arial, sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <div
            style={{
              width: "60px",
              height: "60px",
              borderRadius: "18px",
              background: "#14b8a6",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "32px",
              fontWeight: 700,
            }}
          >
            E
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: "30px", fontWeight: 700 }}>EBII Green System</span>
            <span style={{ marginTop: "5px", color: "#99f6e4", fontSize: "18px" }}>
              Smart Aquaculture Monitoring · PT Sivia Teknologi Indonesia
            </span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", maxWidth: "970px" }}>
          <div style={{ color: "#5eead4", fontSize: "20px", fontWeight: 700, marginBottom: "20px" }}>
            IOT + AI FOR SUSTAINABLE AQUACULTURE
          </div>
          <div style={{ fontSize: "58px", lineHeight: 1.12, fontWeight: 700 }}>
            Real-time water quality, energy, and carbon monitoring in one system.
          </div>
        </div>

        <div style={{ display: "flex", gap: "18px", color: "#ccfbf1", fontSize: "18px" }}>
          <span>8 Water Quality Sensors</span>
          <span>|</span>
          <span>AI Prediction &amp; Forecasting</span>
          <span>|</span>
          <span>Aerator Efficiency</span>
        </div>
      </div>
    ),
    size,
  );
}
