/**
 * Coins glyph (icons8) used as a drop-in replacement for the former lucide
 * lightning icon. Accepts a `className` so it slots into the same spots as a
 * lucide icon (sizing via height/width utility classes). Colour utilities
 * don't affect the PNG; the artwork ships pre-coloured.
 */
type CoinsIconProps = { className?: string };

export const CoinsIcon = ({ className }: CoinsIconProps) => (
  <img
    src="/icons8-coins-24.png"
    alt=""
    aria-hidden="true"
    draggable={false}
    className={className}
  />
);

export default CoinsIcon;
