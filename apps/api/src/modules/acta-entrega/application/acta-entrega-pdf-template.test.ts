import assert from "node:assert/strict";
import test from "node:test";

import {
  buildActaEntregaPdfHtml,
  formatActaEntregaCityLabel,
  formatActaEntregaPdfDate,
} from "./acta-entrega-pdf-template";

const data = {
  documentNumber: "85160105",
  fullName: "Abdala Saad Lopez",
  categoriaName: "Dotación",
  deliveryDate: "2026-12-30",
  description: 'Línea 1\nLínea <b>2</b> & "más"',
  tenantName: "Centro de Vida del Adulto Mayor",
  tenantCity: "Guamal",
  tenantDepartment: "Magdalena",
};

test("formats city, date and fallbacks", () => {
  assert.equal(formatActaEntregaCityLabel("Guamal", "Magdalena"), "GUAMAL - MAGDALENA");
  assert.equal(formatActaEntregaCityLabel(" Guamal ", null), "GUAMAL");
  assert.equal(formatActaEntregaCityLabel(null, "Magdalena"), "MAGDALENA");
  assert.equal(formatActaEntregaCityLabel(null, null), "CIUDAD NO CONFIGURADA");
  assert.equal(formatActaEntregaPdfDate("2026-12-30"), "30-12-2026");
});

test("renders the header, rows, boxes and signature cells with formatted values", () => {
  const html = buildActaEntregaPdfHtml({
    data,
    institutionalLogoDataUrl: "data:image/png;base64,AAA",
    membreteDataUrl: "data:image/png;base64,BBB",
    tenantLogoDataUrl: "data:image/png;base64,CCC",
    directorSignatureDataUrl: null,
  });

  assert.match(html, /ACTA DE ENTREGA/);
  assert.match(html, /GUAMAL - MAGDALENA/);
  assert.match(html, /30-12-2026/);
  assert.match(html, /CENTRO DE VIDA DEL ADULTO MAYOR/);
  assert.match(html, /ABDALA SAAD LOPEZ \(85160105\)/);
  assert.match(html, /Categoria/);
  assert.match(html, /Dotación/);
  assert.match(html, /Descripción/);
  assert.match(html, /Firma del Beneficiado/);
  assert.match(html, /Firma del Director o quien entrega/);
  assert.match(html, /data:image\/png;base64,BBB/);
  assert.match(html, /data:image\/png;base64,CCC/);
});

test("escapes the description and preserves line breaks through CSS", () => {
  const html = buildActaEntregaPdfHtml({
    data,
    institutionalLogoDataUrl: null,
    membreteDataUrl: null,
    tenantLogoDataUrl: null,
    directorSignatureDataUrl: null,
  });

  assert.match(html, /Línea 1\nLínea &lt;b&gt;2&lt;\/b&gt; &amp; &quot;más&quot;/);
  assert.doesNotMatch(html, /<b>2<\/b>/);
  assert.match(html, /white-space: pre-wrap/);
  assert.match(html, /Gobernación del Magdalena/);
});

test("uses plain value cells without the light-blue form background", () => {
  const html = buildActaEntregaPdfHtml({
    data,
    institutionalLogoDataUrl: null,
    membreteDataUrl: null,
    tenantLogoDataUrl: null,
    directorSignatureDataUrl: null,
  });

  assert.doesNotMatch(html, /#dde3fb/i);
  assert.doesNotMatch(html, /value--framed/);
});

test("places the tenant director signature over the director line only", () => {
  const withSignature = buildActaEntregaPdfHtml({
    data,
    institutionalLogoDataUrl: null,
    membreteDataUrl: null,
    tenantLogoDataUrl: null,
    directorSignatureDataUrl: "data:image/png;base64,SIG",
  });
  const withoutSignature = buildActaEntregaPdfHtml({
    data,
    institutionalLogoDataUrl: null,
    membreteDataUrl: null,
    tenantLogoDataUrl: null,
    directorSignatureDataUrl: null,
  });

  assert.match(
    withSignature,
    /<img class="signature-image" src="data:image\/png;base64,SIG" alt="Firma del director" \/>\s*<div class="signature-line"><\/div>\s*<span class="signature-label">Firma del Director o quien entrega<\/span>/,
  );
  assert.equal(withSignature.match(/signature-image"/g)?.length, 1);
  assert.doesNotMatch(withoutSignature, /class="signature-image"/);
});
