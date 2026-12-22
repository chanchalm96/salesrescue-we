import * as Print from "expo-print";
import { api } from "./api";

import { labelsHtml, type LabelLead, type LabelSize } from "./labels-html";

export type { LabelLead, LabelSize };

export async function loadLabels(ids: string[] = []) {
  const q = ids.length ? `&ids=${ids.join(",")}` : "";
  return api<{ unprinted: number; store: { name: string; phone: string | null }; leads: LabelLead[] }>(`/api/dashboard/labels?list=1${q}`);
}

/** Opens Android's print screen (which also offers "Save as PDF"). */
export async function printLabels(leads: LabelLead[], store: { name: string; phone: string | null }, size: LabelSize) {
  await Print.printAsync({ html: labelsHtml(leads, store, size) });
}

export async function markPrinted(ids: string[]) {
  return api<{ unprinted: number }>("/api/dashboard/labels", { body: { ids } });
}
