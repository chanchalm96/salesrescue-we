import { SignupForm } from "@/components/signup-form";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "অ্যাকাউন্ট খুলুন — SalesRescue.com",
};

export default function SignupPage() {
  return <SignupForm />;
}
