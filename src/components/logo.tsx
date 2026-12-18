/**
 * SalesRescue "+" mark: a green upright bar and a white crossbar woven
 * around an open diamond, each arm folded once in deep green.
 */
const PIECES = [
  { arm: "green", fold: false, d: "M14.4 24 L14.4 2.4 A2.4 2.4 0 0 1 16.8 0 L31.2 0 L24 14.4Z" },
  { arm: "green", fold: true, d: "M31.2 0 A2.4 2.4 0 0 1 33.6 2.4 L33.6 14.4 L24 14.4Z" },
  { arm: "white", fold: false, d: "M24 14.4 L45.6 14.4 A2.4 2.4 0 0 1 48 16.8 L48 31.2 L33.6 24Z" },
  { arm: "white", fold: true, d: "M48 31.2 A2.4 2.4 0 0 1 45.6 33.6 L33.6 33.6 L33.6 24Z" },
  { arm: "green", fold: false, d: "M33.6 24 L33.6 45.6 A2.4 2.4 0 0 1 31.2 48 L16.8 48 L24 33.6Z" },
  { arm: "green", fold: true, d: "M16.8 48 A2.4 2.4 0 0 1 14.4 45.6 L14.4 33.6 L24 33.6Z" },
  { arm: "white", fold: false, d: "M24 33.6 L2.4 33.6 A2.4 2.4 0 0 1 0 31.2 L0 16.8 L14.4 24Z" },
  { arm: "white", fold: true, d: "M0 16.8 A2.4 2.4 0 0 1 2.4 14.4 L14.4 14.4 L14.4 24Z" },
] as const;

const PALETTES = {
  // On dark backgrounds.
  light: { green: "#1CC98B", white: "#FFFFFF", fold: "#0F9A69" },
  // On light backgrounds: the white crossbar turns deep green-black.
  ink: { green: "#1CC98B", white: "#0A1F17", fold: "#0F9A69" },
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
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      {PIECES.map((piece) => {
        const fill = piece.fold ? palette.fold : palette[piece.arm];
        return <path key={piece.d} d={piece.d} fill={fill} stroke={fill} strokeWidth="0.25" />;
      })}
    </svg>
  );
}
