import { ImageResponse } from "next/og";
import { LIGHT_MARK_DATA_URL } from "@/lib/mark-svg";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#FFFFFF" }}>
        <img src={LIGHT_MARK_DATA_URL} width={126} height={126} alt="" />
      </div>
    ),
    size,
  );
}
