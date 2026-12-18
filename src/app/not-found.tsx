import { NotFoundBody } from "@/components/not-found-body";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "পেজ পাওয়া যায়নি — SalesRescue.com",
  robots: { index: false },
};

export default function NotFound() {
  return <NotFoundBody />;
}
