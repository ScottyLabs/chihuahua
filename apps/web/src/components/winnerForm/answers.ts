// Questions and rules for the winner form described in FLOW.md, section 4.5.
// Answers never leave the browser.

export type YesNo = "" | "yes" | "no";

export type Signature = { kind: "drawn"; image: string } | { kind: "typed"; text: string } | null;

export interface Answers {
  firstName: string;
  lastName: string;
  initials: string;
  middleName: string;
  dateOfBirth: string;
  andrewId: string;
  email: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  zip: string;
  hasMailingAddress: boolean;
  mailingLine1: string;
  mailingLine2: string;
  mailingCity: string;
  mailingState: string;
  mailingZip: string;
  mailingCountry: string;
  phone: string;
  employedByCmu: YesNo;
  currentlyEmployed: YesNo;
  employer: string;
  /** Whether the winner is a US citizen or permanent resident, who file a W-9. */
  usCitizen: YesNo;
  ssn: string;

  citizenshipCountry: string;
  residenceStreet: string;
  residenceCity: string;
  /** Optional, since many countries have no states or provinces. */
  residenceState: string;
  residencePostalCode: string;
  residenceCountry: string;
  /** Which tax numbers the winner has, on the tax page. Each one checked asks for the number. */
  hasSsn: boolean;
  hasItin: boolean;
  hasFtin: boolean;
  itin: string;
  ftin: string;
  passportCountry: string;
  passportNumber: string;
  passportExpiration: string;
  visaNumber: string;
  taxResidencyEnded: YesNo;
  taxResidencyEndDate: string;
  visitPurpose: string;
  immigrationStatus: string;
  /** The immigration status, when it is not one of IMMIGRATION_STATUSES. */
  immigrationStatusOther: string;
  statusStartDate: string;
  entryDate: string;
  statusEndDate: string;
  /** Foreign Corrupt Practices Act (FCPA) questions on CMU's Foreign National Information form. */
  employerForeignGovernment: YesNo;
  familyForeignOfficial: YesNo;
  /** Required when either answer above is yes. */
  foreignGovernmentDescription: string;

  signature: Signature;
  signatureDate: string;
}

/** Text answers, which are the ones typed into inputs. */
export type TextField = {
  [K in keyof Answers]: Answers[K] extends string ? K : never;
}[keyof Answers];

/** Yes or no answers. */
export type YesNoField = {
  [K in keyof Answers]: Answers[K] extends YesNo ? K : never;
}[keyof Answers];

/** Whether the winner said yes to either foreign government question. */
export function hasForeignGovernmentTies(answers: Answers) {
  return answers.employerForeignGovernment === "yes" || answers.familyForeignOfficial === "yes";
}

/** CMU's guidance on the Foreign Corrupt Practices Act, linked from its Foreign National form. */
export const FCPA_GUIDANCE_URL = "https://www.cmu.edu/ogc/Guidance/fcpa/fcpaguide.html";

export type Errors = Partial<Record<keyof Answers, string>>;

export function today() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

export function emptyAnswers(): Answers {
  return {
    firstName: "",
    lastName: "",
    initials: "",
    middleName: "",
    dateOfBirth: "",
    andrewId: "",
    email: "",
    addressLine1: "",
    addressLine2: "",
    city: "",
    state: "",
    zip: "",
    hasMailingAddress: false,
    mailingLine1: "",
    mailingLine2: "",
    mailingCity: "",
    mailingState: "",
    mailingZip: "",
    mailingCountry: "",
    phone: "",
    employedByCmu: "",
    currentlyEmployed: "",
    employer: "",
    usCitizen: "",
    ssn: "",
    citizenshipCountry: "",
    residenceStreet: "",
    residenceCity: "",
    residenceState: "",
    residencePostalCode: "",
    residenceCountry: "",
    hasSsn: false,
    hasItin: false,
    hasFtin: false,
    itin: "",
    ftin: "",
    passportCountry: "",
    passportNumber: "",
    passportExpiration: "",
    visaNumber: "",
    taxResidencyEnded: "",
    taxResidencyEndDate: "",
    visitPurpose: "",
    immigrationStatus: "",
    immigrationStatusOther: "",
    statusStartDate: "",
    entryDate: "",
    statusEndDate: "",
    employerForeignGovernment: "",
    familyForeignOfficial: "",
    foreignGovernmentDescription: "",
    signature: null,
    signatureDate: today(),
  };
}

