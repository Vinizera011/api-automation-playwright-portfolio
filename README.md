# API Automation Portfolio

[![API Automation CI](https://github.com/Vinizera011/api-automation-playwright-portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/Vinizera011/api-automation-playwright-portfolio/actions/workflows/ci.yml)

A self-contained API testing portfolio built with **Playwright**, **TypeScript**, and a small local demo API. It demonstrates reusable HTTP clients, isolated request contexts, positive and negative scenarios, date and amount validation, asynchronous polling, and a custom reporter.

> This is an independent demonstration project. It uses synthetic data and a local in-memory API. It does not connect to a bank, payment provider, employer system, or external service.

## What is covered

- 17 API tests across recipient lookup, authentication, document creation, validation, and asynchronous processing.
- Reusable `ApiClient` wrapper for GET, POST, PUT, PATCH, and DELETE.
- Explicitly authenticated and anonymous request contexts.
- Dynamic test data and UTC date helpers.
- Polling with a bounded deadline and progressive intervals.
- Structured error assertions.
- HTML report plus a custom summary reporter that counts each test once, including retry outcomes.
- GitHub Actions workflow for type-checking and test execution.

## Requirements

- Node.js 24 or a compatible current LTS release.
- npm.

## Getting started

```bash
git clone https://github.com/Vinizera011/api-automation-playwright-portfolio.git
cd api-automation-playwright-portfolio
npm install
```

Copy the example environment file if you want to override the defaults:

```bash
# Windows CMD
copy .env.example .env

# macOS / Linux
cp .env.example .env
```

The values in `.env.example` are demo-only values for the local mock API. Do not replace them with real credentials in a public repository.

## Run the checks

```bash
npm run typecheck
npm test
```

The Playwright configuration starts `demo-api/server.mjs` automatically and stops it after the test run. No browser installation is required because the suite uses Playwright's API testing capabilities rather than browser pages.

Other useful commands:

```bash
npm run test:list
npm run test:report
npm run start:demo
```

`npm run test:report` opens the HTML report after a test run. `npm run start:demo` starts the local API manually on `http://127.0.0.1:4100`.

## Project layout

```text
.
├── .github/workflows/ci.yml
├── demo-api/server.mjs
├── reporters/summary-reporter.ts
├── src/
│   ├── api-client.ts
│   ├── api-context.ts
│   ├── date-utils.ts
│   └── document-payload.ts
├── tests/
│   ├── documents.spec.ts
│   └── recipients.spec.ts
├── .env.example
├── .gitignore
├── package.json
├── playwright.config.ts
└── tsconfig.json
```

## Test scenarios

| ID | Scenario | Expected result |
|---|---|---:|
| CT01 | Retrieve an existing recipient | 200 |
| CT02 | Recipient does not exist | 200 with `data: null` |
| CT03 | Recipient lookup without authentication | 401 |
| CT04 | Create a document and poll until processed | 202, then processed |
| CT05 | Create a document without authentication | 401 |
| CT06 | Missing recipient | 400 |
| CT07 | Zero amount | 422 |
| CT08 | Negative amount | 422 |
| CT09 | Amount above demo limit | 422 |
| CT10 | Due date in the past | 422 |
| CT11 | Impossible calendar date | 400 |
| CT12 | Deadline before due date | 422 |
| CT13 | Deadline equals due date with late delivery enabled | 202 |
| CT14 | Deadline before due date with late delivery disabled | 422 |
| CT15 | Deadline equals due date with late delivery disabled | 202 |
| CT16 | Deadline after due date with late delivery enabled | 202 |
| CT17 | Deadline after due date with late delivery disabled | 422 |

## Design notes

### Authentication

`createApiContext()` reads `API_BASE_URL` and `API_TOKEN`. Passing `{ token: null }` explicitly creates an anonymous context, even if a token exists in the environment.

### Asynchronous processing

CT04 polls the local API until the document status changes from `queued` to `processed`. The loop has a deadline and a bounded interval schedule, so it cannot wait indefinitely.

### Retry behavior

Retries are disabled by default because these scenarios include resource-creating POST requests. A retry policy should only be enabled after the API's idempotency behavior is understood and tested.

### Demo API behavior

The demo server stores data in memory and resets when the process stops. Its validation rules are illustrative examples created solely for this portfolio.

## Security notes

- Never commit `.env` files, API keys, access tokens, customer data, or internal endpoints.
- Use synthetic data for test fixtures.
- Keep reports and logs free of request/response bodies that may contain secrets or personal information.
- The demo token is intentionally public and is not a credential for any external system.

## License

No open-source license is granted by this repository at this time (`UNLICENSED`). Ask the author before reuse or redistribution.
