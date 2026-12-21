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
    ]);
    expect(steps({ usCitizen: "no", employedByCmu: "yes" })).toEqual(["details", "signature"]);
    expect(steps({ usCitizen: "yes", employedByCmu: "no" })).toEqual(["details", "signature"]);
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
  });

  it("shows follow-up questions and hides the SSN by default", async () => {
    await renderApp("/form");
    const citizenship = within(await screen.findByRole("group", { name: "Are you a US citizen?" }));

    expect(screen.queryByLabelText("Social Security number")).toBeNull();
    await userEvent.click(citizenship.getByLabelText("Yes"));
    const ssn = screen.getByLabelText<HTMLInputElement>("Social Security number");
    expect(ssn.type).toBe("password");

    await userEvent.click(screen.getByRole("button", { name: "Show Social Security number" }));
    expect(ssn.type).toBe("text");
  });

  it("goes from the first page to the signature and finishes", async () => {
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
    const citizen = screen.getByRole("group", { name: "Are you a US citizen?" });
    await userEvent.click(within(citizen).getByLabelText("No"));
    await userEvent.click(screen.getByRole("button", { name: "Next" }));

    // Non-citizens who worked at CMU skip the tax page.
    expect(await screen.findByRole("heading", { name: "Signature", level: 2 })).toBeDefined();
    expect(screen.getByText("Step 2 of 2")).toBeDefined();

    await userEvent.click(screen.getByRole("button", { name: "Type your signature instead" }));
    await userEvent.type(screen.getByLabelText("Type your full name"), "Ada Lovelace");
    await userEvent.click(screen.getByRole("button", { name: "Finish" }));

    expect(await screen.findByRole("heading", { name: "All questions answered" })).toBeDefined();
    // Typing into every field takes a while.
  }, 30_000);
});
