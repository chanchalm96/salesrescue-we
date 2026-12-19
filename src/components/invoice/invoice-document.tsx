import { PrintButton } from "@/components/invoice/print-button";
import { LogoMark } from "@/components/logo";
import type { PaymentRecord } from "@/lib/billing";
import { supportContacts } from "@/lib/support";

export type InvoiceBuyer = { name: string; ownerName: string; email: string; phone: string | null };

export function invoiceNumber(payment: Pick<PaymentRecord, "id" | "reviewedAt" | "createdAt">): string {
  const when = new Date(payment.reviewedAt ?? payment.createdAt);
  const month = `${when.getUTCFullYear()}${String(when.getUTCMonth() + 1).padStart(2, "0")}`;
  return `SR-${month}-${payment.id.replace(/-/g, "").slice(0, 6).toUpperCase()}`;
}

function taka(value: number): string {
  return `৳${value.toLocaleString("en-IN")}`;
}

function day(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Dhaka" }).format(new Date(iso));
}

/** A printable receipt for an approved payment. Bangla and English side by side so it works for both. */
export function InvoiceDocument({ payment, buyer, backHref }: { payment: PaymentRecord; buyer: InvoiceBuyer; backHref: string }) {
  const gross = payment.amount + payment.discount;
  const rows: [string, string][] = [
    ["তারিখ · Date", day(payment.reviewedAt ?? payment.createdAt)],
    ["পেমেন্ট · Paid by", `${payment.method === "bkash" ? "bKash" : "Nagad"} · TrxID ${payment.trxId ?? "—"}`],
  ];
  return (
    <main id="main" className="min-h-screen bg-[#F1EFE8] px-4 py-8 text-[#0F1F1A] print:bg-white print:p-0">
      <div className="mx-auto mb-4 flex max-w-3xl items-center justify-between print:hidden">
        <a className="text-sm font-semibold text-[#0B3B2E] underline underline-offset-2" href={backHref}>
          ← ফিরে যান · Back
        </a>
        <PrintButton label="প্রিন্ট / PDF · Print" />
      </div>
      <article className="mx-auto max-w-3xl rounded-2xl bg-white p-6 shadow-[0_12px_40px_rgba(7,30,23,0.08)] sm:p-10 print:rounded-none print:shadow-none">
        <header className="flex flex-wrap items-start justify-between gap-6 border-b border-[#E5E2D9] pb-6">
          <div className="flex items-center gap-3">
            <LogoMark className="h-10 w-10" tone="ink" />
            <div>
              <p className="font-numeric text-lg font-semibold">SalesRescue.com</p>
              <p className="text-sm text-[#5B6B65]">{supportContacts.email}</p>
              <p className="text-sm text-[#5B6B65]">{supportContacts.phoneDisplay}</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-2xl font-semibold">ইনভয়েস · Invoice</p>
            <p className="mt-1 font-numeric text-sm text-[#5B6B65]">{invoiceNumber(payment)}</p>
            <p className="mt-2 inline-flex rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-semibold text-[#166534]">পরিশোধিত · PAID</p>
          </div>
        </header>

        <section className="grid gap-6 py-6 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold tracking-wide text-[#5B6B65]">বিল যার নামে · BILLED TO</p>
            <p className="mt-2 font-semibold">{buyer.name}</p>
            <p className="text-sm text-[#5B6B65]">{buyer.ownerName}</p>
            <p className="text-sm text-[#5B6B65]">{buyer.email}</p>
            {buyer.phone ? <p className="text-sm text-[#5B6B65]">{buyer.phone}</p> : null}
          </div>
          <dl className="grid content-start gap-2 text-sm sm:justify-items-end">
            {rows.map(([label, value]) => (
              <div key={label} className="sm:text-right">
                <dt className="text-xs font-semibold tracking-wide text-[#5B6B65]">{label}</dt>
                <dd className="mt-0.5 font-numeric">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-y border-[#E5E2D9] text-left text-xs tracking-wide text-[#5B6B65]">
              <th className="py-2.5 font-semibold">বিবরণ · Description</th>
              <th className="py-2.5 text-right font-semibold">পরিমাণ · Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-[#F0EEE7]">
              <td className="py-3">
                SalesRescue {payment.planName ?? ""} — {payment.months} {payment.months > 1 ? "months" : "month"} ({payment.months} মাস)
                {payment.months >= 12 ? <span className="block text-xs text-[#5B6B65]">১২ মাসে ২ মাস ফ্রি · 2 months free</span> : null}
              </td>
              <td className="py-3 text-right font-numeric">{taka(gross)}</td>
            </tr>
            {payment.discount > 0 ? (
              <tr className="border-b border-[#F0EEE7]">
                <td className="py-3">
                  প্রোমো ছাড় · Promo {payment.promoCode ? <span className="font-numeric">({payment.promoCode})</span> : null}
                </td>
                <td className="py-3 text-right font-numeric">−{taka(payment.discount)}</td>
              </tr>
            ) : null}
          </tbody>
          <tfoot>
            <tr>
              <td className="pt-4 text-right font-semibold">মোট পরিশোধ · Total paid</td>
              <td className="pt-4 text-right font-numeric text-lg font-semibold">{taka(payment.amount)}</td>
            </tr>
          </tfoot>
        </table>

        <footer className="mt-10 border-t border-[#E5E2D9] pt-4 text-xs leading-5 text-[#5B6B65]">
          ধন্যবাদ। প্রশ্ন থাকলে WhatsApp করুন {supportContacts.whatsappDisplay}। · Thank you. Questions? WhatsApp {supportContacts.whatsappDisplay}.
        </footer>
      </article>
    </main>
  );
}
