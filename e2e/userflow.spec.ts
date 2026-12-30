import { readFile } from "node:fs/promises";

import { expect, test } from "@playwright/test";
import { unzipSync } from "fflate";
import { PDFDocument } from "pdf-lib";

import { signIn } from "./auth.ts";
import { adminUser, resetDb, seedAdmin, seedAlice, seedPrizes } from "./db.ts";

test.beforeEach(async () => {
  await resetDb();
});

test("a guest can see the app shell", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("button", { name: "Sign In" })).toBeVisible();
  await expect(page.getByText("Chihuahua")).toBeVisible();
  await expect(page.getByText("Home")).toBeVisible();
});

test("an admin can open the dashboard and see users", async ({ page, context }) => {
  await seedAlice();
  await seedAdmin();
  await signIn(context, adminUser.sessionToken);
  await page.goto("/dashboard");

  await expect(page.getByRole("heading", { name: "Admin Dashboard" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Alice", exact: true })).toBeVisible();
  await expect(page.getByRole("cell", { name: "alice", exact: true })).toBeVisible();
});

test("an admin opens the app on the event's prizes", async ({ page, context }) => {
  await seedAdmin();
  await seedPrizes();
  await signIn(context, adminUser.sessionToken);
  await page.goto("/");

  await expect(page).toHaveURL("/prizes");
  await expect(page.getByText("E2E Event")).toBeVisible();
  await expect(page.getByRole("row", { name: /Awesomer prize \$5,000\.00/ })).toBeVisible();
});

test("an admin can add prizes by hand and by spreadsheet", async ({ page, context }) => {
  await seedAdmin();
  await signIn(context, adminUser.sessionToken);
  await page.goto("/prizes");

  await page.getByLabel("Prize name").fill("Awesome prize");
  await page.getByLabel("Amount (USD)").fill("1000");
  await page.getByRole("button", { name: "Add prize" }).click();
  await expect(page.getByRole("row", { name: /Awesome prize \$1,000\.00/ })).toBeVisible();

  await page.getByLabel("Prize spreadsheet").setInputFiles({
    name: "prizes.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      "Prize name,Prize amount\nAwesome prize,1\nOddly specific prize,460.29\nBroken prize,lots\n",
    ),
  });
  await expect(page.getByText("Added 1 prize.")).toBeVisible();
  await expect(page.getByText("Already existed, not changed: Awesome prize")).toBeVisible();
  await expect(page.getByText(/^Row 4:/)).toBeVisible();
  await expect(page.getByRole("row", { name: /Awesome prize \$1,000\.00/ })).toBeVisible();
  await expect(page.getByRole("row", { name: /Oddly specific prize \$460\.29/ })).toBeVisible();
});

test("an admin can manage a prize and its winners", async ({ page, context }) => {
  await seedAdmin();
  await seedPrizes();
  await signIn(context, adminUser.sessionToken);
  await page.goto("/prizes");

  // Clicking anywhere on the row opens the prize.
  await page.getByRole("row", { name: /Awesomer prize/ }).click();
  await expect(page.getByRole("heading", { name: "Awesomer prize" })).toBeVisible();

  await page.getByLabel("Winner email").fill("bob@cmu.edu");
  await page.getByLabel("Winner name (optional)").fill("Bob");
  await page.getByRole("button", { name: "Add winner" }).click();
  await expect(page.getByRole("row", { name: /bob@cmu\.edu Bob/ })).toBeVisible();
  await page.getByLabel("Winner email").fill("carol@cmu.edu");
  await page.getByRole("button", { name: "Add winner" }).click();
  await expect(page.getByRole("row", { name: /carol@cmu\.edu/ })).toBeVisible();

  // Leaving straight after typing an amount still saves it.
  await page.getByLabel("Prize value (USD)").fill("750.50");
  await page.getByRole("link", { name: "Back to prizes" }).click();
  const row = page.getByRole("row", { name: /Awesomer prize/ });
  await expect(row).toContainText("$750.50");
  await expect(row.getByRole("listitem")).toHaveText(["bob@cmu.edu", "carol@cmu.edu"]);

  // An invalid amount is explained and does not replace the saved one.
  await page.getByRole("link", { name: "Awesomer prize" }).click();
  await page.getByLabel("Prize value (USD)").fill("lots");
  await page.getByLabel("Prize value (USD)").press("Enter");
  await expect(page.getByRole("alert")).toContainText("Not saved.");
  await page.reload();
  await expect(page.getByLabel("Prize value (USD)")).toHaveValue("750.50");

  const removeBob = page.getByRole("button", { name: "Remove bob@cmu.edu" });
  await removeBob.click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("cell", { name: "bob@cmu.edu", exact: true })).toBeVisible();
  await removeBob.click();
  await page.getByRole("button", { name: "Remove winner" }).click();
  await expect(page.getByRole("cell", { name: "bob@cmu.edu", exact: true })).toBeHidden();

  await page.getByRole("button", { name: "Delete prize" }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText("carol@cmu.edu");
  await expect(dialog.getByRole("button", { name: "Delete this prize" })).toBeDisabled();
  await dialog.getByRole("textbox").fill("Awesomer prize");
  await dialog.getByRole("button", { name: "Delete this prize" }).click();
  await expect(page).toHaveURL("/prizes");
  await expect(page.getByRole("row", { name: /Awesome prize/ })).toBeVisible();
  await expect(page.getByRole("row", { name: /Awesomer prize/ })).toBeHidden();
});

test("an admin can email winners one at a time or all at once", async ({ page, context }) => {
  await seedAdmin();
  await seedPrizes();
  await signIn(context, adminUser.sessionToken);
  await page.goto("/prizes");
  await expect(page.getByRole("button", { name: "Send all emails" })).toBeDisabled();

  await page.getByRole("row", { name: /Awesome prize/ }).click();
  await page.getByLabel("Winner email").fill("bob@cmu.edu");
  await page.getByRole("button", { name: "Add winner" }).click();
  const bob = page.getByRole("row", { name: /bob@cmu\.edu/ });
  await expect(bob).toContainText("Not emailed yet");

  await bob.getByRole("button", { name: "Send email to bob@cmu.edu" }).click();
  await expect(page.getByText("Email sent to bob@cmu.edu.")).toBeVisible();
  await expect(bob).not.toContainText("Not emailed yet");

  await page.getByRole("link", { name: "Back to prizes" }).click();
  await page.getByRole("button", { name: "Send all emails" }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText("Everyone has been emailed before");
  await dialog.getByRole("button", { name: "Send 1 email" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Sent 1 email.")).toBeVisible();
});

test("an admin can download a winner's payment form", async ({ page, context }) => {
  await seedAdmin();
  await signIn(context, adminUser.sessionToken);
  await page.goto("/prizes");
  await page.getByLabel("Prize name").fill("Best Design");
  await page.getByLabel("Amount (USD)").fill("1500");
  await page.getByRole("button", { name: "Add prize" }).click();
  await page.getByRole("row", { name: /Best Design/ }).click();
  for (const email of ["ada@cmu.edu", "bob@cmu.edu", "cy@cmu.edu"]) {
    await page.getByLabel("Winner email").fill(email);
    await page.getByRole("button", { name: "Add winner" }).click();
    await expect(page.getByRole("cell", { name: email, exact: true })).toBeVisible();
  }

  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download payment form for ada@cmu.edu" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe("payment-request-ada.pdf");

  const pdf = await PDFDocument.load(await readFile(await download.path()));
  const firstLine = pdf
    .getForm()
    .getTextField(
      "Detailed description of purchase please provide who what when where  business purpose 1",
    );
  expect(firstLine.getText()).toBe("Winner of Best Design (1/3) - $500");
});

test("a winner can download their filled documents at the end of the form", async ({ page }) => {
  await page.goto("/form");
  for (const [label, value] of [
    ["First name", "Ada"],
    ["Last name", "Lovelace"],
    ["Initials", "AL"],
    ["Date of birth", "2000-01-31"],
    ["Email", "ada@cmu.edu"],
    ["Phone number", "412-268-2000"],
    ["Address line 1", "5000 Forbes Ave"],
    ["City", "Pittsburgh"],
    ["ZIP code", "15213"],
  ] as const) {
    await page.getByLabel(label, { exact: true }).fill(value);
  }
  await page.getByLabel("State", { exact: true }).selectOption("PA");
  await page
    .getByRole("group", { name: /employed by CMU/ })
    .getByLabel("No")
    .check();
  await page.getByRole("group", { name: "Are you currently employed?" }).getByLabel("No").check();
  await page
    .getByRole("group", { name: "Are you a US citizen or permanent resident?" })
    .getByLabel("Yes")
    .check();
  await page.getByLabel("Social Security number", { exact: true }).fill("123-45-6789");
  await page.getByRole("button", { name: "Next" }).click();

  await page.getByRole("button", { name: "Type your signature instead" }).click();
  await page.getByLabel("Type your full name").fill("Ada Lovelace");
  await page.getByRole("button", { name: "Next" }).click();

  await expect(page.getByRole("heading", { name: "Review", level: 2 })).toBeVisible();
  // Tax numbers stay hidden until the winner asks to see them.
  await expect(page.getByText("•••-••-6789")).toBeVisible();
  await page.getByRole("button", { name: "Show tax numbers" }).click();
  await expect(page.getByText("123-45-6789")).toBeVisible();
  await page.getByRole("button", { name: "Finish" }).click();

  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download documents" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe("prize-documents-ada-lovelace.zip");

  const files = unzipSync(await readFile(await download.path()));
  expect(Object.keys(files).sort()).toEqual([
    "Payment Request.pdf",
    "Prize or Award Payment Form.pdf",
    "W-9.pdf",
  ]);
  const paymentRequest = await PDFDocument.load(files["Payment Request.pdf"]!);
  expect(paymentRequest.getForm().getTextField("Payee name").getText()).toBe("Ada Lovelace");
});

test("a winner can save their answers and load them again later", async ({ page }) => {
  await page.goto("/form");
  await page.getByLabel("First name").fill("Ada");
  await page.getByLabel("Last name").fill("Lovelace");

  await page.getByRole("button", { name: "Save answers" }).click();
  const dialog = page.getByRole("alertdialog", { name: "Save your answers" });
  await dialog.getByLabel("Password", { exact: true }).fill("correct horse");
  await dialog.getByLabel("Confirm password").fill("correct horse");
  const downloading = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "Save file" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe("prize-answers-ada-lovelace.json");
  const saved = await download.path();
  await expect(dialog).toBeHidden();

  // Start over, as on another day or device.
  page.on("dialog", (leaving) => void leaving.accept());
  await page.reload();
  await expect(page.getByLabel("First name")).toHaveValue("");

  await page.getByRole("button", { name: "Load answers" }).click();
  const loading = page.getByRole("alertdialog", { name: "Load saved answers" });
  await loading.getByLabel("Saved answers file").setInputFiles(saved);
  await loading.getByLabel("Password").fill("wrong password");
  await loading.getByRole("button", { name: "Load answers" }).click();
  await expect(loading.getByRole("alert")).toHaveText(
    "The password is wrong, or the file has been changed.",
  );

  await loading.getByLabel("Password").fill("correct horse");
  await loading.getByRole("button", { name: "Load answers" }).click();
  await expect(loading).toBeHidden();
  await expect(page.getByLabel("First name")).toHaveValue("Ada");
  await expect(page.getByLabel("Last name")).toHaveValue("Lovelace");
});
