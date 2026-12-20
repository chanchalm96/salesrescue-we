/** The plus mark as a data URL, for generated images (Open Graph, apple icon). */
export const MARK_DATA_URL =
  "data:image/svg+xml;base64," + Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path d="M14.4 24 L14.4 2.4 A2.4 2.4 0 0 1 16.8 0 L31.2 0 L24 14.4Z" fill="#1CC98B" stroke="#1CC98B" stroke-width="0.25"/><path d="M31.2 0 A2.4 2.4 0 0 1 33.6 2.4 L33.6 14.4 L24 14.4Z" fill="#0F9A69" stroke="#0F9A69" stroke-width="0.25"/><path d="M24 14.4 L45.6 14.4 A2.4 2.4 0 0 1 48 16.8 L48 31.2 L33.6 24Z" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="0.25"/><path d="M48 31.2 A2.4 2.4 0 0 1 45.6 33.6 L33.6 33.6 L33.6 24Z" fill="#0F9A69" stroke="#0F9A69" stroke-width="0.25"/><path d="M33.6 24 L33.6 45.6 A2.4 2.4 0 0 1 31.2 48 L16.8 48 L24 33.6Z" fill="#1CC98B" stroke="#1CC98B" stroke-width="0.25"/><path d="M16.8 48 A2.4 2.4 0 0 1 14.4 45.6 L14.4 33.6 L24 33.6Z" fill="#0F9A69" stroke="#0F9A69" stroke-width="0.25"/><path d="M24 33.6 L2.4 33.6 A2.4 2.4 0 0 1 0 31.2 L0 16.8 L14.4 24Z" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="0.25"/><path d="M0 16.8 A2.4 2.4 0 0 1 2.4 14.4 L14.4 14.4 L14.4 24Z" fill="#0F9A69" stroke="#0F9A69" stroke-width="0.25"/></svg>',
  ).toString("base64");

/** The mark for light backgrounds: the white parts turn dark (app icons on white). */
export const LIGHT_MARK_DATA_URL =
  "data:image/svg+xml;base64," +
  Buffer.from(Buffer.from(MARK_DATA_URL.split(",")[1], "base64").toString().replaceAll("#FFFFFF", "#0B1512")).toString("base64");
