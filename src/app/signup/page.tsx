import { SignupForm } from "@/components/signup-form";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "অ্যাকাউন্ট খুলুন — SalesRescue.com",
  description: "SalesRescue.com-এ ফ্রি স্টোর অ্যাকাউন্ট খুলুন। WooCommerce, Shopify, কাস্টম ওয়েবসাইট বা Facebook পেজের জন্য অর্ডার রিকভারি ও COD সুরক্ষা।",
  alternates: { canonical: "/signup" },
};

export default function SignupPage() {
  return <SignupForm />;
}
