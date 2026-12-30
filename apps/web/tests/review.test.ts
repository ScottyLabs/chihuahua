import { describe, expect, it } from "vitest";

import { type Answers, emptyAnswers, visibleSteps } from "@/components/winnerForm/answers";
import {
  maskTaxNumber,
  NOT_ANSWERED,
  readableDate,
  reviewSections,
} from "@/components/winnerForm/review";

function labels(answers: Partial<Answers>) {
  const full = { ...emptyAnswers(), ...answers };
  return reviewSections(full, visibleSteps(full)).flatMap((section) =>
    section.groups.flatMap((group) => group.rows.map((row) => row.label)),
  );
}

function valueOf(answers: Partial<Answers>, label: string) {
  const full = { ...emptyAnswers(), ...answers };
  return reviewSections(full, visibleSteps(full))
    .flatMap((section) => section.groups.flatMap((group) => group.rows))
    .find((row) => row.label === label)?.value;
}

describe("review page", () => {
  it("writes dates out in words", () => {
    expect(readableDate("2000-01-31")).toBe("January 31, 2000");
    expect(readableDate("")).toBe("");
  });

  it("hides all but the last four digits of tax numbers", () => {
    expect(maskTaxNumber("123-45-6789")).toBe("•••-••-6789");
    expect(maskTaxNumber("123456789")).toBe("•••••6789");
    expect(maskTaxNumber("AB123456C")).toBe("•••••456C");
  });

  it("lists only the questions the winner was shown", () => {
    expect(labels({ usCitizen: "no", employedByCmu: "yes" })).not.toContain(
      "Social Security number",
    );
    expect(labels({ usCitizen: "yes" })).toContain("Social Security number");
    expect(labels({ employedByCmu: "yes" })).not.toContain("Are you currently employed?");
    expect(labels({ hasMailingAddress: false })).not.toContain("Country");
    expect(labels({ usCitizen: "no", employedByCmu: "no" })).toContain("Passport number");
    expect(labels({ usCitizen: "no", employedByCmu: "no" })).not.toContain("Description");
    expect(
      labels({ usCitizen: "no", employedByCmu: "no", familyForeignOfficial: "yes" }),
    ).toContain("Description");
  });

  it("shows only the tax numbers the winner has", () => {
    const tax = {
      usCitizen: "no",
      employedByCmu: "no",
      hasItin: true,
      itin: "912-34-5678",
    } as const;
    expect(valueOf({ ...tax, ssn: "123-45-6789" }, "Social Security number (SSN)")).toBe(
      "Don't have one",
    );
    expect(valueOf(tax, "Individual taxpayer identification number (ITIN)")).toBe("912-34-5678");
  });

  it("shows readable answers", () => {
    expect(valueOf({ state: "PA" }, "State")).toBe("Pennsylvania");
    expect(
      valueOf(
        { employedByCmu: "yes" },
        /* label */ "Have you been employed by CMU within the last six months?",
      ),
    ).toBe("Yes");
    expect(valueOf({}, "Middle name")).toBe(NOT_ANSWERED);
    const tax = { usCitizen: "no", employedByCmu: "no" } as const;
    expect(valueOf({ ...tax, visitPurpose: "07 Conducting Research" }, "Purpose of visit")).toBe(
      "Conducting Research",
    );
    expect(
      valueOf(
        { ...tax, immigrationStatus: "Other", immigrationStatusOther: "H-1B" },
        "Immigration status",
      ),
    ).toBe("H-1B");
  });
});
