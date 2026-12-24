// Small helpers for filling PDF forms with pdf-lib. Everything runs in the browser.

import {
  type PDFDocument,
  type PDFField,
  type PDFForm,
  PDFName,
  type PDFPage,
  PDFRef,
  StandardFonts,
} from "pdf-lib";

import type { Signature } from "@/components/winnerForm/answers";

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Fill a text field. Empty values leave the field blank. */
export function setText(form: PDFForm, name: string, value: string | undefined) {
  const text = value?.trim();
  form.getTextField(name).setText(text || undefined);
}

/**
 * Choose a dropdown option, if it is one of the field's options. Spaces around options are ignored,
 * since some templates have options such as "04 Lecturing ".
 */
export function selectOption(form: PDFForm, name: string, option: string | undefined) {
  const field = form.getDropdown(name);
  const wanted = option?.trim();
  const match = wanted && field.getOptions().find((candidate) => candidate.trim() === wanted);
  if (match) field.select(match);
}

/** Turn "2026-12-23" into "12/23/2026", or "12-23-2026" with "-" as the separator. */
export function formatDate(isoDate: string, separator = "/") {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return isoDate.trim();
  const [, year, month, day] = match;
  return [month, day, year].join(separator);
}

/** Write a 9-digit number such as an SSN as "123-45-6789". */
export function formatTaxId(value: string) {
  const digits = value.replace(/\D/g, "");
  return digits.length === 9
    ? `${digits.slice(0, 3)}-${digits.slice(3, 5)}-${digits.slice(5)}`
    : value.trim();
}

/** Where a field sits on its page. */
export function fieldBox(document: PDFDocument, field: PDFField): { page: PDFPage; box: Box } {
  const widget = field.acroField.getWidgets()[0];
  if (!widget) throw new Error(`The field ${field.getName()} has no box on the page.`);
  const pages = document.getPages();
  const page = pages.find((candidate) => candidate.ref === widget.P()) ?? pages[0];
  if (!page) throw new Error("The PDF has no pages.");
  return { page, box: widget.getRectangle() };
}

/**
 * Some templates link one field to several boxes, so the same text appears more than once.
 * Keep only the top-most box.
 */
export function keepTopBoxOnly(document: PDFDocument, field: PDFField) {
  const kids = field.acroField.Kids();
  if (!kids || kids.size() < 2) return;

  const widgets = field.acroField.getWidgets();
  const keep = widgets.reduce(
    (top, widget, index) =>
      widget.getRectangle().y > (widgets[top]?.getRectangle().y ?? -1) ? index : top,
    0,
  );
  for (let index = widgets.length - 1; index >= 0; index -= 1) {
    if (index === keep) continue;
    const ref = kids.get(index);
    if (ref instanceof PDFRef) {
      for (const page of document.getPages()) page.node.removeAnnot(ref);
    }
    field.acroField.removeWidget(index);
  }
}

/**
 * Put the winner's signature in a box: the drawing, scaled to fit, or the typed name in italics.
 */
export async function drawSignature(
  document: PDFDocument,
  page: PDFPage,
  box: Box,
  signature: Signature,
) {
  if (!signature) return;

  if (signature.kind === "drawn") {
    const image = await document.embedPng(signature.image);
    const scale = Math.min(box.width / image.width, box.height / image.height);
    page.drawImage(image, {
      x: box.x,
      y: box.y,
      width: image.width * scale,
      height: image.height * scale,
    });
    return;
  }

  const text = signature.text.trim();
  if (!text) return;
  const font = await document.embedFont(StandardFonts.HelveticaOblique);
  const size = Math.min(14, box.height * 0.8);
  try {
    page.drawText(text, { x: box.x + 2, y: box.y + box.height * 0.2, size, font });
  } catch {
    // The built-in PDF fonts cannot write every alphabet. The winner can sign by hand instead.
  }
}

/** Write text on the page, outside any field, such as the date next to a signature. */
export async function drawLabel(document: PDFDocument, page: PDFPage, box: Box, text: string) {
  if (!text) return;
  const font = await document.embedFont(StandardFonts.Helvetica);
  page.drawText(text, { x: box.x, y: box.y, size: 10, font });
}

/**
 * Save a filled PDF. The result stays fillable, so mistakes can be corrected by hand.
 */
export async function saveFilled(document: PDFDocument) {
  const form = document.getForm();
  // Ask PDF viewers to redraw the fields, so the text shows in every viewer.
  form.acroForm.dict.set(PDFName.of("NeedAppearances"), document.context.obj(true));
  try {
    return await document.save();
  } catch {
    // pdf-lib draws field text with a font that lacks some letters, such as in non-Latin names.
    // Leave the drawing to the PDF viewer instead.
    return document.save({ updateFieldAppearances: false });
  }
}
