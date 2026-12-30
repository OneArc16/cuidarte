const FALLBACK_PART = "Sin nombre";
const FORBIDDEN_PATH_CHARACTERS = /[\\/:*?"<>|\u0000-\u001f]+/g;

export type ActaEntregaZipLayoutInput = {
  id: string;
  documentNumber: string;
  fullName: string;
  categoriaName: string;
  deliveryDate: string;
};

export type ActaEntregaZipLayoutEntry = {
  id: string;
  path: string;
};

/** Makes a value safe as a single ZIP path segment while keeping accents readable. */
export function sanitizeActaEntregaPathPart(value: string): string {
  const sanitized = value
    .replace(FORBIDDEN_PATH_CHARACTERS, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[. ]+$/, "")
    .replace(/^\.+/, "")
    .trim();

  return sanitized === "" ? FALLBACK_PART : sanitized;
}

export function buildActaEntregaZipFilename(deliveryMonth: string | null): string {
  return deliveryMonth === null
    ? "actas-entrega.zip"
    : `${sanitizeActaEntregaPathPart(`actas-entrega-${deliveryMonth}`)}.zip`;
}

export function buildActaEntregaPersonZipFilename(item: {
  documentNumber: string;
  fullName: string;
}): string {
  return `${sanitizeActaEntregaPathPart(`${item.documentNumber} ${item.fullName.toUpperCase()}`)}.zip`;
}

/**
 * Computes the ZIP path of every acta: one folder per categoria and
 * `<documentNumber> <FULL NAME> <Categoria>.pdf`. Colliding names get the delivery
 * date appended first and then a ` (n)` counter.
 */
export function buildActaEntregaZipLayout(
  items: readonly ActaEntregaZipLayoutInput[],
): ActaEntregaZipLayoutEntry[] {
  const usedPaths = new Set<string>();

  return items.map((item) => {
    const folder = sanitizeActaEntregaPathPart(item.categoriaName);
    const baseName = sanitizeActaEntregaPathPart(
      `${item.documentNumber} ${item.fullName.toUpperCase()} ${item.categoriaName}`,
    );
    const pathFor = (name: string) => `${folder}/${name}.pdf`;
    const isTaken = (name: string) => usedPaths.has(pathFor(name).toLowerCase());

    let name = baseName;

    if (isTaken(name)) {
      name = `${baseName} ${item.deliveryDate}`;
    }

    if (isTaken(name)) {
      const dated = name;
      let counter = 2;

      do {
        name = `${dated} (${counter})`;
        counter += 1;
      } while (isTaken(name));
    }

    const path = pathFor(name);
    usedPaths.add(path.toLowerCase());

    return { id: item.id, path };
  });
}
