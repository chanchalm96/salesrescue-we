import { LabelToolbar } from "@/components/labels/label-toolbar";
import { getCurrentStore } from "@/lib/auth";
import { code128Svg } from "@/lib/code128";
import { labelLeads, parseLabelIds, type LabelLead } from "@/lib/labels";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "পার্সেল লেবেল — SalesRescue",
  robots: { index: false, follow: false },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function LabelsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<main id="main" className="min-h-screen bg-[#F1EFE8]" />}>
      <LabelsGate searchParams={searchParams} />
    </Suspense>
  );
}

const taka = (value: number) => `৳${Math.round(value).toLocaleString("en-IN")}`;
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka", day: "2-digit", month: "short", year: "numeric" });

async function LabelsGate({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const store = await getCurrentStore();
  if (!store) redirect("/login");
  const params = await searchParams;
  const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";
  const ids = parseLabelIds(first(params.ids));
  const asked = first(params.size);
  const size = asked === "sticker" ? "sticker" : asked === "invoice" ? "invoice" : "a4";
  const leads = await labelLeads(store.id, ids);
  const query = ids.length ? `ids=${ids.join(",")}` : "";

  return (
    <main id="main" className="min-h-screen bg-[#F1EFE8] px-4 py-6 text-black print:bg-white print:p-0">
      <style>{size === "sticker" ? "@page { size: 4in 3in; margin: 0; }" : "@page { size: A4; margin: 8mm; }"}</style>
      {size === "invoice" && leads.length ? (
        <div className="mx-auto grid max-w-[210mm] gap-4 print:block print:max-w-none">
          {leads.map((lead, i) => (
            <div
              key={lead.id}
              className={`h-[136mm] overflow-hidden bg-white p-6 shadow-sm print:p-[4mm] print:shadow-none ${i % 2 === 1 ? "print:break-after-page" : "print:border-b print:border-dashed print:border-black/40"}`}
            >
              <Invoice lead={lead} store={store} />
            </div>
          ))}
        </div>
      ) : null}
      <LabelToolbar ids={leads.map((lead) => lead.id)} size={size} query={query} />
      {leads.length === 0 ? (
        <div className="mx-auto max-w-md rounded-2xl bg-white p-8 text-center shadow-sm">
          <p className="text-lg font-bold">প্রিন্ট করার মতো কোনো লেবেল নেই</p>
          <p className="mt-2 text-sm leading-6 text-black/60">কুরিয়ারে বুক করা পার্সেলের লেবেল এখানে আসে। সব লেবেল আগেই প্রিন্ট হয়ে গেছে, অথবা এখনো কোনো পার্সেল বুক হয়নি।</p>
        </div>
      ) : size === "invoice" ? null : size === "sticker" ? (
        <div className="mx-auto grid w-[4in] gap-4 print:block print:w-auto print:gap-0">
          {leads.map((lead) => (
            <div key={lead.id} className="h-[3in] w-[4in] overflow-hidden bg-white shadow-sm print:break-after-page print:shadow-none">
              <Label lead={lead} store={store} compact />
            </div>
          ))}
        </div>
      ) : (
        <div className="mx-auto grid max-w-[210mm] grid-cols-2 gap-3 bg-white p-3 shadow-sm print:max-w-none print:gap-[3mm] print:p-0 print:shadow-none">
          {leads.map((lead) => (
            <div key={lead.id} className="h-[68mm] break-inside-avoid overflow-hidden rounded border border-dashed border-black/40">
              <Label lead={lead} store={store} />
            </div>
          ))}
        </div>
      )}
    </main>
  );
}

function Label({ lead, store, compact = false }: { lead: LabelLead; store: { name: string; phone: string | null }; compact?: boolean }) {
  const code = lead.consignmentId ?? lead.trackingCode;
  const svg = code ? code128Svg(code, { height: compact ? 44 : 40 }) : null;
  return (
    <div className={`flex h-full flex-col ${compact ? "p-3" : "p-2.5"} text-[11px] leading-snug`}>
      <div className="flex items-start justify-between gap-2 border-b border-black pb-1">
        <div className="min-w-0">
          <p className="text-[9px] uppercase tracking-wide text-black/60">প্রেরক · From</p>
          <p className="truncate text-[12px] font-bold">{store.name}</p>
          {store.phone ? <p className="font-numeric">{store.phone}</p> : null}
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[9px] uppercase tracking-wide text-black/60">ক্যাশ অন ডেলিভারি</p>
          <p className="font-numeric text-[20px] font-extrabold leading-none">{taka(lead.cod)}</p>
        </div>
      </div>
      <div className="mt-1 min-h-0 flex-1">
        <p className="text-[9px] uppercase tracking-wide text-black/60">প্রাপক · To</p>
        <p className="truncate text-[13px] font-bold">{lead.customerName || "Customer"}</p>
        <p className="font-numeric text-[13px] font-bold">{lead.phone ?? ""}</p>
        <p className="line-clamp-3 text-[11px]">
          {lead.address ?? ""}
          {lead.district && !(lead.address ?? "").includes(lead.district) ? `, ${lead.district}` : ""}
        </p>
        {lead.product ? <p className="mt-0.5 line-clamp-1 text-[10px] text-black/70">পণ্য: {lead.product}</p> : null}
      </div>
      <div className="mt-1 border-t border-black pt-1">
        {svg ? <div className="h-[40px] w-full [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} /> : null}
        <div className="mt-0.5 flex justify-between gap-2 font-numeric text-[10px]">
          <span>{lead.consignmentId ? `CID ${lead.consignmentId}` : "কুরিয়ারে বুক হয়নি"}</span>
          <span>{lead.trackingCode ?? ""}</span>
          <span>{day(lead.createdAt)}</span>
        </div>
      </div>
    </div>
  );
}

function Invoice({ lead, store }: { lead: LabelLead; store: { id: string; name: string; phone: string | null; logoUpdatedAt: string | null } }) {
  const items = lead.items.length ? lead.items : lead.product ? [{ name: lead.product, qty: 1, price: Math.max(0, lead.total - lead.shipping) }] : [];
  const subtotal = items.reduce((n, i) => n + i.qty * i.price, 0);
  const total = Math.max(lead.total, subtotal + lead.shipping);
  const due = Math.max(0, lead.cod || total - lead.advance);
  const code = lead.consignmentId ?? lead.trackingCode;
  const svg = code ? code128Svg(code, { height: 34 }) : null;
  const logo = store.logoUpdatedAt ? `/api/public/logo/${store.id}?v=${new Date(store.logoUpdatedAt).getTime()}` : null;
  return (
    <div className="flex h-full flex-col text-[12px] leading-snug">
      <div className="flex items-start justify-between gap-4 border-b-2 border-black pb-3">
        <div className="flex min-w-0 items-center gap-3">
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt="" className="h-12 w-12 rounded-lg object-cover" />
          ) : null}
          <div className="min-w-0">
            <p className="truncate text-[17px] font-bold">{store.name}</p>
            {store.phone ? <p className="font-numeric text-black/70">{store.phone}</p> : null}
          </div>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[15px] font-bold tracking-wide">ইনভয়েস</p>
          <p className="font-numeric text-black/70">#{lead.id.slice(0, 8).toUpperCase()}</p>
          <p className="text-black/70">{day(lead.createdAt)}</p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-[1fr_auto] gap-4">
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-wide text-black/55">ক্রেতা · Bill to</p>
          <p className="text-[14px] font-bold">{lead.customerName || "—"}</p>
          {lead.phone ? <p className="font-numeric">{lead.phone}</p> : null}
          <p className="line-clamp-2">{[lead.address, lead.district].filter(Boolean).join(", ")}</p>
        </div>
        {svg ? (
          <div className="text-center">
            <div dangerouslySetInnerHTML={{ __html: svg }} />
            <p className="font-numeric text-[10px]">{code}</p>
          </div>
        ) : null}
      </div>
      <table className="mt-3 w-full border-collapse">
        <thead>
          <tr className="border-y border-black text-left text-[11px]">
            <th className="py-1.5 font-semibold">পণ্য</th>
            <th className="w-12 py-1.5 text-center font-semibold">পরিমাণ</th>
            <th className="w-20 py-1.5 text-right font-semibold">দাম</th>
            <th className="w-24 py-1.5 text-right font-semibold">মোট</th>
          </tr>
        </thead>
        <tbody>
          {items.slice(0, 7).map((item, i) => (
            <tr key={i} className="border-b border-black/15">
              <td className="py-1.5 pr-2">{item.name}</td>
              <td className="py-1.5 text-center font-numeric">{item.qty}</td>
              <td className="py-1.5 text-right font-numeric">{taka(item.price)}</td>
              <td className="py-1.5 text-right font-numeric">{taka(item.qty * item.price)}</td>
            </tr>
          ))}
          {items.length > 7 ? (
            <tr>
              <td colSpan={4} className="py-1 text-black/60">
                আরও {items.length - 7}টা পণ্য
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
      <div className="mt-auto flex items-end justify-between gap-4 pt-3">
        <p className="max-w-[55%] text-[11px] text-black/60">{lead.note ? `নোট: ${lead.note}` : "আমাদের থেকে কেনার জন্য ধন্যবাদ।"}</p>
        <div className="w-56 text-[12px]">
          {lead.shipping ? (
            <p className="flex justify-between">
              <span>ডেলিভারি চার্জ</span>
              <span className="font-numeric">{taka(lead.shipping)}</span>
            </p>
          ) : null}
          <p className="flex justify-between">
            <span>মোট</span>
            <span className="font-numeric">{taka(total)}</span>
          </p>
          {lead.advance ? (
            <p className="flex justify-between">
              <span>অগ্রিম দেওয়া</span>
              <span className="font-numeric">− {taka(lead.advance)}</span>
            </p>
          ) : null}
          <p className="mt-1 flex justify-between border-t-2 border-black pt-1 text-[14px] font-bold">
            <span>ক্যাশ অন ডেলিভারি</span>
            <span className="font-numeric">{taka(due)}</span>
          </p>
        </div>
      </div>
    </div>
  );
}
