// The documents a winner downloads at the end of the form, filled in this browser.
// Answers and finished PDFs never go to the server: only the blank templates come from it.

import { zipSync } from "fflate";
import { PDFDocument } from "pdf-lib";

import {
  type Answers,
  hasForeignGovernmentTies,
  visibleSteps,
} from "@/components/winnerForm/answers";

import {
  describeWins,
  fillPaymentRequest,
  formatUsd,
  shareCents,
  type Win,
} from "../paymentRequest";
import {
  legalName,
  mailingAddress,
  middleInitial,
  payeeAddress,
  taxNumber,
  taxpayerId,
  usAddress,
} from "./payee";
import {
  drawLabel,
  drawSignature,
  fieldBox,
  formatDate,
  formatTaxId,
  saveFilled,
  selectOption,
  setText,
} from "./pdf";

/** The templates served by the server, by the ids the server knows them by. */
export type TemplateId = "payment-request" | "prize-award" | "w9" | "w8ben" | "foreign-national";

export interface WinnerDocument {
  template: TemplateId;
  /** The file name inside the ZIP. */
  fileName: string;
  /** What the document is, for the winner. */
  title: string;
}

const DOCUMENTS: Record<TemplateId, WinnerDocument> = {
  "payment-request": {
    template: "payment-request",
    fileName: "Payment Request.pdf",
    title: "Payment request",
  },
  "prize-award": {
    template: "prize-award",
    fileName: "Prize or Award Payment Form.pdf",
    title: "Non-employee prize or award payment form",
  },
  w9: { template: "w9", fileName: "W-9.pdf", title: "IRS Form W-9" },
  w8ben: { template: "w8ben", fileName: "W-8BEN.pdf", title: "IRS Form W-8BEN" },
  "foreign-national": {
    template: "foreign-national",
    fileName: "Foreign National Information.pdf",
    title: "Foreign national information form",
  },
};

/**
 * The documents that apply to this winner.
 *
 * - Everyone: the payment request.
 * - Not employed by CMU in the last six months: the non-employee prize form. CMU employees are
 *   paid through payroll, which uses other forms.
 * - US citizens and permanent residents: the W-9.
 * - Winners who answered the tax residency page: the W-8BEN and the foreign national form.
 */
export function documentsFor(answers: Answers): WinnerDocument[] {
  const ids: TemplateId[] = ["payment-request"];
  if (answers.employedByCmu === "no") ids.push("prize-award");
  if (answers.usCitizen === "yes") ids.push("w9");
  if (visibleSteps(answers).includes("tax")) ids.push("w8ben", "foreign-national");
  return ids.map((id) => DOCUMENTS[id]);
}

type Template = ArrayBuffer | Uint8Array;

async function fillPrizeAward(template: Template, answers: Answers, wins: Win[]) {
  const document = await PDFDocument.load(template);
  const form = document.getForm();
  const address = payeeAddress(answers);

  // This template's field names do not match their labels. Each is named for what it holds here.
  setText(form, "Taxpayer ID", legalName(answers)); // Recipient's name
  setText(form, "undefined", formatTaxId(taxpayerId(answers))); // Taxpayer ID
  setText(form, "Ledger", answers.andrewId); // Andrew ID
  setText(form, "1", address.line1);
  setText(form, "2", address.line2);
  setText(form, "Reasondescription of prizeaward purchase", address.cityLine);
  setText(form, "Contact Phone Number", answers.phone);
  // Approvers are chosen by the organizers, not the winner.
  setText(form, "ALG Approver", "");
  if (wins.length > 0) {
    const total = wins.reduce((sum, win) => sum + shareCents(win), 0);
    setText(form, "How was the noncash prizeaward purchased", formatUsd(total)); // Amount
    setText(
      form,
      "Note If the prizeaward was purchased using a university purchasing card scan and attach a copy of this completed form to the procurement card verification",
      describeWins(wins).join("; "),
    ); // Reason or description
  }
  selectOption(
    form,
    "U.S. Citizen or US Taxing Resident",
    answers.usCitizen === "yes" ? "Yes" : "No",
  );

  return saveFilled(document);
}

const W9 = "topmostSubform[0].Page1[0]";

// The W-9 has no fields for the signature and date, so they are written on the "Sign Here" line.
const W9_SIGNATURE = { x: 142, y: 192, width: 200, height: 18 };
const W9_DATE = { x: 392, y: 195, width: 120, height: 12 };

