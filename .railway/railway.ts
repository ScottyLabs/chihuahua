import { defineRailway, github, postgres, preserve, project, service, volume } from "railway/iac";

export default defineRailway(() => {
  const Chihuahua = github("scottylabs/chihuahua", {
    branch: "demo",
    checkSuites: false,
  });

  const Postgres = postgres("Postgres");
  Postgres.deploy = { sleepApplication: true };
  Postgres.networking = { privateNetworkEndpoint: "postgres" };
  const postgresVolume = volume("postgres-volume");
  const _chihuahuaweb = service("@chihuahua/web", {
    source: Chihuahua,
    build: {
      builder: "DOCKERFILE",
      dockerfilePath: "/apps/web/Dockerfile",
      watchPatterns: [
        "/apps/web/**",
        "/packages/common/**",
        "/packages/access-control/**",
        "/packages/db/**",
      ],
    },
    deploy: { sleepApplication: true },
    networking: { privateNetworkEndpoint: "chihuahuaweb" },
    env: {
      VITE_PUBLIC_POSTHOG_HOST: preserve(),
      VITE_PUBLIC_POSTHOG_KEY: preserve(),
      VITE_SERVER_URL: "${{@chihuahua/server.SERVER_URL}}",
    },
  });
  const _chihuahuaserver = service("@chihuahua/server", {
    source: Chihuahua,
    build: {
      builder: "DOCKERFILE",
      dockerfilePath: "/apps/server/Dockerfile",
      watchPatterns: [
        "/apps/server/**",
        "/packages/common/**",
        "/packages/access-control/**",
        "/packages/db/**",
      ],
    },
    deploy: {
      preDeployCommand: ["bunx drizzle-kit migrate --config=/app/apps/server/drizzle.config.ts"],
      sleepApplication: true,
    },
    networking: { privateNetworkEndpoint: "chihuahuaserver" },
    env: {
      ADMIN_GROUP: "chihuahua-admins",
      ALLOWED_ORIGINS_REGEX: "https://chihuahua.scottylabs.org",
      AUTH_CLIENT_ID: "chihuahua-prod",
      AUTH_CLIENT_SECRET: preserve(),
      AUTH_ISSUER: "https://idp.scottylabs.org/realms/labrador",
      AUTH_JWKS_URI: "https://idp.scottylabs.org/realms/labrador/protocol/openid-connect/certs",
      BETTER_AUTH_URL: "https://chihuahua.scottylabs.org",
      DATABASE_URL: "${{Postgres.DATABASE_URL}}",
      SENTRY_DSN: preserve(),
      SERVER_URL: "https://api.chihuahua.scottylabs.org",
    },
  });

  return project("Chihuahua", {
    resources: [Postgres, _chihuahuaweb, _chihuahuaserver, postgresVolume],
  });
});
