import { prize } from "@chihuahua/db/schema";
import request from "supertest";
import { describe, expect, it } from "vitest";

import { app } from "../src/app.ts";
import { adminAuth, aliceAuth, seedAdmin, seedAlice } from "./fixtures.ts";
import { testDb } from "./harness.ts";

describe("GET /admin/prizes", () => {
  it("returns 401 when unauthenticated", async () => {
    const res = await request(app).get("/admin/prizes");

    expect(res.status).toBe(401);
  });

  it("returns 403 for a non-admin user", async () => {
    await seedAlice();

    const res = await request(app).get("/admin/prizes").set(aliceAuth());

    expect(res.status).toBe(403);
  });

  it("returns the event name and its prizes for an admin", async () => {
    await seedAdmin();
    await testDb.insert(prize).values([
      { name: "Awesome prize", amountCents: 100_000 },
      { name: "Oddly specific prize", amountCents: 46_029 },
    ]);

    const res = await request(app).get("/admin/prizes").set(adminAuth());

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      eventName: "Test Event",
      prizes: [
        { id: expect.any(Number), name: "Awesome prize", amountCents: 100_000, winners: [] },
        { id: expect.any(Number), name: "Oddly specific prize", amountCents: 46_029, winners: [] },
      ],
    });
  });
});

const addPrize = (name: string, amount: string) =>
  request(app).post("/admin/prizes").set(adminAuth()).send({ name, amount });

describe("POST /admin/prizes", () => {
  it("returns 403 for a non-admin user", async () => {
    await seedAlice();

    const res = await request(app)
      .post("/admin/prizes")
      .set(aliceAuth())
      .send({ name: "Awesome prize", amount: "1000" });

    expect(res.status).toBe(403);
    expect(await testDb.select().from(prize)).toEqual([]);
  });

  it.each([
    ["1000.00", 100_000],
    ["5000", 500_000],
    ["460.29", 46_029],
    ["$1,234.5", 123_450],
  ])("reads %s as %i cents", async (amount, amountCents) => {
    const res = await addPrize(" Awesome prize ", amount);

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ name: "Awesome prize", amountCents });
  });

  it.each(["", "free", "-5", "1.234", "1,00", "99999999999"])(
    "rejects the amount %j",
    async (amount) => {
      const res = await addPrize("Awesome prize", amount);

      expect(res.status).toBe(422);
      expect(await testDb.select().from(prize)).toEqual([]);
    },
  );

  it("rejects a name that is already in use", async () => {
    await addPrize("Awesome prize", "1000");

    const res = await addPrize("Awesome prize", "5");

    expect(res.status).toBe(409);
    expect(await testDb.select().from(prize)).toMatchObject([{ amountCents: 100_000 }]);
  });
});

const importPrizes = (csv: string) =>
  request(app).post("/admin/prizes/import").set(adminAuth()).send({ csv });

describe("POST /admin/prizes/import", () => {
  it("returns 403 for a non-admin user", async () => {
    await seedAlice();

    const res = await request(app)
      .post("/admin/prizes/import")
      .set(aliceAuth())
      .send({ csv: "Prize name,Prize amount\nAwesome prize,1000" });

    expect(res.status).toBe(403);
  });

  it("adds valid rows, keeps existing prizes, and reports the rest", async () => {
    await addPrize("Awesome prize", "1000");

    const res = await importPrizes(
      [
        "\uFEFFPrize name,Prize amount",
        "Awesome prize,1",
        '"Cup, gold","5,000"',
        "",
        "Broken prize,lots",
        '"Cup, gold",7',
      ].join("\r\n"),
    );

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      added: 1,
      existing: ["Awesome prize"],
      errors: [{ row: 5 }, { row: 6 }],
    });
    const list = await request(app).get("/admin/prizes").set(adminAuth());
    expect(list.body.prizes).toMatchObject([
      { name: "Awesome prize", amountCents: 100_000 },
      { name: "Cup, gold", amountCents: 500_000 },
    ]);
  });

  it.each(["", "Name,Value\nAwesome prize,1000", 'Prize name,Prize amount\n"Awesome'])(
    "rejects the file %j",
    async (csv) => {
      expect((await importPrizes(csv)).status).toBe(422);
    },
  );
});