async function fillW9(template: Template, answers: Answers) {
  const document = await PDFDocument.load(template);
  const form = document.getForm();
  const address = usAddress(answers);
  const ssn = taxNumber(answers, "ssn").replace(/\D/g, "");

  setText(form, `${W9}.f1_01[0]`, legalName(answers));
  form.getCheckBox(`${W9}.Boxes3a-b_ReadOrder[0].c1_1[0]`).check(); // Individual
  setText(
    form,
    `${W9}.Address_ReadOrder[0].f1_07[0]`,
    [address.line1, address.line2].filter(Boolean).join(", "),
  );
  setText(form, `${W9}.Address_ReadOrder[0].f1_08[0]`, address.cityLine);
  if (ssn.length === 9) {
    setText(form, `${W9}.f1_11[0]`, ssn.slice(0, 3));
    setText(form, `${W9}.f1_12[0]`, ssn.slice(3, 5));
    setText(form, `${W9}.f1_13[0]`, ssn.slice(5));
  }

  const page = document.getPage(0);
  await drawSignature(document, page, W9_SIGNATURE, answers.signature);
  await drawLabel(document, page, W9_DATE, formatDate(answers.signatureDate));

  return saveFilled(document);
}

const W8 = "topmostSubform[0].Page1[0]";

async function fillW8ben(template: Template, answers: Answers) {
  const document = await PDFDocument.load(template);
  const form = document.getForm();
  // Line 2 asks for the city or town, state or province, and postal code together.
  const cityState = [answers.residenceCity, answers.residenceState]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(", ");
  const residenceCity = [cityState, answers.residencePostalCode.trim()].filter(Boolean).join(" ");
  // Line 4 is a mailing address that differs from the permanent residence, such as a US address.
  const mailing = mailingAddress(answers) ?? usAddress(answers);

  setText(form, `${W8}.f_1[0]`, legalName(answers));
  setText(form, `${W8}.f_2[0]`, answers.citizenshipCountry);
  setText(form, `${W8}.f_3[0]`, answers.residenceStreet);
  setText(form, `${W8}.f_4[0]`, residenceCity);
  setText(form, `${W8}.f_5[0]`, answers.residenceCountry);
  setText(form, `${W8}.f_6[0]`, [mailing.line1, mailing.line2].filter(Boolean).join(", "));
  setText(form, `${W8}.f_7[0]`, mailing.cityLine);
  setText(
    form,
    `${W8}.f_8[0]`,
    answers.hasMailingAddress ? answers.mailingCountry : "United States",
  );
  setText(form, `${W8}.f_9[0]`, formatTaxId(taxpayerId(answers)));
  setText(form, `${W8}.f_10[0]`, taxNumber(answers, "ftin"));
  // 6b: an FTIN is not needed from someone who gave a US taxpayer number instead.
  if (taxpayerId(answers) && !taxNumber(answers, "ftin")) {
    form.getCheckBox(`${W8}.c1_01[0]`).check();
  }
  setText(form, `${W8}.f_12[0]`, formatDate(answers.dateOfBirth, "-"));
  setText(form, `${W8}.Date[0]`, formatDate(answers.signatureDate, "-"));
  setText(form, `${W8}.f_21[0]`, legalName(answers));

  const { page, box } = fieldBox(document, form.getField(`${W8}.f_20[0]`));
  await drawSignature(document, page, { ...box, height: 18 }, answers.signature);

  return saveFilled(document);
}

