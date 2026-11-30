export const colorNames = {
  background: "Fundo da página",
  surface: "Cartões e painéis",
  column: "Fundo das colunas",
  border: "Bordas",
  text: "Texto principal",
  muted: "Texto secundário",
  primary: "Cor de destaque",
};
export type ColorKey = keyof typeof colorNames;
export type DashboardTheme = {
  brandName: string;
  logoDataUrl: string;
  colors: Record<ColorKey, string>;
};
export const defaultTheme: DashboardTheme = {
  brandName: "Minha Lista",
  logoDataUrl: "",
  colors: {
    background: "#0e1420",
    surface: "#171f30",
    column: "#1c2638",
    border: "#293750",
    text: "#edf3ff",
    muted: "#9bb0ce",
    primary: "#6796ff",
  },
};
export const palettes = {
  Escuro: defaultTheme.colors,
  Claro: {
    background: "#f3f5f9",
    surface: "#ffffff",
    column: "#e7ecf4",
    border: "#cdd6e4",
    text: "#182235",
    muted: "#52637b",
    primary: "#3b5ad6",
  },
  Floresta: {
    background: "#0c1917",
    surface: "#122722",
    column: "#1a332c",
    border: "#315348",
    text: "#e8faf1",
    muted: "#a2c8b8",
    primary: "#4bd6a0",
  },
  Violeta: {
    background: "#171126",
    surface: "#241c37",
    column: "#302446",
    border: "#4b3c67",
    text: "#f4edff",
    muted: "#c1adcf",
    primary: "#bc9cff",
  },
} satisfies Record<string, DashboardTheme["colors"]>;
export const storageKey = (userId: string) => `minha-lista:theme:v1:${userId}`;
const logoPattern = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
export function normalizeTheme(input: unknown): DashboardTheme {
  const value =
    input && typeof input === "object"
      ? (input as Partial<DashboardTheme>)
      : {};
  const colors = { ...defaultTheme.colors };
  for (const key of Object.keys(colorNames) as ColorKey[]) {
    const color = value.colors?.[key];
    if (typeof color === "string" && /^#[\da-f]{6}$/i.test(color))
      colors[key] = color;
  }
  return {
    brandName:
      typeof value.brandName === "string" && value.brandName.trim()
        ? value.brandName.trim().slice(0, 60)
        : defaultTheme.brandName,
    logoDataUrl:
      typeof value.logoDataUrl === "string" &&
      value.logoDataUrl.length <= 200000 &&
      logoPattern.test(value.logoDataUrl)
        ? value.logoDataUrl
        : "",
    colors,
  };
}
export function readTheme(userId: string): DashboardTheme {
  try {
    return normalizeTheme(
      JSON.parse(localStorage.getItem(storageKey(userId)) ?? "null"),
    );
  } catch {
    return normalizeTheme(null);
  }
}
export function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string) {
  const x = luminance(a),
    y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
export function themeStyles(theme: DashboardTheme): Record<string, string> {
  const c = theme.colors;
  return {
    "--bg": c.background,
    "--surface": c.surface,
    "--column": c.column,
    "--line": c.border,
    "--text": c.text,
    "--muted": c.muted,
    "--blue": c.primary,
    "--button-text":
      contrast(c.primary, "#ffffff") >= contrast(c.primary, "#101010")
        ? "#ffffff"
        : "#101010",
    colorScheme: luminance(c.background) > 0.4 ? "light" : "dark",
  };
}
export function applyTheme(theme: DashboardTheme) {
  const root = document.documentElement;
  for (const [key, value] of Object.entries(themeStyles(theme))) {
    if (key === "colorScheme") root.style.colorScheme = value;
    else root.style.setProperty(key, value);
  }
  document.title = theme.brandName;
  document
    .querySelector('link[rel="icon"]')
    ?.setAttribute("href", theme.logoDataUrl || "/favicon.svg");
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", theme.colors.background);
}
