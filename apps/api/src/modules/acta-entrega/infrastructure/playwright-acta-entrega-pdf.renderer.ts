import { Injectable, InternalServerErrorException } from "@nestjs/common";
import { chromium, type Browser, type Page } from "playwright";

import playwrightEnv from "../../../common/playwright-env";
import { type ActaEntregaPdfRenderer } from "../domain/acta-entrega-pdf.ports";
import { mapWithConcurrency } from "../domain/map-with-concurrency";

// Chromium serializes PDF printing per browser, so parallelism comes from separate browsers,
// each reusing a single page.
const PDF_RENDER_BROWSERS = 4;
const MIN_DOCUMENTS_PER_BROWSER = 25;

@Injectable()
export class PlaywrightActaEntregaPdfRenderer implements ActaEntregaPdfRenderer {
  async renderMany(htmlDocuments: readonly string[]): Promise<Buffer[]> {
    const browserCount = Math.max(
      1,
      Math.min(PDF_RENDER_BROWSERS, Math.ceil(htmlDocuments.length / MIN_DOCUMENTS_PER_BROWSER)),
    );
    const browsers: Browser[] = [];

    try {
      const pages: Page[] = await Promise.all(
        Array.from({ length: browserCount }, async () => {
          const browser = await chromium.launch({
            headless: true,
            env: playwrightEnv.createPlaywrightLaunchEnv(),
          });

          browsers.push(browser);

          return browser.newPage();
        }),
      );
      const idlePages = [...pages];

      return await mapWithConcurrency(htmlDocuments, pages.length, async (html) => {
        const page = idlePages.pop();

        if (page === undefined) {
          throw new Error("No idle page available for PDF rendering.");
        }

        try {
          await page.setContent(html, { waitUntil: "load" });

          return Buffer.from(
            await page.pdf({
              format: "Letter",
              printBackground: true,
              preferCSSPageSize: true,
              margin: { top: "0", right: "0", bottom: "0", left: "0" },
            }),
          );
        } finally {
          idlePages.push(page);
        }
      });
    } catch (error) {
      throw new InternalServerErrorException("No fue posible generar las actas de entrega.", {
        cause: error,
      });
    } finally {
      await Promise.all(browsers.map((browser) => browser.close()));
    }
  }
}