async function fillForeignNational(template: Template, answers: Answers) {
  const document = await PDFDocument.load(template);
  const form = document.getForm();
  const us = usAddress(answers);

  setText(form, "Last Name", answers.lastName);
  setText(form, "First Name", answers.firstName);
  setText(form, "Initial", middleInitial(answers));
  setText(form, "Social Security Number SSN", formatTaxId(taxNumber(answers, "ssn")));
  setText(
    form,
    "Individual Taxpayer Identification Number ITIN",
    formatTaxId(taxNumber(answers, "itin")),
  );
  if (!taxpayerId(answers)) form.getCheckBox("select if you do not have a TIN").check();
  setText(form, "Foreign Tax Identification Number", taxNumber(answers, "ftin"));
  setText(form, "Date1_af_date", formatDate(answers.dateOfBirth));
  setText(form, "Email", answers.email);
  setText(form, "Employer Name", answers.currentlyEmployed === "yes" ? answers.employer : "");

  // Address in the US. The template names the city field "ty_2".
  setText(form, "Line 1", us.line1);
  setText(form, "Line 2", us.line2);
  setText(form, "ty_2", answers.city);
  setText(form, "State", answers.state);
  setText(form, "Zip Code", answers.zip);

  // Foreign address. The city field is named "ty".
  setText(form, "Line 1_2", answers.residenceStreet);
  setText(form, "ty", answers.residenceCity);
  setText(form, "ProvinceRegion", answers.residenceState);
  setText(form, "Postal Code", answers.residencePostalCode);
  setText(form, "Foreign Country", answers.residenceCountry);

  setText(form, "Country of Citizenship", answers.citizenshipCountry);
  setText(form, "Country that issued passport", answers.passportCountry);
  setText(form, "Passport Number", answers.passportNumber);
  setText(form, "Date2_af_date", formatDate(answers.passportExpiration));
  setText(form, "Visa  red number", answers.visaNumber);

  if (answers.taxResidencyEnded === "no") form.getRadioGroup("no 4").select("Choice1");
  if (answers.taxResidencyEnded === "yes") {
    form.getRadioGroup("yes 4").select("Choice3");
    setText(form, "Date8_af_date", formatDate(answers.taxResidencyEndDate));
  }

  // The winner chose these from the form's own lists.
  selectOption(form, "Dropdown13", answers.immigrationStatus);
  if (answers.immigrationStatus === "Other") {
    setText(form, "If other specify", answers.immigrationStatusOther);
  }
  selectOption(form, "Dropdown12", answers.visitPurpose);

  setText(form, "Date4_af_date", formatDate(answers.statusStartDate));
  setText(form, "Date3_af_date", formatDate(answers.entryDate));
  setText(form, "Date5_af_date", formatDate(answers.statusEndDate));

  form.getRadioGroup("prizes/awards").select("Choice2");

  // FCPA questions. Each yes and no is its own one-choice button on this template.
  if (answers.employerForeignGovernment === "yes") form.getRadioGroup("yes 1").select("Choice1");
  if (answers.employerForeignGovernment === "no") form.getRadioGroup("no 1").select("Choice2");
  if (answers.familyForeignOfficial === "yes") form.getRadioGroup("yes 2").select("Choice3");
  if (answers.familyForeignOfficial === "no") form.getRadioGroup("no 2").select("Choice5");
  if (hasForeignGovernmentTies(answers)) {
    // The box is two lines tall. Without a set size the text grows to fill it, and long text
    // would run off the end instead of wrapping.
    const description = form.getTextField("description");
    description.enableMultiline();
    // This field has no text style of its own to change the size in, so give it one.
    description.acroField.setDefaultAppearance("/Helv 10 Tf 0 g");
    setText(form, "description", answers.foreignGovernmentDescription);
  }

  setText(form, "Preparer", legalName(answers));
  setText(form, "Date7_af_date", formatDate(answers.signatureDate));
  const { page, box } = fieldBox(document, form.getField("Signature"));
  await drawSignature(document, page, box, answers.signature);

  return saveFilled(document);
}

/** Fill one document. */
export function fillDocument(id: TemplateId, template: Template, answers: Answers, wins: Win[]) {
  switch (id) {
    case "payment-request":
      return fillPaymentRequest(template, wins, answers);
    case "prize-award":
      return fillPrizeAward(template, answers, wins);
    case "w9":
      return fillW9(template, answers);
    case "w8ben":
      return fillW8ben(template, answers);
    case "foreign-national":
      return fillForeignNational(template, answers);
  }
}

/**
 * Fill every document that applies to the winner and put them in one ZIP file.
 *
 * `wins` are the winner's prizes. Until personal invite links exist the form does not know them,
 * so the prize lines are left for the organizers to fill in.
 */
export async function buildDocumentsZip(
  answers: Answers,
  wins: Win[],
  loadTemplate: (id: TemplateId) => Promise<Template>,
) {
  const documents = documentsFor(answers);
  const filled = await Promise.all(
    documents.map(async ({ template, fileName }) => {
      const pdf = await fillDocument(template, await loadTemplate(template), answers, wins);
      return [fileName, pdf] as const;
    }),
  );
  // PDFs are already compressed, so storing them as they are is just as small and faster.
  return zipSync(Object.fromEntries(filled), { level: 0 });
}
