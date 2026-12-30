export const ACTA_ENTREGA_PDF_RENDERER = Symbol("ACTA_ENTREGA_PDF_RENDERER");
export const ACTA_ENTREGA_PDF_ASSETS = Symbol("ACTA_ENTREGA_PDF_ASSETS");

export type ActaEntregaPdfRenderer = {
  /** Renders every HTML document to a PDF, in order, reusing one browser for the batch. */
  renderMany(htmlDocuments: readonly string[]): Promise<Buffer[]>;
};

export type ActaEntregaPdfAssets = {
  getInstitutionalLogoDataUrl(): Promise<string | null>;
  getMembreteDataUrl(): Promise<string>;
  /** Returns the active tenant logo or null when the tenant has none. */
  getTenantLogoDataUrl(tenantId: string): Promise<string | null>;
  /** Returns the tenant's active director signature or null when none is configured. */
  getDirectorSignatureDataUrl(tenantId: string): Promise<string | null>;
};
