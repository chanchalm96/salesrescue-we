export function LogoMark({
  className = "h-8 w-8",
  tone = "ink",
}: {
  className?: string;
  tone?: "ink" | "light";
}) {
  const shield = tone === "light" ? "#F4FBF8" : "#071E17";
  const shaft = tone === "light" ? "#041510" : "#FAF9F6";
  const arrow = tone === "light" ? "#0F766E" : "#10B981";
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path
        fill={shield}
        d="M16 2.2 27.4 7.2v8.8c0 6.4-4.9 11.1-11.4 13.3C9.5 27.1 4.6 22.4 4.6 16V7.2L16 2.2Z"
      />
      <path d="M16 9.4v10.2" stroke={shaft} strokeWidth="1.8" strokeLinecap="round" />
      <path
        d="M11.3 13.8 16 9.4l4.7 4.4"
        fill="none"
        stroke={arrow}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
