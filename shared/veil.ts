const HEX = /^#([\da-f]{3}|[\da-f]{6})$/i;
const RGB = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i;

function channels(color: string): readonly string[] | null {
  const hex = HEX.exec(color.trim())?.[1];
  if (hex) {
    const pairs = hex.length === 3 ? [...hex].map((digit) => digit + digit) : (hex.match(/../g) ?? []);
    return pairs.map((pair) => String(Number.parseInt(pair, 16)));
  }
  return RGB.exec(color.trim())?.slice(1, 4) ?? null;
}

/**
 * A color thin enough to show what is under it. Paseo marks hover and press this way: the theme's
 * surfaces can equal the sidebar's own background, where they would not show.
 */
export function veil(color: string, alpha: number, fallback: string): string {
  const rgb = channels(color);
  return rgb ? `rgba(${rgb.join(", ")}, ${alpha})` : fallback;
}
