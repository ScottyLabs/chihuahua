import { PDFDocument } from "pdf-lib";

import type { Answers } from "@/components/winnerForm/answers";

import { legalName, payeeAddress } from "./documents/payee";
import { formatDate, keepTopBoxOnly, saveFilled, setText } from "./documents/pdf";

/** One prize won by the payee. */
export interface Win {
  prizeName: string;
  /** The whole prize, in US cents. */
  amountCents: number;
  /** How many winners share the prize. */
  winnerCount: number;
}

// The "Purchase Details" lines on the payment request form, top to bottom.
const PURCHASE_DETAIL_FIELDS = [1, 2, 3, 4].map(
  (line) =>
    `Detailed description of purchase please provide who what when where  business purpose ${line}`,
);

// Where the "Payee legal name*:" label ends, in PDF points from the left edge of the page.
const PAYEE_NAME_START = 130;

export function formatUsd(cents: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    // Show cents only when there are some, such as "$500" but "$333.33".
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);
}

/** The payee's share of a prize, rounded to the nearest cent. */
export function shareCents({ amountCents, winnerCount }: Win) {
  return Math.round(amountCents / Math.max(1, winnerCount));
}

/**
 * One line per prize, such as "Winner of Best Design (1/3) - $500" for a $1,500 prize shared by
 * three winners. The share is left out when one person won the whole prize.
 */
export function describeWins(wins: Win[]): string[] {
  return wins.map((win) => {
    const split = win.winnerCount > 1 ? ` (1/${win.winnerCount})` : "";
    return `Winner of ${win.prizeName}${split} - ${formatUsd(shareCents(win))}`;
  });
}

/**
 * Fill the payment request form: the "Purchase Details" lines from the prizes, and the payee's
 * details from the winner's answers, when there are any. The result stays fillable, so that it can
 * still be corrected by hand.
 */
export async function fillPaymentRequest(
  template: ArrayBuffer | Uint8Array,
  wins: Win[],
  answers?: Answers,
) {
  const document = await PDFDocument.load(template);
  const form = document.getForm();
  const lines = describeWins(wins);
  const fields = PURCHASE_DETAIL_FIELDS.map((name) => form.getTextField(name));

  // More prizes than lines is rare. Keep every prize by sharing the last line.
  const lastLine = fields.length - 1;
  const fitted = [...lines.slice(0, lastLine), lines.slice(lastLine).join("; ")];

  fields.forEach((field, index) => {
    // Line 1 is also linked to a box in "Additional Details", where its text would appear again.
    if (index === 0) keepTopBoxOnly(document, field);
    field.setText(fitted[index] || undefined);
  });

  // The payee name box starts under its "Payee legal name*:" label. Start it after the label.
  const payee = form.getTextField("Payee name");
  for (const widget of payee.acroField.getWidgets()) {
    const box = widget.getRectangle();
    const right = box.x + box.width;
    const start = Math.max(box.x, PAYEE_NAME_START);
    widget.setRectangle({ ...box, x: start, width: right - start });
  }

  if (answers) {
    const address = payeeAddress(answers);
    setText(form, "Date", formatDate(answers.signatureDate));
    setText(form, "Payee name", legalName(answers));
    setText(form, "Address Line 1", address.line1);
    setText(form, "Address Line 2", address.line2);
    setText(form, "City State Zip", address.cityLine);
    setText(form, "Phone", answers.phone);
    setText(form, "Email", answers.email);
  }

  return saveFilled(document);
}
