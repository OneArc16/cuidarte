import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildReportFilterKey } from "@cuidarte/contracts";

describe("buildReportFilterKey", () => {
  it("includes only the trimmed search for actas de entrega", () => {
    assert.equal(
      buildReportFilterKey("ACTAS_ENTREGA", {
        search: "  Maria ",
        activityTypeId: null,
        organizer: null,
      }),
      "Maria\u001f",
    );
    assert.equal(buildReportFilterKey("ACTAS_ENTREGA", null), "\u001f");
  });

  it("adds the categoria to the actas de entrega key", () => {
    assert.equal(
      buildReportFilterKey("ACTAS_ENTREGA", { search: "Maria", categoriaId: "cat-1" }),
      "Maria\u001fcat-1",
    );
    assert.equal(buildReportFilterKey("ACTAS_ENTREGA", { categoriaId: null }), "\u001f");
  });

  it("keeps the sesiones grupales key and the empty key of other types unchanged", () => {
    assert.equal(
      buildReportFilterKey("ACTAS_SESIONES_GRUPALES", {
        search: " x ",
        activityTypeId: "t",
        organizer: null,
      }),
      "x\u001ft\u001f",
    );
    assert.equal(buildReportFilterKey("FORMATOS_ENTREGA_ALIMENTACION", { search: "x" }), "");
  });
});
