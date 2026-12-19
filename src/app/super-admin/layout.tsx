import { PreferenceBoot } from "@/components/dashboard/preference-boot";
import { preferenceBootScript } from "@/components/dashboard/pref-keys";
import type { ReactNode } from "react";

/** Super Admin uses the same light/dark and Bangla/English choice as the shop dashboard. */
export default function SuperAdminLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: preferenceBootScript }} />
      <PreferenceBoot />
      {children}
    </>
  );
}
