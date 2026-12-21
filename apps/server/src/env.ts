/** biome-ignore-all lint/style/useNamingConvention: environment variables are in SCREAMING_CASE */
import { z } from "zod";

// Define the schema as an object with all of the env variables and their types
const envSchema = z
  .object({
    ADMIN_GROUP: z.string(),
    ALLOWED_ORIGINS_REGEX: z.string(),
    AUTH_ISSUER: z.url(),
    AUTH_CLIENT_ID: z.string(),
    AUTH_CLIENT_SECRET: z.string(),
    AUTH_JWKS_URI: z.url(),
    BETTER_AUTH_URL: z.url(), // https://www.better-auth.com/docs/installation#set-environment-variables
    DATABASE_URL: z.string(),
    // How prize emails are delivered: "smtp" sends them, and "log" prints them for local development.
    EMAIL_DELIVERY: z.enum(["log", "smtp"]).optional(),
    // The sender winners see, such as "Prizes <prizes@example.org>".
    EMAIL_FROM: z.string().optional(),
    // Optional comma-separated list. When set, emails are only sent to these addresses (for testing).
    EMAIL_ONLY_TO: z
      .string()
      .optional()
      .transform((list) => {
        const addresses = list
          ?.split(",")
          .map((address) => address.trim().toLowerCase())
          .filter(Boolean);
        // An empty setting means no restriction, not "send to no one".
        return addresses?.length ? addresses : undefined;
      }),
    EVENT_NAME: z.string().default("Untitled event"),
    SENTRY_DSN: z.string().optional(),
    SERVER_URL: z.url(),
    SERVER_PORT: z.coerce.number().default(80),
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z.coerce.number().default(587),
    SMTP_USER: z.string().optional(),
    SMTP_PASSWORD: z.string().optional(),
  })
  .superRefine((value, context) => {
    if (value.EMAIL_DELIVERY !== "smtp") return;
    for (const name of ["SMTP_HOST", "SMTP_USER", "SMTP_PASSWORD", "EMAIL_FROM"] as const) {
      if (!value[name]) {
        context.addIssue({
          code: "custom",
          path: [name],
          message: `${name} is required when EMAIL_DELIVERY is "smtp"`,
        });
      }
    }
  });

// Validate `process.env` against our schema and return the result
const env = envSchema.parse(process.env);

// Export the result so we can use it in the project
export { env };
