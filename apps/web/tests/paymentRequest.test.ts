import { readFileSync } from "node:fs";
import path from "node:path";

import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";

import { describeWins, fillPaymentRequest } from "@/lib/paymentRequest";

// Tests run from apps/web.
const template = readFileSync(
  path.resolve(process.cwd(), "../server/templates/fy27-payment-request-form1.pdf"),
);
const line = (number: number) =>
  `Detailed description of purchase please provide who what when where  business purpose ${number}`;

describe("purchase details", () => {
  it("shows the prize, the split, and the winner's share", () => {
    expect(
      describeWins([
        { prizeName: "Best Design", amountCents: 150_000, winnerCount: 3 },
        { prizeName: "Grand Prize", amountCents: 100_000, winnerCount: 3 },
        { prizeName: "Solo Prize", amountCents: 46_029, winnerCount: 1 },
      ]),
    ).toEqual([
      "Winner of Best Design (1/3) - $500",
      "Winner of Grand Prize (1/3) - $333.33",
      "Winner of Solo Prize - $460.29",
    ]);
  });
});

describe("filling the payment request form", () => {
  it("writes one prize per line and leaves the rest empty", async () => {
    const pdf = await fillPaymentRequest(template, [
      { prizeName: "Best Design", amountCents: 150_000, winnerCount: 3 },
      { prizeName: "Best Hack", amountCents: 200_000, winnerCount: 1 },
    ]);

    const form = (await PDFDocument.load(pdf)).getForm();
    expect(form.getTextField(line(1)).getText()).toBe("Winner of Best Design (1/3) - $500");
    expect(form.getTextField(line(2)).getText()).toBe("Winner of Best Hack - $2,000");
    expect(form.getTextField(line(3)).getText()).toBeUndefined();
    expect(form.getTextField(line(4)).getText()).toBeUndefined();
  });

  it("does not repeat line 1 in the box at the bottom of the page", async () => {
    const pdf = await fillPaymentRequest(template, [
      { prizeName: "Best Design", amountCents: 150_000, winnerCount: 3 },
    ]);

    const widgets = (await PDFDocument.load(pdf))
      .getForm()
      .getTextField(line(1))
      .acroField.getWidgets();
    expect(widgets).toHaveLength(1);
    // The remaining box is the Purchase Details line, high on the page.
    expect(widgets[0]?.getRectangle().y).toBeGreaterThan(200);
  });

  it("keeps every prize when there are more prizes than lines", async () => {
    const wins = ["A", "B", "C", "D", "E"].map((name) => ({
      prizeName: name,
      amountCents: 100,
      winnerCount: 1,
    }));

    const form = (await PDFDocument.load(await fillPaymentRequest(template, wins))).getForm();
    expect(form.getTextField(line(4)).getText()).toBe("Winner of D - $1; Winner of E - $1");
  });
});
