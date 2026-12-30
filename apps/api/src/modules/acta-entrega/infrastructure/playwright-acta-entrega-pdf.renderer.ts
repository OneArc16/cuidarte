import { Injectable, InternalServerErrorException } from "@nestjs/common";
import { chromium, type Browser } from "playwright";

import playwrightEnv from "../../../common/playwright-env";
import { type ActaEntregaPdfRenderer } from "../domain/acta-entrega-pdf.ports";

@Injectable()
export class PlaywrightActaEntregaPdfRenderer implements ActaEntregaPdfRenderer {
  async renderMany(htmlDocuments: readonly string[]): Promise<Buffer[]> {
    let browser: Browser | undefined;

    try {
      browser = await chromium.launch({
        headless: true,
        env: playwrightEnv.createPlaywrightLaunchEnv(),
      });
      const pdfs: Buffer[] = [];

      for (const html of htmlDocuments) {
        const page = await browser.newPage();

        try {
          await page.setContent(html, { waitUntil: "load" });
          pdfs.push(
            Buffer.from(
              await page.pdf({
                format: "Letter",
                printBackground: true,
                preferCSSPageSize: true,
                margin: { top: "0", right: "0", bottom: "0", left: "0" },
              }),
            ),
          );
        } finally {
          await page.close();
        }
      }

      return pdfs;
    } catch (error) {
      throw new InternalServerErrorException("No fue posible generar las actas de entrega.", {
        cause: error,
      });
    } finally {
      await browser?.close();
    }
  }
}
