import { describe, expect, it } from "vitest";

import { parseContentDispositionFilename } from "./acta-entrega-api";

describe("parseContentDispositionFilename", () => {
  it("prefers the UTF-8 filename so accents are kept", () => {
    expect(
      parseContentDispositionFilename(
        "attachment; filename=\"1 ROSA Dotacion.pdf\"; filename*=UTF-8''1%20ROSA%20Dotaci%C3%B3n.pdf",
      ),
    ).toBe("1 ROSA Dotación.pdf");
  });

  it("falls back to the plain filename and then to the default", () => {
    expect(
      parseContentDispositionFilename('attachment; filename="actas-entrega-2026-04.zip"'),
    ).toBe("actas-entrega-2026-04.zip");
    expect(parseContentDispositionFilename(null)).toBe("actas-entrega.zip");
  });
});
