import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import {
  type Answers,
  emptyAnswers,
  validateStep,
  visibleSteps,
} from "@/components/winnerForm/answers";

import { userSession } from "./fixtures.ts";
import { setSession } from "./msw/handlers.ts";
import { renderApp } from "./render.tsx";

const details: Partial<Answers> = {
  firstName: "Ada",
  lastName: "Lovelace",
  initials: "AL",
  dateOfBirth: "2000-01-01",
  email: "ada@cmu.edu",
  addressLine1: "5000 Forbes Ave",
  city: "Pittsburgh",
  state: "PA",
  zip: "15213",
  phone: "412-268-2000",
  employedByCmu: "yes",
  usCitizen: "yes",
  ssn: "123-45-6789",
};

describe("winner form rules", () => {
  it("asks tax questions only of non-citizens who have not worked at CMU", () => {
    const steps = (answers: Partial<Answers>) => visibleSteps({ ...emptyAnswers(), ...answers });

    expect(steps({ usCitizen: "no", employedByCmu: "no" })).toEqual([
      "details",
      "tax",
      "signature",
      "review",
    ]);
    expect(steps({ usCitizen: "no", employedByCmu: "yes" })).toEqual([
      "details",
      "signature",
      "review",
    ]);
    expect(steps({ usCitizen: "yes", employedByCmu: "no" })).toEqual([
      "details",
      "signature",
      "review",
    ]);
  });

  it("accepts a complete first page", () => {
    expect(validateStep("details", { ...emptyAnswers(), ...details })).toEqual({});
  });

  it("requires follow-up questions only when they are shown", () => {
    const answers = { ...emptyAnswers(), ...details, usCitizen: "no" as const, ssn: "" };
    expect(validateStep("details", answers)).toEqual({});

    const employed = {
      ...answers,
      employedByCmu: "no" as const,
      currentlyEmployed: "yes" as const,
    };
    expect(validateStep("details", employed)).toEqual({ employer: "Enter your employer." });
  });

  it("checks the format of numbers and dates", () => {
    const errors = validateStep("details", {
      ...emptyAnswers(),
      ...details,
      zip: "152",
      ssn: "12345",
      phone: "555-1234",
      dateOfBirth: "2999-01-01",
    });

    expect(Object.keys(errors).sort()).toEqual(["dateOfBirth", "phone", "ssn", "zip"]);
  });

  it("needs at least one tax number, and each number the winner says they have", () => {
    const none = validateStep("tax", emptyAnswers());
    expect(none.hasSsn).toBe("Check at least one tax number that you have.");
    expect(none.ssn).toBeUndefined();
    expect(none.itin).toBeUndefined();
    expect(none.ftin).toBeUndefined();

    const checked = validateStep("tax", {
      ...emptyAnswers(),
      hasItin: true,
      hasFtin: true,
      itin: "12345",
    });
    expect(checked.hasSsn).toBeUndefined();
    expect(checked.ssn).toBeUndefined();
    expect(checked.itin).toBe("Enter 9 digits, such as 912-34-5678.");
    expect(checked.ftin).toBe("Enter your foreign tax identification number.");
  });

  it("asks about foreign government ties, and for details after a yes", () => {
    const missing = validateStep("tax", emptyAnswers());
    expect(missing.employerForeignGovernment).toBe("Choose yes or no.");
    expect(missing.familyForeignOfficial).toBe("Choose yes or no.");
    expect(missing.foreignGovernmentDescription).toBeUndefined();

    const yes = validateStep("tax", { ...emptyAnswers(), employerForeignGovernment: "yes" });
    expect(yes.foreignGovernmentDescription).toBe(
      "Describe the connection to a foreign government.",
    );
  });

  it("asks for the immigration status when it is not listed", () => {
    const errors = validateStep("tax", { ...emptyAnswers(), immigrationStatus: "Other" });
    expect(errors.immigrationStatusOther).toBe("Enter your immigration status.");
    expect(errors.visitPurpose).toBe("Choose the purpose of your visit.");
  });
});