export type StepId = "details" | "tax" | "signature" | "review";

export const STEP_TITLES: Record<StepId, string> = {
  details: "Your details",
  tax: "Tax residency",
  signature: "Signature",
  review: "Review",
};

/**
 * The pages this winner sees. The tax page depends on answers to the first page. The last page
 * shows every answer for the winner to check.
 */
export function visibleSteps(answers: Answers): StepId[] {
  const needsTaxPage = answers.usCitizen === "no" && answers.employedByCmu === "no";
  return needsTaxPage
    ? ["details", "tax", "signature", "review"]
    : ["details", "signature", "review"];
}

const DIGITS_9 = /^\d{3}-?\d{2}-?\d{4}$/;

/** Find problems with the answers on one page. An empty result means the page is complete. */
export function validateStep(step: StepId, answers: Answers): Errors {
  const errors: Errors = {};
  const require = (field: TextField, message: string) => {
    if (!answers[field].trim()) errors[field] = message;
  };
  const check = (field: TextField, valid: (value: string) => boolean, message: string) => {
    const value = answers[field].trim();
    if (value && !valid(value)) errors[field] = message;
  };
  const requireChoice = (field: YesNoField) => {
    if (!answers[field]) errors[field] = "Choose yes or no.";
  };

  if (step === "details") {
    require("firstName", "Enter your first name.");
    require("lastName", "Enter your last name.");
    require("initials", "Enter your initials.");
    require("dateOfBirth", "Enter your date of birth.");
    check("dateOfBirth", (value) => value < today(), "Your date of birth must be in the past.");
    require("email", "Enter your email address.");
    check(
      "email",
      (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
      "Enter a valid email address.",
    );
    require("addressLine1", "Enter your street address.");
    require("city", "Enter your city.");
    require("state", "Choose your state.");
    require("zip", "Enter your ZIP code.");
    check(
      "zip",
      (value) => /^\d{5}(-\d{4})?$/.test(value),
      "Enter a 5-digit ZIP code, such as 15213.",
    );
    if (answers.hasMailingAddress) {
      require("mailingLine1", "Enter the street address.");
      require("mailingCity", "Enter the city.");
      require("mailingCountry", "Enter the country.");
    }
    require("phone", "Enter your phone number.");
    check(
      "phone",
      (value) => /^\+?[\d\s().-]+$/.test(value) && value.replace(/\D/g, "").length >= 10,
      "Enter a phone number with at least 10 digits.",
    );
    requireChoice("employedByCmu");
    if (answers.employedByCmu === "no") {
      requireChoice("currentlyEmployed");
      if (answers.currentlyEmployed === "yes") require("employer", "Enter your employer.");
    }
    requireChoice("usCitizen");
    if (answers.usCitizen === "yes") {
      require("ssn", "Enter your Social Security number.");
      check("ssn", (value) => DIGITS_9.test(value), "Enter 9 digits, such as 123-45-6789.");
    }
  }

  if (step === "tax") {
    require("citizenshipCountry", "Enter your country of citizenship.");
    require("residenceStreet", "Enter the street address.");
    require("residenceCity", "Enter the city or town.");
    require("residenceCountry", "Enter the country.");
    // The winner needs at least one tax number, and gives each one they say they have.
    if (!answers.hasSsn && !answers.hasItin && !answers.hasFtin) {
      // Shown with the checkboxes, which have no answer of their own to attach it to.
      errors.hasSsn = "Check at least one tax number that you have.";
    }
    if (answers.hasSsn) {
      require("ssn", "Enter your Social Security number.");
      check("ssn", (value) => DIGITS_9.test(value), "Enter 9 digits, such as 123-45-6789.");
    }
    if (answers.hasItin) {
      require("itin", "Enter your ITIN.");
      check("itin", (value) => DIGITS_9.test(value), "Enter 9 digits, such as 912-34-5678.");
    }
    if (answers.hasFtin) require("ftin", "Enter your foreign tax identification number.");
    require("passportCountry", "Enter the country that issued your passport.");
    require("passportNumber", "Enter your passport number.");
    require("passportExpiration", "Enter your passport's expiration date.");
    requireChoice("taxResidencyEnded");
    if (answers.taxResidencyEnded === "yes") {
      require("taxResidencyEndDate", "Enter the date your tax residency ended.");
    }
    require("visitPurpose", "Choose the purpose of your visit.");
    require("immigrationStatus", "Choose your immigration status.");
    if (answers.immigrationStatus === "Other") {
      require("immigrationStatusOther", "Enter your immigration status.");
    }
    require("statusStartDate", "Enter the date your immigration status started.");
    require("entryDate", "Enter the date you entered the US.");
    if (
      answers.statusStartDate &&
      answers.statusEndDate &&
      answers.statusEndDate < answers.statusStartDate
    ) {
      errors.statusEndDate = "The end date must be after the start date.";
    }
    requireChoice("employerForeignGovernment");
    requireChoice("familyForeignOfficial");
    if (hasForeignGovernmentTies(answers)) {
      require("foreignGovernmentDescription", "Describe the connection to a foreign government.");
    }
  }

  if (step === "signature") {
    const { signature } = answers;
    if (!signature || (signature.kind === "typed" && !signature.text.trim())) {
      errors.signature = "Sign the form.";
    }
    require("signatureDate", "Enter today's date.");
  }

  return errors;
}

export const US_STATES = [
  ["AL", "Alabama"],
  ["AK", "Alaska"],
  ["AZ", "Arizona"],
  ["AR", "Arkansas"],
  ["CA", "California"],
  ["CO", "Colorado"],
  ["CT", "Connecticut"],
  ["DE", "Delaware"],
  ["DC", "District of Columbia"],
  ["FL", "Florida"],
  ["GA", "Georgia"],
  ["HI", "Hawaii"],
  ["ID", "Idaho"],
  ["IL", "Illinois"],
  ["IN", "Indiana"],
  ["IA", "Iowa"],
  ["KS", "Kansas"],
  ["KY", "Kentucky"],
  ["LA", "Louisiana"],
  ["ME", "Maine"],
  ["MD", "Maryland"],
  ["MA", "Massachusetts"],
  ["MI", "Michigan"],
  ["MN", "Minnesota"],
  ["MS", "Mississippi"],
  ["MO", "Missouri"],
  ["MT", "Montana"],
  ["NE", "Nebraska"],
  ["NV", "Nevada"],
  ["NH", "New Hampshire"],
  ["NJ", "New Jersey"],
  ["NM", "New Mexico"],
  ["NY", "New York"],
  ["NC", "North Carolina"],
  ["ND", "North Dakota"],
  ["OH", "Ohio"],
  ["OK", "Oklahoma"],
  ["OR", "Oregon"],
  ["PA", "Pennsylvania"],
  ["RI", "Rhode Island"],
  ["SC", "South Carolina"],
  ["SD", "South Dakota"],
  ["TN", "Tennessee"],
  ["TX", "Texas"],
  ["UT", "Utah"],
  ["VT", "Vermont"],
  ["VA", "Virginia"],
  ["WA", "Washington"],
  ["WV", "West Virginia"],
  ["WI", "Wisconsin"],
  ["WY", "Wyoming"],
  ["AS", "American Samoa"],
  ["GU", "Guam"],
  ["MP", "Northern Mariana Islands"],
  ["PR", "Puerto Rico"],
  ["VI", "US Virgin Islands"],
  ["AA", "Armed Forces Americas"],
  ["AE", "Armed Forces Europe"],
  ["AP", "Armed Forces Pacific"],
] as const;

// The choices on CMU's Foreign National Information form, worded exactly as the form words them so
// that the answers can be selected there.

/** Purposes of a visit, with the form's numeric codes. */
export const VISIT_PURPOSES = [
  "03 Teaching",
  "04 Lecturing",
  "05 Observing",
  "06 Consulting",
  "07 Conducting Research",
  "08 Training",
  "09 Demonstrating Special Skills",
  "16 Tourist Activities",
  "17 Business Activities",
  "20 Education/Procession Activities",
  "22 Unrelated Business Activities",
  "23 In Transit",
] as const;

export const IMMIGRATION_STATUSES = [
  "F-1 Student",
  "J-1",
  "B1/B2 Visitor",
  "Visa Waiver Tourist",
  "Visa Waiver Business",
  "WB1 Canadian Walkover for Business",
  "WB1 Canadian Walkover for Pleasure",
  "T/N Canadian or Mexican Professional",
  "US Immigrant/Permanent Resident",
  "Other",
] as const;
