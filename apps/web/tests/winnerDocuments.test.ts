import { readFileSync } from "node:fs";
import path from "node:path";

import { unzipSync } from "fflate";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";

import { type Answers, emptyAnswers } from "@/components/winnerForm/answers";
import {
  buildDocumentsZip,
  documentsFor,
  fillDocument,
  type TemplateId,
} from "@/lib/documents/winnerDocuments";

// Tests run from apps/web.
const FILES: Record<TemplateId, string> = {
  "payment-request": "fy27-payment-request-form1.pdf",
  "prize-award": "Non-Employee Prize or Award Payment Form.pdf",
  w9: "W9.pdf",
  w8ben: "W8-BEN (Individuals).pdf",
  "foreign-national": "Non-Employee Foreign National Information.pdf",
};
const template = (id: TemplateId) =>
  readFileSync(path.resolve(process.cwd(), "../server/templates", FILES[id]));

const base: Answers = {
  ...emptyAnswers(),
  firstName: "Ada",
  middleName: "King",
  lastName: "Lovelace",
  initials: "AKL",
  dateOfBirth: "2000-01-31",
  andrewId: "alovelac",
  email: "ada@cmu.edu",
  addressLine1: "5000 Forbes Ave",
  addressLine2: "Apt 2",
  city: "Pittsburgh",
  state: "PA",
  zip: "15213",
  phone: "412-268-2000",
  employedByCmu: "no",
  currentlyEmployed: "no",
  signature: { kind: "typed", text: "Ada K. Lovelace" },
  signatureDate: "2026-12-23",
};

const citizen: Answers = { ...base, usCitizen: "yes", ssn: "123456789" };

const visitor: Answers = {
  ...base,
  usCitizen: "no",
  citizenshipCountry: "United Kingdom",
  residenceStreet: "12 St James's Square",
  residenceCity: "London",
  residenceState: "Greater London",
  residencePostalCode: "SW1Y 4JH",
  residenceCountry: "United Kingdom",
  hasItin: true,
  hasFtin: true,
  itin: "912-34-5678",
  ftin: "AB123456C",
  passportCountry: "United Kingdom",
  passportNumber: "123456789",
  passportExpiration: "2030-05-01",
  taxResidencyEnded: "no",
  visitPurpose: "20 Education/Procession Activities",
  immigrationStatus: "F-1 Student",
  statusStartDate: "2025-08-15",
  entryDate: "2025-08-20",
  employerForeignGovernment: "no",
  familyForeignOfficial: "no",
};

async function fill(id: TemplateId, answers: Answers) {
  const pdf = await fillDocument(id, template(id), answers, []);
  return (await PDFDocument.load(pdf)).getForm();
}

describe("which documents a winner gets", () => {
  const ids = (answers: Answers) => documentsFor(answers).map(({ template }) => template);

  it("gives US citizens and permanent residents a W-9", () => {
    expect(ids(citizen)).toEqual(["payment-request", "prize-award", "w9"]);
  });

  it("gives foreign nationals a W-8BEN and the foreign national form", () => {
    expect(ids(visitor)).toEqual(["payment-request", "prize-award", "w8ben", "foreign-national"]);
  });

  it("gives CMU employees only the payment request", () => {
    expect(ids({ ...visitor, employedByCmu: "yes" })).toEqual(["payment-request"]);
  });
});

