import { prize } from "@chihuahua/db/schema";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { app } from "../src/app.ts";
import { type Email, mailer } from "../src/lib/mailer.ts";
import { adminAuth, aliceAuth, seedAlice } from "./fixtures.ts";
import { testDb } from "./harness.ts";

let sent: Email[];

beforeEach(async () => {
  sent = [];
  vi.spyOn(mailer, "send").mockImplementation(async (email) => {
    sent.push(email);
  });

  const [cup, medal] = await testDb
    .insert(prize)
    .values([
      { name: "Cup", amountCents: 100_000 },
      { name: "Medal", amountCents: 46_029 },
    ])
    .returning({ id: prize.id });
  const addWinner = (id: number | undefined, email: string, name?: string) =>
    request(app).post(`/admin/prizes/${id}/winners`).set(adminAuth()).send({ email, name });
  await addWinner(cup?.id, "bob@cmu.edu", "Bob");
  await addWinner(medal?.id, "bob@cmu.edu");
  await addWinner(medal?.id, "carol@cmu.edu");
});

afterEach(() => {
  vi.restoreAllMocks();
});

const sendOne = (email: string) =>
  request(app).post("/admin/emails/send").set(adminAuth()).send({ email });
const sendAll = () => request(app).post("/admin/emails/send-all").set(adminAuth());
const listWinners = async () => {
  const res = await request(app).get("/admin/prizes").set(adminAuth());
  return res.body.prizes.flatMap((row: { winners: unknown[] }) => row.winners);
};

describe("sending prize emails", () => {
  it("blocks users who are not admins", async () => {
    await seedAlice();

    const one = await request(app)
      .post("/admin/emails/send")
      .set(aliceAuth())
      .send({ email: "bob@cmu.edu" });
    const all = await request(app).post("/admin/emails/send-all").set(aliceAuth());

    expect([one.status, all.status]).toEqual([403, 403]);
    expect(sent).toEqual([]);
  });

  it("emails one recipient about every prize they won", async () => {
    const res = await sendOne("Bob@CMU.edu");

    expect(res.body).toEqual({ email: "bob@cmu.edu", sent: true });
    expect(sent).toHaveLength(1);
    expect(sent[0]?.to).toBe("bob@cmu.edu");
    expect(sent[0]?.text).toContain("Hi Bob,");
    expect(sent[0]?.text).toContain("- Cup: $1,000.00\n- Medal: $460.29");
    expect(sent[0]?.text).toContain("https://auth.example.com/form");
    expect(await listWinners()).toMatchObject([
      { email: "bob@cmu.edu", lastEmailedAt: expect.any(String), emailError: null },
      { email: "bob@cmu.edu", lastEmailedAt: expect.any(String), emailError: null },
      { email: "carol@cmu.edu", lastEmailedAt: null },
    ]);
  });

  it("refuses an address that has not won anything", async () => {
    expect((await sendOne("dave@cmu.edu")).status).toBe(404);
    expect(sent).toEqual([]);
  });

  it("sends one email to each recipient", async () => {
    const res = await sendAll();

    expect(res.body).toEqual({ sent: 2, failed: [] });
    expect(sent.map(({ to }) => to).sort()).toEqual(["bob@cmu.edu", "carol@cmu.edu"]);
  });

  it("records failures without stopping the other emails", async () => {
    vi.mocked(mailer.send).mockImplementation(async (email) => {
      if (email.to === "bob@cmu.edu") throw new Error("Mailbox full");
      sent.push(email);
    });

    const res = await sendAll();

    expect(res.body).toEqual({
      sent: 1,
      failed: [{ email: "bob@cmu.edu", sent: false, error: "Mailbox full" }],
    });
    expect(await listWinners()).toMatchObject([
      { email: "bob@cmu.edu", lastEmailedAt: null, emailError: "Mailbox full" },
      { email: "bob@cmu.edu", emailError: "Mailbox full" },
      { email: "carol@cmu.edu", lastEmailedAt: expect.any(String), emailError: null },
    ]);
  });
});
