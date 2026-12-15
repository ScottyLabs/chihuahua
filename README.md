# Chihuahua

ScottyStack (ScottyLabs Tech Stack) is a
[full-stack typesafe](https://github.com/ScottyLabs/ScottyStack/wiki/Full%E2%80%90Stack-Type%E2%80%90Safety)
template for building web applications.

## Quickstart

See [Quickstart Guide](https://github.com/ScottyLabs/ScottyStack/wiki/Quickstart).

### Running without OpenBao

To run the app locally without OpenBao access or Docker:

```bash
bun install
cp .env.example .env
bun run dev:local
```

The web app runs at <http://localhost:3000> and the API at <http://localhost:8080>. Data is saved in
`.pglite/`; stop the app and delete that folder to start fresh.

To open the admin dashboard, go to <http://localhost:8081>. It signs you in as a fake admin and only
exists while `dev:local` is running.

The Sign In button does not work until `AUTH_CLIENT_ID` and `AUTH_CLIENT_SECRET` in `.env` are replaced with
real Keycloak credentials.

## Documentation

See [ScottyStack Wiki](https://github.com/ScottyLabs/ScottyStack/wiki).
