const HEADER_TITLE = "ACTA DE ENTREGA";
const MISSING_CITY_LABEL = "CIUDAD NO CONFIGURADA";

export type ActaEntregaPdfData = {
  documentNumber: string;
  fullName: string;
  categoriaName: string;
  deliveryDate: string;
  description: string;
  tenantName: string;
  tenantCity: string | null;
  tenantDepartment: string | null;
};

export type BuildActaEntregaPdfHtmlParams = {
  data: ActaEntregaPdfData;
  institutionalLogoDataUrl: string | null;
  membreteDataUrl: string | null;
  tenantLogoDataUrl: string | null;
  directorSignatureDataUrl: string | null;
};

export function formatActaEntregaCityLabel(city: string | null, department: string | null): string {
  const normalizedCity = city?.trim() ?? "";
  const normalizedDepartment = department?.trim() ?? "";

  if (normalizedCity !== "" && normalizedDepartment !== "") {
    return `${normalizedCity.toUpperCase()} - ${normalizedDepartment.toUpperCase()}`;
  }

  if (normalizedCity !== "") {
    return normalizedCity.toUpperCase();
  }

  if (normalizedDepartment !== "") {
    return normalizedDepartment.toUpperCase();
  }

  return MISSING_CITY_LABEL;
}

/** Converts an ISO `YYYY-MM-DD` date into the `DD-MM-YYYY` label used by the acta. */
export function formatActaEntregaPdfDate(deliveryDate: string): string {
  const [year, month, day] = deliveryDate.split("-");

  return `${day}-${month}-${year}`;
}

export function buildActaEntregaPdfHtml({
  data,
  institutionalLogoDataUrl,
  membreteDataUrl,
  tenantLogoDataUrl,
  directorSignatureDataUrl,
}: BuildActaEntregaPdfHtmlParams): string {
  const directorSignatureHtml =
    directorSignatureDataUrl === null
      ? ""
      : `<img class="signature-image" src="${escapeHtml(directorSignatureDataUrl)}" alt="Firma del director" />`;
  const institutionalLogoHtml =
    institutionalLogoDataUrl === null
      ? `<div class="logo-fallback">Gobernación del Magdalena</div>`
      : `<img src="${escapeHtml(institutionalLogoDataUrl)}" alt="Gobernación del Magdalena" />`;
  const tenantLogoHtml =
    tenantLogoDataUrl === null
      ? ""
      : `<img src="${escapeHtml(tenantLogoDataUrl)}" alt="Logo de ${escapeHtml(data.tenantName)}" />`;
  const letterheadHtml =
    membreteDataUrl === null
      ? ""
      : `<div class="pdf-letterhead" aria-hidden="true"><img src="${escapeHtml(membreteDataUrl)}" alt="" /></div>`;

  return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <title>${HEADER_TITLE}</title>
    <style>
      * { box-sizing: border-box; }
      @page { size: 215.9mm 279.4mm; margin: 0; }
      body {
        margin: 0;
        color: #111;
        font-family: Arial, sans-serif;
        font-size: 11px;
        line-height: 1.2;
      }
      .pdf-letterhead {
        position: fixed;
        top: 0;
        left: 0;
        z-index: 0;
        width: 215.9mm;
        height: 279.4mm;
        opacity: 0.45;
      }
      .pdf-letterhead img { display: block; width: 100%; height: 100%; object-fit: contain; }
      .page {
        position: relative;
        z-index: 1;
        width: 215.9mm;
        height: 279.4mm;
        padding: 47mm 12mm 0;
      }
      .box { border: 1px solid #111; margin-top: 2.5mm; }
      .header {
        display: grid;
        grid-template-columns: 38mm minmax(0, 1fr) 38mm;
        align-items: center;
        min-height: 11mm;
        padding: 1mm 2mm;
        border: 1px solid #111;
      }
      .header-title { text-align: center; font-size: 12px; font-weight: 700; }
      .header-logo { display: flex; height: 8mm; align-items: center; }
      .header-logo--tenant { justify-content: flex-end; }
      .header-logo img { max-width: 100%; max-height: 100%; object-fit: contain; }
      .logo-fallback { font-size: 8px; font-weight: 700; }
      .meta-table { width: 100%; border-collapse: collapse; border: 1px solid #111; border-top: 0; }
      .meta-table td { border: 1px solid #111; padding: 1.2mm 2mm; height: 8.5mm; }
      .meta-table td:first-child { width: 31mm; font-weight: 700; font-size: 10px; }
      .meta-table td:last-child { text-align: center; font-size: 12px; }
      .value {
        display: block;
        padding: 1mm 2mm;
      }
      .box-title { padding: 1.5mm 2mm; font-weight: 700; font-size: 10px; }
      .box-body { padding: 0 2mm 2mm; }
      .box-body .value { min-height: 6mm; font-size: 12px; }
      .description .value {
        min-height: 57mm;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
      }
      .signatures {
        display: grid;
        grid-template-columns: 1fr 1fr;
        height: 38mm;
        margin-top: 2.5mm;
        border: 1px solid #111;
      }
      .signature-cell {
        position: relative;
        text-align: center;
        font-size: 10px;
      }
      .signature-cell + .signature-cell { border-left: 1px solid #111; }
      .signature-line {
        position: absolute;
        right: 14mm;
        bottom: 9mm;
        left: 14mm;
        border-top: 1px solid #111;
      }
      .signature-label { position: absolute; right: 0; bottom: 3mm; left: 0; }
      .signature-image {
        position: absolute;
        bottom: 10mm;
        left: 50%;
        max-width: 60mm;
        max-height: 22mm;
        object-fit: contain;
        transform: translateX(-50%);
      }
    </style>
  </head>
  <body>
    ${letterheadHtml}
    <main class="page">
      <header class="header">
        <div class="header-logo">${institutionalLogoHtml}</div>
        <div class="header-title">${HEADER_TITLE}</div>
        <div class="header-logo header-logo--tenant">${tenantLogoHtml}</div>
      </header>
      <table class="meta-table">
        <tr><td>Ciudad:</td><td><span class="value">${escapeHtml(
          formatActaEntregaCityLabel(data.tenantCity, data.tenantDepartment),
        )}</span></td></tr>
        <tr><td>Fecha:</td><td>${escapeHtml(formatActaEntregaPdfDate(data.deliveryDate))}</td></tr>
        <tr><td>Lugar:</td><td><span class="value">${escapeHtml(
          data.tenantName.toUpperCase(),
        )}</span></td></tr>
        <tr><td>Beneficiado:</td><td><span class="value">${escapeHtml(
          `${data.fullName.toUpperCase()} (${data.documentNumber})`,
        )}</span></td></tr>
      </table>
      <section class="box">
        <div class="box-title">Categoria</div>
        <div class="box-body"><span class="value">${escapeHtml(data.categoriaName)}</span></div>
      </section>
      <section class="box description">
        <div class="box-title">Descripción</div>
        <div class="box-body"><span class="value">${escapeHtml(data.description)}</span></div>
      </section>
      <section class="signatures">
        <div class="signature-cell">
          <div class="signature-line"></div>
          <span class="signature-label">Firma del Beneficiado</span>
        </div>
        <div class="signature-cell">
          ${directorSignatureHtml}
          <div class="signature-line"></div>
          <span class="signature-label">Firma del Director o quien entrega</span>
        </div>
      </section>
    </main>
  </body>
</html>`;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[character] ?? character;
  });
}
