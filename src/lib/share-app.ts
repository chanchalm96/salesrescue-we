/** Sharing the Android app: the /app page has the APK, install steps and the checksum. */
export const APP_SHARE_URL = "https://salesrescue.com/app";

export type ShareResult = "shared" | "copied" | "cancelled" | "failed";

export function appShareText(bn: boolean): string {
  return bn
    ? "SalesRescue অ্যাপ: অসম্পূর্ণ অর্ডার উদ্ধার, কুরিয়ার ফ্রড চেক আর নতুন অর্ডারের নোটিফিকেশন। এখান থেকে নামান:"
    : "SalesRescue app: recover abandoned orders, check courier fraud and get new-order alerts. Download it here:";
}

export function whatsappShareHref(bn: boolean): string {
  return `https://wa.me/?text=${encodeURIComponent(`${appShareText(bn)} ${APP_SHARE_URL}`)}`;
}

/** The phone's own share sheet when there is one (the app and mobile browsers), else copy the link. */
export async function shareApp(bn: boolean): Promise<ShareResult> {
  const data = { title: "SalesRescue", text: appShareText(bn), url: APP_SHARE_URL };
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share(data);
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
    }
  }
  try {
    await navigator.clipboard.writeText(`${data.text} ${data.url}`);
    return "copied";
  } catch {
    return "failed";
  }
}
