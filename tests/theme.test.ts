import { describe, it, expect } from "vitest";
import {
  contrast,
  defaultTheme,
  normalizeTheme,
  palettes,
  themeStyles,
} from "../src/theme";
describe("Personalização", () => {
  it("normaliza o nome e rejeita CSS e logos externos ou ativos", () => {
    const theme = normalizeTheme({
      brandName: "  Marca da equipe  ",
      colors: { background: "url(https://example.com)", primary: "#123456" },
      logoDataUrl: "data:image/svg+xml;base64,PHN2Zz4=",
    });
    expect(theme.brandName).toBe("Marca da equipe");
    expect(theme.colors.background).toBe(defaultTheme.colors.background);
    expect(theme.colors.primary).toBe("#123456");
    expect(theme.logoDataUrl).toBe("");
    expect(
      normalizeTheme({ logoDataUrl: "https://example.com/logo.png" })
        .logoDataUrl,
    ).toBe("");
  });
  it("aceita logos raster pequenos e limita o nome", () => {
    const logo = "data:image/png;base64,YWJj";
    expect(
      normalizeTheme({ logoDataUrl: logo, brandName: "A".repeat(80) }),
    ).toMatchObject({ logoDataUrl: logo, brandName: "A".repeat(60) });
    expect(
      normalizeTheme({
        logoDataUrl: "data:image/png;base64," + "a".repeat(200001),
      }).logoDataUrl,
    ).toBe("");
  });
  it("escolhe texto legível para botões e oferece paletas claras e escuras", () => {
    const white = normalizeTheme({
      colors: { primary: "#ffffff", background: "#ffffff" },
    });
    expect(themeStyles(white)["--button-text"]).toBe("#101010");
    expect(themeStyles(white).colorScheme).toBe("light");
    expect(
      themeStyles(normalizeTheme({ colors: { primary: "#000000" } }))[
        "--button-text"
      ],
    ).toBe("#ffffff");
    for (const colors of Object.values(palettes)) {
      expect(contrast(colors.text, colors.surface)).toBeGreaterThan(4.5);
      expect(contrast(colors.text, colors.background)).toBeGreaterThan(4.5);
    }
  });
});
