"use client";

export function PrintButton({ label }: { label: string }) {
  return (
    <button
      type="button"
      className="inline-flex min-h-10 items-center rounded-full bg-[#0B3B2E] px-5 text-sm font-semibold text-white print:hidden"
      onClick={() => window.print()}
    >
      {label}
    </button>
  );
}
