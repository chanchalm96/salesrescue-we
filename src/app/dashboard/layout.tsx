import { PreferenceBoot } from "@/components/dashboard/preference-boot";
import { preferenceBootScript } from "@/components/dashboard/pref-keys";
import type { ReactNode } from "react";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: preferenceBootScript }} />
      <PreferenceBoot />
      {children}
    </>
  );
}
