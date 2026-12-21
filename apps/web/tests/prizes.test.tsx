import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { userSession } from "./fixtures.ts";
import { setPrizes, setSession } from "./msw/handlers.ts";
import { renderApp } from "./render.tsx";

const winner = { id: 1, prizeId: 1, name: null, lastEmailedAt: null, emailError: null };

describe("prizes", () => {
  it("opens on the prize view for an admin", async () => {
    setSession(userSession("admin"));
    setPrizes([
      {
        id: 1,
        name: "Oddly specific prize",
        amountCents: 46_029,
        winners: [{ ...winner, email: "bob@cmu.edu" }],
      },
    ]);
    await renderApp("/");

    expect(await screen.findByRole("heading", { name: "Prizes" })).toBeDefined();
    expect(screen.getByText("Test Event")).toBeDefined();
    expect(screen.getByText("Oddly specific prize")).toBeDefined();
    expect(screen.getByText("$460.29")).toBeDefined();
    expect(screen.getByRole("listitem").textContent).toBe("bob@cmu.edu");
  });

  it("says when there are no prizes", async () => {
    setSession(userSession("admin"));
    await renderApp("/prizes");

    expect(await screen.findByText(/No prizes yet/)).toBeDefined();
  });

  it("redirects guests home", async () => {
    await renderApp("/prizes");

    expect(await screen.findByText("Home")).toBeDefined();
  });

  it("blocks users who are not admins", async () => {
    setSession(userSession("user"));
    await renderApp("/prizes");

    expect(await screen.findByText("You do not have access to this page.")).toBeDefined();
  });

  it("adds a prize and shows it in the list", async () => {
    setSession(userSession("admin"));
    await renderApp("/prizes");

    await userEvent.type(await screen.findByLabelText("Prize name"), "Awesome prize");
    await userEvent.type(screen.getByLabelText("Amount (USD)"), "1000");
    await userEvent.click(screen.getByRole("button", { name: "Add prize" }));

    expect(await screen.findByRole("cell", { name: "Awesome prize" })).toBeDefined();
    expect(screen.getByLabelText<HTMLInputElement>("Prize name").value).toBe("");
  });

  it("keeps what was typed when the prize is rejected", async () => {
    setSession(userSession("admin"));
    setPrizes([{ id: 1, name: "Awesome prize", amountCents: 100_000, winners: [] }]);
    await renderApp("/prizes");

    await userEvent.type(await screen.findByLabelText("Prize name"), "Awesome prize");
    await userEvent.type(screen.getByLabelText("Amount (USD)"), "5");
    await userEvent.click(screen.getByRole("button", { name: "Add prize" }));

    expect((await screen.findByRole("alert")).textContent).toContain("already a prize");
    expect(screen.getByLabelText<HTMLInputElement>("Prize name").value).toBe("Awesome prize");
  });
});

describe("winner view", () => {
  it("deletes a prize only after its exact name is typed", async () => {
    setSession(userSession("admin"));
    setPrizes([
      {
        id: 1,
        name: "Awesome prize",
        amountCents: 100_000,
        winners: [{ ...winner, email: "bob@cmu.edu", name: "Bob" }],
      },
    ]);
    await renderApp("/prizes/1");

    await userEvent.click(await screen.findByRole("button", { name: "Delete prize" }));
    const dialog = within(await screen.findByRole("alertdialog"));
    const confirm = dialog.getByRole<HTMLButtonElement>("button", { name: "Delete this prize" });
    const input = dialog.getByRole("textbox");
    expect(dialog.getByText("bob@cmu.edu")).toBeDefined();
    expect(confirm.disabled).toBe(true);

    await userEvent.type(input, "awesome prize");
    expect(confirm.disabled).toBe(true);

    await userEvent.clear(input);
    await userEvent.type(input, "Awesome prize");
    expect(confirm.disabled).toBe(false);
  });

  it("explains when the prize does not exist", async () => {
    setSession(userSession("admin"));
    await renderApp("/prizes/99");

    expect(await screen.findByText(/Could not load this prize/)).toBeDefined();
    expect(screen.getByRole("link", { name: "Back to prizes" })).toBeDefined();
  });

  it("blocks users who are not admins", async () => {
    setSession(userSession("user"));
    await renderApp("/prizes/1");

    expect(await screen.findByText("You do not have access to this page.")).toBeDefined();
  });
});

describe("send all emails", () => {
  it("is unavailable until there are winners", async () => {
    setSession(userSession("admin"));
    setPrizes([{ id: 1, name: "Cup", amountCents: 100, winners: [] }]);
    await renderApp("/prizes");

    const button = await screen.findByRole<HTMLButtonElement>("button", {
      name: "Send all emails",
    });
    expect(button.disabled).toBe(true);
  });

  it("asks first, counting each person once", async () => {
    setSession(userSession("admin"));
    setPrizes([
      {
        id: 1,
        name: "Cup",
        amountCents: 100,
        winners: [
          { ...winner, email: "bob@cmu.edu" },
          { ...winner, id: 2, email: "carol@cmu.edu", lastEmailedAt: "2026-12-01T00:00:00Z" },
        ],
      },
      {
        id: 2,
        name: "Medal",
        amountCents: 100,
        winners: [{ ...winner, id: 3, email: "bob@cmu.edu" }],
      },
    ]);
    await renderApp("/prizes");

    await userEvent.click(await screen.findByRole("button", { name: "Send all emails" }));
    const dialog = within(await screen.findByRole("alertdialog"));
    expect(dialog.getByRole("heading", { name: "Email 2 winners?" })).toBeDefined();
    expect(dialog.getByText(/1 winner have been emailed before/)).toBeDefined();

    await userEvent.click(dialog.getByRole("button", { name: "Send 2 emails" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  });
});
