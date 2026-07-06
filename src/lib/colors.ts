/** Map Norwegian color names to hex. Also accepts raw hex codes (#...). */
const COLOR_NAME_TO_HEX: Record<string, string> = {
  multicolor: "#FF6B6B",
  blå: "#4A90D9",
  rosa: "#E8A0BF",
  grønn: "#6BBF6B",
  gul: "#F5D547",
  rød: "#D94A4A",
  hvit: "#F5F5F5",
  grå: "#9E9E9E",
  brun: "#8B6F47",
  lilla: "#9B59B6",
  fiolett: "#7C3AED",
  oransje: "#E67E22",
  beige: "#D4C5A9",
  sort: "#333333",
  svart: "#333333",
  turkis: "#40C4AA",
  lyseblå: "#87CEEB",
  lyserosa: "#FFB6C1",
  mint: "#98E8C1",
  lavendel: "#B794F4",
  korall: "#FF7F7F",
  oliven: "#808000",
  navy: "#1E3A5F",
  burgundy: "#800020",
  gull: "#DAA520",
  sølv: "#C0C0C0",
  sand: "#C2B280",
  rust: "#B7410E",
  petrol: "#006D6F",
  plomme: "#673147",
  aprikos: "#FBCEB1",
  krem: "#FFFDD0",
};

const normalizeHex = (hex: string) => hex.replace("#", "").toLowerCase();

const slugifyColorName = (name: string) =>
  name
    .toLowerCase()
    .replace(/æ/g, "ae")
    .replace(/ø/g, "o")
    .replace(/å/g, "a")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export function getColorHex(color: string): string {
  if (!color) return "#CCCCCC";
  const trimmed = color.trim();
  if (trimmed.startsWith("#")) return trimmed;
  return COLOR_NAME_TO_HEX[trimmed.toLowerCase()] || "#CCCCCC";
}

export const getColorSlugFromHex = (hex?: string | null) => {
  if (!hex) return "";
  const normalized = normalizeHex(hex.trim());
  const match = Object.entries(COLOR_NAME_TO_HEX).find(
    ([, value]) => normalizeHex(value) === normalized,
  );
  if (!match) return "";
  return slugifyColorName(match[0]);
};
