import { createReadStream } from "node:fs";
import { access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { HttpError } from "../middlewares/errorHandler.ts";

/** The PDF templates in `apps/server/templates`, by what they are used for. */
export const TEMPLATE_FILES = {
  // Update the file name when a new fiscal year's form is added.
  "payment-request": "fy27-payment-request-form1.pdf",
  "prize-award": "Non-Employee Prize or Award Payment Form.pdf",
  w9: "W9.pdf",
  w8ben: "W8-BEN (Individuals).pdf",
  "foreign-national": "Non-Employee Foreign National Information.pdf",
} as const;

export type TemplateId = keyof typeof TEMPLATE_FILES;

const templatesFolder = path.resolve(fileURLToPath(new URL("../../templates", import.meta.url)));

export function isTemplateId(id: string): id is TemplateId {
  return Object.hasOwn(TEMPLATE_FILES, id);
}

/** Open a template for sending. Only files listed in TEMPLATE_FILES can be opened. */
export async function openTemplate(id: string) {
  if (!isTemplateId(id)) {
    throw new HttpError(404, "There is no template with that name.");
  }
  const file = path.join(templatesFolder, TEMPLATE_FILES[id]);
  try {
    await access(file);
  } catch {
    throw new HttpError(404, `The template file ${TEMPLATE_FILES[id]} is missing.`);
  }
  return createReadStream(file);
}
