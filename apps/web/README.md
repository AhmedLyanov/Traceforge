# Traceforge Web

The Next.js 16 App Router application for Traceforge.

See the repository [README](../../README.md) for setup and deployment. During
local development, create `.env.local` from `.env.example`, start the Compose
telemetry services from the repository root, and run:

```sh
npm ci
npm run dev -- --port 3001
```

The application reads ClickHouse only on the server. Its primary pages are
`/traces`, `/services`, and `/errors`; APIs are under `/api`.
