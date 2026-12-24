import request from "supertest";
import { describe, expect, it } from "vitest";

import { app } from "../src/app.ts";
import { TEMPLATE_FILES } from "../src/lib/templates.ts";

const binary = (res: request.Response, callback: (error: Error | null, body: Buffer) => void) => {
  const chunks: Buffer[] = [];
  res.on("data", (chunk: Buffer) => chunks.push(chunk));
  res.on("end", () => callback(null, Buffer.concat(chunks)));
};

describe("GET /templates/:templateId", () => {
  it("sends every listed template without signing in, since winners have no accounts", async () => {
    for (const id of Object.keys(TEMPLATE_FILES)) {
      const res = await request(app).get(`/templates/${id}`).buffer(true).parse(binary);

      expect(res.status, id).toBe(200);
      expect(res.headers["content-type"]).toContain("application/pdf");
      expect((res.body as Buffer).subarray(0, 5).toString()).toBe("%PDF-");
    }
  });

  it("only sends listed templates", async () => {
    for (const id of ["W9.pdf", "..%2F..%2Fpackage.json", "unknown", "toString"]) {
      const res = await request(app).get(`/templates/${id}`);
      expect(res.status, id).toBe(404);
    }
  });
});
