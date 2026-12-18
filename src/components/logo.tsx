/**
 * SalesRescue pinwheel mark: four folded blades turning around an open
 * centre, set as a "+". Each blade has a light and a shaded half.
 */
const BLADES = [
  { white: true, fold: false, d: "M16.00 9.74 23.30 17.04 30.60 9.74Z" },
  { white: true, fold: true, d: "M23.30 17.04 30.60 24.34 30.60 9.74Z" },
  { white: false, fold: false, d: "M22.26 16.00 14.96 23.30 22.26 30.60Z" },
  { white: false, fold: true, d: "M14.96 23.30 7.66 30.60 22.26 30.60Z" },
  { white: true, fold: false, d: "M16.00 22.26 8.70 14.96 1.40 22.26Z" },
  { white: true, fold: true, d: "M8.70 14.96 1.40 7.66 1.40 22.26Z" },
  { white: false, fold: false, d: "M9.74 16.00 17.04 8.70 9.74 1.40Z" },
  { white: false, fold: true, d: "M17.04 8.70 24.34 1.40 9.74 1.40Z" },
] as const;

const PALETTES = {
  // On dark backgrounds: white and green blades.
  light: { white: ["#FFFFFF", "#CFE3DA"], green: ["#10B981", "#0B8F64"] },
  // On light backgrounds: the white blades turn deep green-black.
  ink: { white: ["#0A1F17", "#24463A"], green: ["#10B981", "#0B8F64"] },
} as const;

export function LogoMark({
  className = "h-8 w-8",
  tone = "ink",
}: {
  className?: string;
  tone?: "ink" | "light";
}) {
  const palette = PALETTES[tone];
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      {BLADES.map((blade) => {
        const fill = (blade.white ? palette.white : palette.green)[blade.fold ? 1 : 0];
        return (
          <path key={blade.d} d={blade.d} fill={fill} stroke={fill} strokeWidth="1" strokeLinejoin="round" />
        );
      })}
    </svg>
  );
}
