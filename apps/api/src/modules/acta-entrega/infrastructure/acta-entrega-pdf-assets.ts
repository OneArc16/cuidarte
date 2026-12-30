import { readFile } from "node:fs/promises";
import path from "node:path";

import { ConflictException, Injectable, InternalServerErrorException } from "@nestjs/common";

import { getRequiredPdfLetterheadDataUrl } from "../../../common/pdf-letterhead";
import { TenantBrandingService } from "../../tenant-branding/application/tenant-branding.service";
import { type ActaEntregaPdfAssets } from "../domain/acta-entrega-pdf.ports";

const INSTITUTIONAL_LOGO_RELATIVE_PATH = path.join("public", "logos", "gobernacion-magdalena.png");
let cachedInstitutionalLogoDataUrl: string | null | undefined;

@Injectable()
export class FileActaEntregaPdfAssets implements ActaEntregaPdfAssets {
  constructor(private readonly tenantBrandingService: TenantBrandingService) {}

  async getInstitutionalLogoDataUrl(): Promise<string | null> {
    if (cachedInstitutionalLogoDataUrl !== undefined) {
      return cachedInstitutionalLogoDataUrl;
    }

    const logoBuffer = await readInstitutionalLogo();

    cachedInstitutionalLogoDataUrl =
      logoBuffer === null ? null : `data:image/png;base64,${logoBuffer.toString("base64")}`;

    return cachedInstitutionalLogoDataUrl;
  }

  async getMembreteDataUrl(): Promise<string> {
    try {
      return await getRequiredPdfLetterheadDataUrl();
    } catch (error) {
      throw new InternalServerErrorException(
        "No fue posible cargar el membrete obligatorio del acta de entrega.",
        { cause: error },
      );
    }
  }

  async getTenantLogoDataUrl(tenantId: string): Promise<string | null> {
    try {
      const version = await this.tenantBrandingService.resolveActiveLogo(tenantId);
      const file = await this.tenantBrandingService.readLogoVersionFile(version);

      return `data:${file.contentType};base64,${file.buffer.toString("base64")}`;
    } catch (error) {
      if (error instanceof ConflictException) {
        return null;
      }

      throw error;
    }
  }
}

async function readInstitutionalLogo(): Promise<Buffer | null> {
  const candidatePaths = [
    path.resolve(process.cwd(), "apps", "web", INSTITUTIONAL_LOGO_RELATIVE_PATH),
    path.resolve(process.cwd(), "..", "web", INSTITUTIONAL_LOGO_RELATIVE_PATH),
  ];

  for (const candidatePath of candidatePaths) {
    try {
      return await readFile(candidatePath);
    } catch {
      continue;
    }
  }

  return null;
}
