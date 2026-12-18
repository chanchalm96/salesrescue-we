import { ImageResponse } from "next/og";
import { MARK_DATA_URL } from "@/lib/mark-svg";

export const alt = "SalesRescue.com — Abandoned order recovery and COD return protection for Bangladesh";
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
          padding: "72px 80px",
          background: "linear-gradient(135deg, #06120E 0%, #0A2A1F 60%, #0E3B2B 100%)",
          color: "#F4F6F5",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <img src={MARK_DATA_URL} width={88} height={88} alt="" />
          <div style={{ display: "flex", fontSize: 52, letterSpacing: -1 }}>
            <span style={{ fontWeight: 700 }}>sales</span>
            <span style={{ fontWeight: 400 }}>rescue</span>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 64, fontWeight: 700, lineHeight: 1.1, letterSpacing: -1.5, maxWidth: 980 }}>
            Recover abandoned orders. Stop fake COD returns.
          </div>
          <div style={{ fontSize: 30, color: "#9FE8C9" }}>
            5-courier fraud check · Smart partial COD · Bangla SMS recovery
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 26, color: "rgba(244,246,245,0.7)" }}>salesrescue.com · Made for Bangladesh</div>
      </div>
    ),
    size,
  );
}
