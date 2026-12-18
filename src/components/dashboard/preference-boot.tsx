"use client";

import { applyDashboardPreferences } from "@/components/dashboard/prefs";
import { useLayoutEffect } from "react";

/** Re-applies saved prefs on client navigations, where the boot script does not run again. */
export function PreferenceBoot() {
  useLayoutEffect(() => {
    applyDashboardPreferences();
  }, []);
  return null;
}
