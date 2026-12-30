import { describe, expect, it } from "vitest";

import { type Answers, emptyAnswers } from "@/components/winnerForm/answers";
import { BackupError, loadAnswers, saveAnswers } from "@/lib/answersBackup";

// The fewest rounds a file may use, to keep the tests quick.
const ROUNDS = 100_000;

const answers: Answers = {
  ...emptyAnswers(),
  firstName: "Ada",
  lastName: "Lovelace",
  ssn: "123-45-6789",
  usCitizen: "yes",
  hasMailingAddress: true,
  signature: { kind: "typed", text: "Ada Lovelace" },
};

const save = (password = "correct horse") => saveAnswers(answers, password, ROUNDS);

describe("saved answers", () => {
  it("load back exactly as they were saved", async () => {
    expect(await loadAnswers(await save(), "correct horse")).toEqual(answers);
  });

  it("turn N/A tax numbers from older files into checkboxes", async () => {
    const {
      hasSsn: _,
      hasItin: __,
      hasFtin: ___,
      ...old
    } = {
      ...emptyAnswers(),
      usCitizen: "no" as const,
      employedByCmu: "no" as const,
      ssn: "N/A",
      itin: "912-34-5678",
      ftin: "n/a",
    };
    const file = await saveAnswers(old as unknown as Answers, "correct horse", ROUNDS);
    const loaded = await loadAnswers(file, "correct horse");
    expect(loaded).toMatchObject({
      hasSsn: false,
      hasItin: true,
      hasFtin: false,
      ssn: "",
      ftin: "",
    });
  });

  it("do not contain the answers in readable form", async () => {
    const file = await save();
    expect(file).not.toContain("123-45-6789");
    expect(file).not.toContain("Lovelace");
  });

  it("need the right password", async () => {
    await expect(loadAnswers(await save(), "wrong password")).rejects.toThrow(
      "The password is wrong, or the file has been changed.",
    );
  });

  it("notice when the file has been changed", async () => {
    const file = JSON.parse(await save()) as { data: string };
    const first = file.data[0] === "A" ? "B" : "A";
    const changed = JSON.stringify({ ...file, data: first + file.data.slice(1) });
    await expect(loadAnswers(changed, "correct horse")).rejects.toThrow(BackupError);
  });

  it("refuse files that are not saved answers", async () => {
    for (const text of ["", "hello", "{}", JSON.stringify({ format: "other" })]) {
      await expect(loadAnswers(text, "x")).rejects.toThrow("This is not a saved answers file.");
    }
  });

  it("refuse files that ask for too few or too many rounds", async () => {
    const file = JSON.parse(await save()) as { kdf: Record<string, unknown> };
    for (const iterations of [1, 1e9]) {
      const text = JSON.stringify({ ...file, kdf: { ...file.kdf, iterations } });
      await expect(loadAnswers(text, "correct horse")).rejects.toThrow(
        "This answers file is damaged.",
      );
    }
  });

  it("ignore unknown or wrongly typed answers", async () => {
    const odd = {
      ...answers,
      usCitizen: "maybe",
      firstName: 42,
      extra: "not a question",
      signature: { kind: "drawn", image: "javascript:alert(1)" },
    } as unknown as Answers;
    const loaded = await loadAnswers(await saveAnswers(odd, "pw123456", ROUNDS), "pw123456");

    expect(loaded.usCitizen).toBe("");
    expect(loaded.firstName).toBe("");
    expect(loaded.signature).toBeNull();
    expect(loaded.lastName).toBe("Lovelace");
    expect("extra" in loaded).toBe(false);
  });
});
