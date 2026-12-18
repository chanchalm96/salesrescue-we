export const courierColor = {
  Steadfast: "#00B795",
  Pathao: "#E83330",
  RedX: "#DC2626",
  Paperfly: "#2563EB",
  Carrybee: "#F59E0B",
} as const;

export const ecosystem = [
  { name: "Steadfast", color: "#00B795" },
  { name: "Pathao", color: "#E83330" },
  { name: "RedX", color: "#DC2626" },
  { name: "Paperfly", color: "#2563EB" },
  { name: "Carrybee", color: "#F59E0B" },
  { name: "bKash", color: "#E2136E" },
  { name: "Nagad", color: "#F6921E" },
  { name: "WooCommerce", color: "#7F54B3" },
  { name: "Shopify", color: "#95BF47" },
  { name: "Custom Website", color: "#10B981" },
  { name: "Facebook Page", color: "#1877F2" },
  { name: "WhatsApp", color: "#25D366" },
  { name: "Telegram", color: "#229ED9" },
] as const;

export function scoreColor(ratio: number): string {
  if (ratio >= 80) return "#10B981";
  if (ratio >= 50) return "#D97706";
  return "#DC2626";
}
