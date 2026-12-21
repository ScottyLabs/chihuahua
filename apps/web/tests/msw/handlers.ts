import { http, HttpResponse } from "msw";

import { API_URL } from "../fixtures.ts";

export let session: ReturnType<typeof import("../fixtures.ts").userSession> | null = null;
export let adminUsers: Array<{
  id: string;
  name: string;
}> = [];

export let prizes: Array<{
  id: number;
  name: string;
  amountCents: number;
  winners: Array<{
    id: number;
    prizeId: number;
    email: string;
    name: string | null;
    lastEmailedAt: string | null;
    emailError: string | null;
  }>;
}> = [];

export function setSession(next: typeof session) {
  session = next;
}

export function setAdminUsers(next: typeof adminUsers) {
  adminUsers = next;
}

export function setPrizes(next: typeof prizes) {
  prizes = next;
}

export const handlers = [
  http.get(`${API_URL}/api/auth/*`, () => {
    return HttpResponse.json(session);
  }),
  http.post(`${API_URL}/api/auth/*`, () => {
    return HttpResponse.json(session);
  }),
  http.get(`${API_URL}/admin/users`, () => {
    return HttpResponse.json(adminUsers);
  }),
  http.get(`${API_URL}/admin/prizes`, () => {
    return HttpResponse.json({ eventName: "Test Event", prizes });
  }),
  http.get(`${API_URL}/admin/prizes/:prizeId`, ({ params }) => {
    const prize = prizes.find(({ id }) => id === Number(params["prizeId"]));
    return prize
      ? HttpResponse.json(prize)
      : HttpResponse.json({ message: "This prize no longer exists." }, { status: 404 });
  }),
  http.post<never, { name: string; amount: string }>(
    `${API_URL}/admin/prizes`,
    async ({ request }) => {
      const { name, amount } = await request.json();
      if (prizes.some((prize) => prize.name === name)) {
        return HttpResponse.json({ message: "There is already a prize" }, { status: 409 });
      }
      const prize = { id: prizes.length + 1, name, amountCents: Number(amount) * 100, winners: [] };
      prizes = [...prizes, prize];
      return HttpResponse.json(prize, { status: 201 });
    },
  ),
  http.post(`${API_URL}/admin/emails/send-all`, () => {
    const recipients = new Set(prizes.flatMap(({ winners }) => winners.map(({ email }) => email)));
    const now = new Date().toISOString();
    prizes = prizes.map((prize) => ({
      ...prize,
      winners: prize.winners.map((winner) => ({ ...winner, lastEmailedAt: now })),
    }));
    return HttpResponse.json({ sent: recipients.size, failed: [] });
  }),
];
