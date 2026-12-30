// The winner's details, worded the way the forms ask for them.

import { type Answers, visibleSteps } from "@/components/winnerForm/answers";

export interface Address {
  line1: string;
  line2: string;
  /** Such as "Pittsburgh, PA 15213". */
  cityLine: string;
}

/** First, middle and last name, as on legal documents. */
export function legalName(answers: Answers) {
  return [answers.firstName, answers.middleName, answers.lastName]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(" ");
}

export function middleInitial(answers: Answers) {
  return answers.middleName.trim().charAt(0).toUpperCase();
}

function cityLine(city: string, state: string, zip: string, country = "") {
  const stateZip = [state, zip]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(" ");
  return [city, stateZip, country]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(", ");
}

/** The winner's US address. */
export function usAddress(answers: Answers): Address {
  return {
    line1: answers.addressLine1.trim(),
    line2: answers.addressLine2.trim(),
    cityLine: cityLine(answers.city, answers.state, answers.zip),
  };
}

/** The mailing address, if the winner gave one that differs from their US address. */
export function mailingAddress(answers: Answers): Address | undefined {
  if (!answers.hasMailingAddress) return undefined;
  const country = answers.mailingCountry.trim();
  const isUs = /^(us|usa|united states( of america)?)$/i.test(country.replace(/\./g, ""));
  return {
    line1: answers.mailingLine1.trim(),
    line2: answers.mailingLine2.trim(),
    cityLine: cityLine(
      answers.mailingCity,
      answers.mailingState,
      answers.mailingZip,
      isUs ? "" : country,
    ),
  };
}

/** Where payment should go: the mailing address if there is one, otherwise the US address. */
export function payeeAddress(answers: Answers): Address {
  return mailingAddress(answers) ?? usAddress(answers);
}

/**
 * A tax number as it goes on a form, or "" if the winner does not have it. US citizens and
 * permanent residents give an SSN on the first page. Others say on the tax page which numbers they
 * have; a number typed and then unchecked is not used.
 */
export function taxNumber(answers: Answers, field: "ssn" | "itin" | "ftin") {
  const onTaxPage = visibleSteps(answers).includes("tax");
  const has = {
    ssn: onTaxPage ? answers.hasSsn : answers.usCitizen === "yes",
    itin: onTaxPage && answers.hasItin,
    ftin: onTaxPage && answers.hasFtin,
  }[field];
  return has ? answers[field].trim() : "";
}

/** The US taxpayer number the winner gave: an SSN, or else an ITIN. */
export function taxpayerId(answers: Answers) {
  return taxNumber(answers, "ssn") || taxNumber(answers, "itin");
}
