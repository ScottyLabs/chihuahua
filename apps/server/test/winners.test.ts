import { prize, winner } from "@chihuahua/db/schema";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";

import { app } from "../src/app.ts";
import { adminAuth, aliceAuth, seedAlice } from "./fixtures.ts";
import { testDb } from "./harness.ts";

const notEmailed = { prizeId: expect.any(Number), lastEmailedAt: null, emailError: null };

let prizeId: number;
let otherPrizeId: number;

beforeEach(async () => {
  const added = await testDb
    .insert(prize)
    .values([
      { name: "Awesome prize", amountCents: 100_000 },
      { name: "Other prize", amountCents: 500 },
    ])
    .returning({ id: prize.id });
  prizeId = added[0]?.id ?? 0;
  otherPrizeId = added[1]?.id ?? 0;
});

const addWinner = (id: number, body: object) =>
  request(app).post(`/admin/prizes/${id}/winners`).set(adminAuth()).send(body);
const getPrize = (id: number) => request(app).get(`/admin/prizes/${id}`).set(adminAuth());

describe("access", () => {
  it("blocks users who are not admins from every prize and winner change", async () => {
    await seedAlice();
    const { body: added } = await addWinner(prizeId, { email: "bob@cmu.edu" });
    const path = `/admin/prizes/${prizeId}`;

    const responses = [
      await request(app).get(path).set(aliceAuth()),
      await request(app).patch(path).set(aliceAuth()).send({ amount: "1" }),
      await request(app).delete(path).set(aliceAuth()),
      await request(app).post(`${path}/winners`).set(aliceAuth()).send({ email: "a@cmu.edu" }),
      await request(app).delete(`${path}/winners/${added.id}`).set(aliceAuth()),
    ];

    expect(responses.map(({ status }) => status)).toEqual([403, 403, 403, 403, 403]);
    expect((await getPrize(prizeId)).body).toMatchObject({
      amountCents: 100_000,
      winners: [{ email: "bob@cmu.edu" }],
    });
  });
});

describe("winners", () => {
  it("adds winners with an optional name", async () => {
    expect((await addWinner(prizeId, { email: " Bob@CMU.edu ", name: " Bob " })).status).toBe(201);
    expect((await addWinner(prizeId, { email: "carol@cmu.edu" })).status).toBe(201);

    const winners = [
      { id: expect.any(Number), email: "bob@cmu.edu", name: "Bob", ...notEmailed },
      { id: expect.any(Number), email: "carol@cmu.edu", name: null, ...notEmailed },
    ];
    expect((await getPrize(prizeId)).body.winners).toEqual(winners);
    const list = await request(app).get("/admin/prizes").set(adminAuth());
    expect(list.body.prizes).toMatchObject([{ winners }, { winners: [] }]);
  });

  it("rejects a repeated email for the same prize only", async () => {
    await addWinner(prizeId, { email: "bob@cmu.edu" });

    expect((await addWinner(prizeId, { email: "BOB@cmu.edu" })).status).toBe(409);
    expect((await addWinner(otherPrizeId, { email: "bob@cmu.edu" })).status).toBe(201);
  });

  it("rejects an invalid email and a missing prize", async () => {
    expect((await addWinner(prizeId, { email: "bob" })).status).toBe(422);
    expect((await addWinner(999_999, { email: "bob@cmu.edu" })).status).toBe(404);
  });

  it("removes a winner only through their own prize", async () => {
    const { body: added } = await addWinner(prizeId, { email: "bob@cmu.edu" });
    const remove = (id: number) =>
      request(app).delete(`/admin/prizes/${id}/winners/${added.id}`).set(adminAuth());

    expect((await remove(otherPrizeId)).status).toBe(404);
    expect((await remove(prizeId)).status).toBe(204);
    expect((await getPrize(prizeId)).body.winners).toEqual([]);
  });
});

describe("one prize", () => {
  it("changes the amount and rejects an invalid one", async () => {
    const update = (amount: string) =>
      request(app).patch(`/admin/prizes/${prizeId}`).set(adminAuth()).send({ amount });

    expect((await update("460.29")).body).toMatchObject({ amountCents: 46_029 });
    expect((await update("lots")).status).toBe(422);
    expect((await getPrize(prizeId)).body.amountCents).toBe(46_029);
  });

  it("deletes the prize and only its winners", async () => {
    await addWinner(prizeId, { email: "bob@cmu.edu" });
    await addWinner(otherPrizeId, { email: "bob@cmu.edu" });

    const res = await request(app).delete(`/admin/prizes/${prizeId}`).set(adminAuth());

    expect(res.status).toBe(204);
    expect((await getPrize(prizeId)).status).toBe(404);
    expect(await testDb.select().from(winner)).toMatchObject([{ prizeId: otherPrizeId }]);
  });
});