describe("filling documents from the answers", () => {
  it("fills the payee on the payment request", async () => {
    const form = await fill("payment-request", citizen);
    expect(form.getTextField("Payee name").getText()).toBe("Ada King Lovelace");
    expect(form.getTextField("Address Line 1").getText()).toBe("5000 Forbes Ave");
    expect(form.getTextField("City State Zip").getText()).toBe("Pittsburgh, PA 15213");
    expect(form.getTextField("Date").getText()).toBe("12/23/2026");
    // The name starts after its "Payee legal name*:" label instead of under it.
    const [box] = form.getTextField("Payee name").acroField.getWidgets();
    expect(box?.getRectangle().x).toBeGreaterThanOrEqual(130);
  });

  it("sends payment to the mailing address when there is one", async () => {
    const form = await fill("payment-request", {
      ...citizen,
      hasMailingAddress: true,
      mailingLine1: "1 Main St",
      mailingCity: "Toronto",
      mailingState: "ON",
      mailingZip: "M5V 2T6",
      mailingCountry: "Canada",
    });
    expect(form.getTextField("Address Line 1").getText()).toBe("1 Main St");
    expect(form.getTextField("City State Zip").getText()).toBe("Toronto, ON M5V 2T6, Canada");
  });

  it("fills the prize form's recipient details", async () => {
    const form = await fill("prize-award", citizen);
    // The template's field names do not match their labels.
    expect(form.getTextField("Taxpayer ID").getText()).toBe("Ada King Lovelace");
    expect(form.getTextField("undefined").getText()).toBe("123-45-6789");
    expect(form.getTextField("Ledger").getText()).toBe("alovelac");
    expect(form.getDropdown("U.S. Citizen or US Taxing Resident").getSelected()).toEqual(["Yes"]);
    // Approvers are for the organizers to choose.
    expect(form.getTextField("ALG Approver").getText()).toBeUndefined();
  });

  it("fills the W-9", async () => {
    const form = await fill("w9", citizen);
    const field = (name: string) => form.getTextField(`topmostSubform[0].Page1[0].${name}`);
    expect(field("f1_01[0]").getText()).toBe("Ada King Lovelace");
    expect(field("Address_ReadOrder[0].f1_07[0]").getText()).toBe("5000 Forbes Ave, Apt 2");
    expect(field("Address_ReadOrder[0].f1_08[0]").getText()).toBe("Pittsburgh, PA 15213");
    expect(
      [field("f1_11[0]"), field("f1_12[0]"), field("f1_13[0]")].map((f) => f.getText()),
    ).toEqual(["123", "45", "6789"]);
    expect(
      form.getCheckBox("topmostSubform[0].Page1[0].Boxes3a-b_ReadOrder[0].c1_1[0]").isChecked(),
    ).toBe(true);
  });

  it("fills the W-8BEN", async () => {
    const form = await fill("w8ben", visitor);
    const field = (name: string) => form.getTextField(`topmostSubform[0].Page1[0].${name}`);
    expect(field("f_1[0]").getText()).toBe("Ada King Lovelace");
    expect(field("f_2[0]").getText()).toBe("United Kingdom");
    expect(field("f_4[0]").getText()).toBe("London, Greater London SW1Y 4JH");
    expect(field("f_6[0]").getText()).toBe("5000 Forbes Ave, Apt 2");
    expect(field("f_9[0]").getText()).toBe("912-34-5678");
    expect(field("f_12[0]").getText()).toBe("01-31-2000");
    expect(field("Date[0]").getText()).toBe("12-23-2026");
  });

  it("fills the foreign national form", async () => {
    const form = await fill("foreign-national", visitor);
    expect(form.getTextField("Last Name").getText()).toBe("Lovelace");
    expect(form.getTextField("Initial").getText()).toBe("K");
    expect(form.getTextField("ty").getText()).toBe("London");
    expect(form.getTextField("ProvinceRegion").getText()).toBe("Greater London");
    expect(form.getTextField("ty_2").getText()).toBe("Pittsburgh");
    expect(form.getDropdown("Dropdown13").getSelected()).toEqual(["F-1 Student"]);
    expect(form.getDropdown("Dropdown12").getSelected()).toEqual([
      "20 Education/Procession Activities",
    ]);
    expect(form.getRadioGroup("prizes/awards").getSelected()).toBe("Choice2");
    expect(form.getCheckBox("select if you do not have a TIN").isChecked()).toBe(false);
  });

  it("answers the foreign government questions", async () => {
    const no = await fill("foreign-national", visitor);
    expect(no.getRadioGroup("no 1").getSelected()).toBe("Choice2");
    expect(no.getRadioGroup("no 2").getSelected()).toBe("Choice5");
    expect(no.getRadioGroup("yes 1").getSelected()).toBeUndefined();

    const yes = await fill("foreign-national", {
      ...visitor,
      familyForeignOfficial: "yes",
      foreignGovernmentDescription: "My aunt is a city councillor in Leeds.",
    });
    expect(yes.getRadioGroup("yes 2").getSelected()).toBe("Choice3");
    expect(yes.getRadioGroup("no 2").getSelected()).toBeUndefined();
    expect(yes.getTextField("description").getText()).toBe(
      "My aunt is a city councillor in Leeds.",
    );
  });

  it("leaves out tax numbers the winner does not have", async () => {
    // A number typed and then unchecked is not used.
    const form = await fill("foreign-national", { ...visitor, ssn: "123-45-6789" });
    expect(form.getTextField("Social Security Number SSN").getText()).toBeUndefined();
    expect(form.getTextField("Individual Taxpayer Identification Number ITIN").getText()).toBe(
      "912-34-5678",
    );
  });

  it("marks the foreign national form when the winner has no US tax number", async () => {
    const form = await fill("foreign-national", { ...visitor, hasItin: false });
    expect(form.getCheckBox("select if you do not have a TIN").isChecked()).toBe(true);
    expect(form.getTextField("Individual Taxpayer Identification Number ITIN").getText()).toBe(
      undefined,
    );
  });

  describe("W-8BEN box 6b, FTIN not legally required", () => {
    const box = "topmostSubform[0].Page1[0].c1_01[0]";
    const ftin = "topmostSubform[0].Page1[0].f_10[0]";

    it("is checked when there is a US tax number but no FTIN", async () => {
      const form = await fill("w8ben", { ...visitor, hasFtin: false });
      expect(form.getCheckBox(box).isChecked()).toBe(true);
      // This template stores an empty field as "".
      expect(form.getTextField(ftin).getText() ?? "").toBe("");
    });

    it("is not checked when there is an FTIN", async () => {
      expect((await fill("w8ben", visitor)).getCheckBox(box).isChecked()).toBe(false);
    });

    it("is not checked when there is no tax number at all", async () => {
      const form = await fill("w8ben", { ...visitor, hasItin: false });
      expect(form.getCheckBox(box).isChecked()).toBe(false);
    });
  });

  it("writes an unlisted immigration status under Other", async () => {
    const form = await fill("foreign-national", {
      ...visitor,
      immigrationStatus: "Other",
      immigrationStatusOther: "H-1B",
    });
    expect(form.getDropdown("Dropdown13").getSelected()).toEqual(["Other"]);
    expect(form.getTextField("If other specify").getText()).toBe("H-1B");
  });

  it("still fills names that the built-in PDF font cannot write", async () => {
    const form = await fill("payment-request", { ...citizen, firstName: "Łukasz", lastName: "王" });
    expect(form.getTextField("Payee name").getText()).toBe("Łukasz King 王");
  });
});

describe("the download", () => {
  it("puts every applicable document in one ZIP", async () => {
    const zip = await buildDocumentsZip(visitor, [], async (id) => template(id));
    expect(Object.keys(unzipSync(zip)).sort()).toEqual([
      "Foreign National Information.pdf",
      "Payment Request.pdf",
      "Prize or Award Payment Form.pdf",
      "W-8BEN.pdf",
    ]);
  });
});
