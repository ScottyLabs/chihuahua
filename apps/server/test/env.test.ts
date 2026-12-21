import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function loadEnv(settings: Record<string, string>) {
  for (const [name, value] of Object.entries(settings)) vi.stubEnv(name, value);
  return (await import("../src/env.ts")).env;
}

describe("email settings", () => {
  it("reads EMAIL_ONLY_TO as a list of lowercase addresses", async () => {
    const env = await loadEnv({ EMAIL_ONLY_TO: " Me@Gmail.com, you@cmu.edu ," });

    expect(env.EMAIL_ONLY_TO).toEqual(["me@gmail.com", "you@cmu.edu"]);
  });

  it("treats an empty EMAIL_ONLY_TO as no restriction", async () => {
    expect((await loadEnv({ EMAIL_ONLY_TO: "" })).EMAIL_ONLY_TO).toBeUndefined();
  });

  it("refuses to start SMTP sending without its settings", async () => {
    await expect(loadEnv({ EMAIL_DELIVERY: "smtp", SMTP_HOST: "" })).rejects.toThrow(
      /SMTP_HOST is required/,
    );
  });
});
