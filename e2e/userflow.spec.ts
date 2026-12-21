import { expect, test } from "@playwright/test";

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
