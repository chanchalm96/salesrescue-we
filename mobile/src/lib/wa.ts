import { api } from "./api";
import { DEFAULT_WA_TEMPLATES, normalizeWaTemplates, type WaTemplate } from "./shared/wa-templates";

let cached: WaTemplate[] | null = null;

/** The shop's WhatsApp message templates (the defaults until it saves its own). */
export async function waTemplates(force = false): Promise<WaTemplate[]> {
  if (cached && !force) return cached;
  try {
    const data = await api<{ settings: { waTemplates?: unknown } }>("/api/dashboard/settings");
    cached = normalizeWaTemplates(data.settings.waTemplates);
  } catch {
    cached = cached ?? DEFAULT_WA_TEMPLATES;
  }
  return cached;
}

export function setCachedWaTemplates(list: WaTemplate[]) {
  cached = list;
}
