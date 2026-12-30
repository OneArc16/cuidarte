import assert from "node:assert/strict";
import test from "node:test";

import {
  buildActaEntregaZipFilename,
  buildActaEntregaZipLayout,
  sanitizeActaEntregaPathPart,
} from "./acta-entrega-export-layout";

const base = {
  documentNumber: "85160105",
  fullName: "Abdala Saad Lopez",
  categoriaName: "Dotación",
  deliveryDate: "2026-12-30",
};

test("lays out one folder per categoria with cedula, uppercase name, categoria and date", () => {
  const layout = buildActaEntregaZipLayout([
    { id: "a", ...base },
    {
      id: "b",
      ...base,
      documentNumber: "1",
      fullName: "Ana Perez",
      categoriaName: "Salida de campo",
    },
  ]);

  assert.deepEqual(
    layout.map((entry) => [entry.id, entry.path]),
    [
      ["a", "Dotación/85160105 ABDALA SAAD LOPEZ Dotación 30-12-2026.pdf"],
      ["b", "Salida de campo/1 ANA PEREZ Salida de campo 30-12-2026.pdf"],
    ],
  );
});

test("includes the delivery date in every name and a counter on collisions", () => {
  const layout = buildActaEntregaZipLayout([
    { id: "a", ...base },
    { id: "b", ...base, deliveryDate: "2026-12-31" },
    { id: "c", ...base, deliveryDate: "2026-12-31" },
    { id: "d", ...base, deliveryDate: "2026-12-31" },
  ]);

  assert.deepEqual(
    layout.map((entry) => entry.path),
    [
      "Dotación/85160105 ABDALA SAAD LOPEZ Dotación 30-12-2026.pdf",
      "Dotación/85160105 ABDALA SAAD LOPEZ Dotación 31-12-2026.pdf",
      "Dotación/85160105 ABDALA SAAD LOPEZ Dotación 31-12-2026 (2).pdf",
      "Dotación/85160105 ABDALA SAAD LOPEZ Dotación 31-12-2026 (3).pdf",
    ],
  );
});

test("does not collide across different folders", () => {
  const layout = buildActaEntregaZipLayout([
    { id: "a", ...base },
    { id: "b", ...base, categoriaName: "Otra" },
  ]);

  assert.equal(new Set(layout.map((entry) => entry.path)).size, 2);
  assert.ok(layout[1]?.path.startsWith("Otra/"));
});

test("sanitizes path separators and reserved characters but keeps accents", () => {
  assert.equal(sanitizeActaEntregaPathPart('Salida/de: "campo"?'), "Salida de campo");
  assert.equal(sanitizeActaEntregaPathPart("  Dotación.. "), "Dotación");
  assert.equal(sanitizeActaEntregaPathPart("///"), "Sin nombre");

  const [entry] = buildActaEntregaZipLayout([{ id: "a", ...base, categoriaName: "A/B\\C" }]);

  assert.equal(entry?.path, "A B C/85160105 ABDALA SAAD LOPEZ A B C 30-12-2026.pdf");
});

test("builds the zip filename with the month when present", () => {
  assert.equal(buildActaEntregaZipFilename("2026-12"), "actas-entrega-2026-12.zip");
  assert.equal(buildActaEntregaZipFilename(null), "actas-entrega.zip");
});

test("keeps every entry inside its categoria folder even with path-like names", () => {
  const layout = buildActaEntregaZipLayout([
    { id: "a", ...base, categoriaName: "../../etc", fullName: "a/b" },
    { id: "b", ...base, categoriaName: "..", fullName: "..\\..\\x" },
  ]);

  for (const entry of layout) {
    assert.match(entry.path, /^[^/]+\/[^/]+\.pdf$/);
    assert.ok(!entry.path.split("/").some((segment) => segment === ".." || segment === "."));
  }
});