describe("winner form page", () => {
  it("is open to winners and organizers without redirecting", async () => {
    setSession(userSession("admin"));
    await renderApp("/form#invite=abc123");

    expect(await screen.findByRole("heading", { name: "Claim your prize" })).toBeDefined();
    expect(screen.getByRole("heading", { name: "Your details" })).toBeDefined();
    expect(screen.queryByText(/Use the link in your prize email/)).toBeNull();
  });

  it("stops at the first page until required answers are given", async () => {
    await renderApp("/form");

    await userEvent.click(await screen.findByRole("button", { name: "Next" }));

    expect(screen.getByRole("alert").textContent).toContain("need attention");
    expect(screen.getByText("Enter your first name.")).toBeDefined();
    expect(document.activeElement).toBe(screen.getByLabelText("First name"));
    expect(screen.getByRole("heading", { name: "Your details" })).toBeDefined();

    // Missing answers are highlighted in red; answered and optional ones are not.
    const firstName = screen.getByLabelText("First name");
    expect(firstName.getAttribute("aria-invalid")).toBe("true");
    expect(firstName.closest("div")?.querySelector("label")?.parentElement?.className).toContain(
      "text-destructive",
    );
    expect(screen.getByLabelText(/Middle name/).getAttribute("aria-invalid")).toBeNull();
  });

  it("marks required questions with a red asterisk and optional ones without", async () => {
    await renderApp("/form");
    await screen.findByLabelText("First name");
    const markOf = (label: string) =>
      screen.getByText(label, { selector: "label" }).parentElement?.querySelector("[aria-hidden]")
        ?.textContent;

    expect(markOf("First name")).toBe(" *");
    expect(markOf("Initials")).toBe(" *");
    expect(screen.getByLabelText("First name").getAttribute("aria-required")).toBe("true");
    expect(screen.getByLabelText(/Middle name/).getAttribute("aria-required")).toBeNull();
    expect(
      screen
        .getByText("Middle name", { selector: "label", exact: false })
        .parentElement?.querySelector("[aria-hidden]"),
    ).toBeNull();
    expect(screen.queryByText(/Answer every question/)).toBeNull();
  });

  it("shows follow-up questions and hides the SSN by default", async () => {
    await renderApp("/form");
    const citizenship = within(
      await screen.findByRole("group", { name: "Are you a US citizen or permanent resident?" }),
    );

    expect(screen.queryByLabelText("Social Security number")).toBeNull();
    await userEvent.click(citizenship.getByLabelText("Yes"));
    const ssn = screen.getByLabelText<HTMLInputElement>("Social Security number");
    expect(ssn.type).toBe("password");

    await userEvent.click(screen.getByRole("button", { name: "Show Social Security number" }));
    expect(ssn.type).toBe("text");
  });

  it("goes from the first page to the signature, reviews the answers and finishes", async () => {
    await renderApp("/form");
    await screen.findByLabelText("First name");

    for (const [label, value] of [
      ["First name", "Ada"],
      ["Last name", "Lovelace"],
      ["Initials", "AL"],
      ["Date of birth", "2000-01-01"],
      ["Email", "ada@cmu.edu"],
      ["Phone number", "412-268-2000"],
      ["Address line 1", "5000 Forbes Ave"],
      ["City", "Pittsburgh"],
      ["ZIP code", "15213"],
    ] as const) {
      await userEvent.type(screen.getByLabelText(label), value);
    }
    await userEvent.selectOptions(screen.getByLabelText("State"), "PA");
    const cmu = screen.getByRole("group", { name: /employed by CMU/ });
    await userEvent.click(within(cmu).getByLabelText("Yes"));
    const citizen = screen.getByRole("group", {
      name: "Are you a US citizen or permanent resident?",
    });
    await userEvent.click(within(citizen).getByLabelText("No"));
    await userEvent.click(screen.getByRole("button", { name: "Next" }));

    // Non-citizens who worked at CMU skip the tax page.
    expect(await screen.findByRole("heading", { name: "Signature", level: 2 })).toBeDefined();
    expect(screen.getByText("Step 2 of 3")).toBeDefined();

    await userEvent.click(screen.getByRole("button", { name: "Type your signature instead" }));
    await userEvent.type(screen.getByLabelText("Type your full name"), "Ada Lovelace");
    await userEvent.click(screen.getByRole("button", { name: "Next" }));

    expect(await screen.findByRole("heading", { name: "Review", level: 2 })).toBeDefined();
    const yourDetails = within(screen.getByRole("region", { name: "Your details" }));
    expect(yourDetails.getByText("Ada")).toBeDefined();
    expect(yourDetails.getByText("January 1, 2000")).toBeDefined();
    expect(yourDetails.getByText("Pennsylvania")).toBeDefined();
    // The optional middle name was left blank.
    expect(yourDetails.getAllByText("Not answered").length).toBeGreaterThan(0);
    // Only pages the winner saw are listed.
    expect(screen.queryByRole("region", { name: "Tax residency" })).toBeNull();
    const signature = within(screen.getByRole("region", { name: "Signature" }));
    expect(signature.getByText("Ada Lovelace")).toBeDefined();

    // Change an answer, then go straight back to the review.
    await userEvent.click(screen.getByRole("button", { name: "Edit Your details" }));
    expect(await screen.findByRole("heading", { name: "Your details", level: 2 })).toBeDefined();
    await userEvent.clear(screen.getByLabelText("First name"));
    await userEvent.type(screen.getByLabelText("First name"), "Augusta");
    await userEvent.click(screen.getByRole("button", { name: "Back to review" }));
    expect(await screen.findByRole("heading", { name: "Review", level: 2 })).toBeDefined();
    expect(screen.getByText("Augusta")).toBeDefined();

    await userEvent.click(screen.getByRole("button", { name: "Finish" }));

    expect(await screen.findByRole("heading", { name: "All questions answered" })).toBeDefined();
    // CMU employees are paid through payroll, so only the payment request applies.
    expect(screen.getByRole("listitem").textContent).toBe("Payment request");
    expect(screen.getByRole("button", { name: "Download documents" })).toBeDefined();
    // Typing into every field takes a while.
  }, 30_000);

  it("sends the winner through a page that an edit adds before going back to the review", async () => {
    await renderApp("/form");
    await screen.findByLabelText("First name");
    for (const [label, value] of [
      ["First name", "Ada"],
      ["Last name", "Lovelace"],
      ["Initials", "AL"],
      ["Date of birth", "2000-01-01"],
      ["Email", "ada@cmu.edu"],
      ["Phone number", "412-268-2000"],
      ["Address line 1", "5000 Forbes Ave"],
      ["City", "Pittsburgh"],
      ["ZIP code", "15213"],
    ] as const) {
      await userEvent.type(screen.getByLabelText(label), value);
    }
    await userEvent.selectOptions(screen.getByLabelText("State"), "PA");
    await userEvent.click(
      within(screen.getByRole("group", { name: /employed by CMU/ })).getByLabelText("Yes"),
    );
    const citizen = () =>
      within(screen.getByRole("group", { name: "Are you a US citizen or permanent resident?" }));
    await userEvent.click(citizen().getByLabelText("No"));
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    await userEvent.click(
      await screen.findByRole("button", { name: "Type your signature instead" }),
    );
    await userEvent.type(screen.getByLabelText("Type your full name"), "Ada Lovelace");
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByRole("heading", { name: "Review", level: 2 });

    // Saying they have not worked at CMU adds the tax page.
    await userEvent.click(screen.getByRole("button", { name: "Edit Your details" }));
    await userEvent.click(
      within(await screen.findByRole("group", { name: /employed by CMU/ })).getByLabelText("No"),
    );
    await userEvent.click(
      within(screen.getByRole("group", { name: "Are you currently employed?" })).getByLabelText(
        "No",
      ),
    );
    await userEvent.click(screen.getByRole("button", { name: "Back to review" }));

    expect(await screen.findByRole("heading", { name: "Tax residency", level: 2 })).toBeDefined();

    // No tax number is checked, so the winner cannot go on.
    expect(screen.queryByLabelText("Social Security number (SSN)")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Back to review" }));
    expect(screen.getByText("Check at least one tax number that you have.")).toBeDefined();
    const ssnBox = screen.getByLabelText("Do you have a Social Security number (SSN)?");
    expect(ssnBox.getAttribute("aria-invalid")).toBe("true");
    // One asterisk covers all the tax numbers.
    const taxNumbers = screen.getByRole("group", { name: "Which tax numbers do you have?" });
    expect(within(taxNumbers).getAllByText("*", { exact: false, ignore: false }).length).toBe(1);

    // Checking a box asks for that number.
    await userEvent.click(ssnBox);
    expect(screen.queryByText("Check at least one tax number that you have.")).toBeNull();
    const ssnLabel = screen.getByText("Social Security number (SSN)", { selector: "label" });
    expect(ssnLabel.parentElement?.querySelector("[aria-hidden]")).toBeNull();
    expect(screen.queryByLabelText("Foreign tax identification number (FTIN)")).toBeNull();
  }, 30_000);
});
