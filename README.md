# AI-Ecommerce-Automation

**Playwright + JavaScript | End-to-End Automation | AI-Assisted Quality Engineering**

A maintainable e-commerce automation framework built with Playwright Test, Page Object Model, reusable fixtures, dynamic test data, structured failure evidence, and optional Gemini-powered analysis.

The framework separates deterministic test execution from AI-assisted failure investigation. AI can recommend a locator strategy, but it cannot silently replace selectors or turn a failed test into a pass.

**Application under test:** [Automation Exercise](https://automationexercise.com/) — a public e-commerce automation practice website.

## Highlights

- 35 Playwright functional and utility scenarios across 11 spec files.
- 813 passing offline automated tests: 33 core unit tests and 780 AI-related tests.
- Positive, negative, smoke, sanity, regression, and end-to-end coverage.
- Reusable page objects, test fixtures, business workflows, and account cleanup.
- Advertisement handling, HTTP error monitoring, deterministic failure classification, and masked structured logs.
- Playwright HTML and Allure reports, screenshots, videos where configured, traces, attachment audits, and local report history.
- Optional Gemini post-execution failure analysis and browser-validated locator recommendations.
- Human-approved, manual locator implementation; no automatic source modification.

## Technology stack

| Area | Tools |
|---|---|
| Web automation | Playwright Test, JavaScript (CommonJS) |
| Runtime and dependencies | Node.js 24.x, npm, dotenv |
| Architecture | Page Object Model, custom fixtures, reusable utilities |
| Test data | Faker.js, JSON fixtures, synthetic payment and user data |
| Reporting | Playwright HTML, Allure, JSONL logs |
| Offline testing | Node.js built-in test runner, mock API responses |
| AI-assisted development | GitHub Copilot, Playwright MCP |
| Optional runtime AI | Gemini API, native Fetch, versioned prompts and schemas |
| Version control | Git; GitHub publication and Actions setup in progress |

## Local validation results

Results below are observed local runs, not live CI badges.

| Validation | Result |
|---|---|
| Core utility unit tests | 33/33 passed |
| AI offline test suite | 780/780 passed |
| Full Playwright inventory | 35 tests in 11 files |
| Latest clean full Playwright run | 34 passed, 1 environment failure (5.8 min, zero retries) |
| Targeted recheck of TC_REG_002 | Passed (23.3 s, zero retries) |
| Cart browser validation | 5/5 passed |
| Locator evidence browser validation | 6/6 passed |
| Sanitized locator payload browser validation | 8/8 passed |
| Locator suggestion browser validation | 12/12 passed in Chromium |
| Human approval CLI | Approve, reject, cancel, and invalid ID handling verified |
| Integrated locator review | Local abstention and mocked Gemini suggestion/browser validation verified |

The latest full-run failure occurred during registration account cleanup after an HTTP 503 response. The duplicate-email assertion passed, the failure remained an environment failure, and a separate targeted rerun passed including cleanup. An earlier run also passed all 35 original Playwright scenarios alongside temporary diagnostic scenarios.

**Inventory:** 848 automated tests across the main Playwright and offline suites (35 + 33 + 780). Separate browser demos, intentional diagnostic failures and live API connectivity checks are excluded from that total. The 848 figure is not a claim that all tests passed in one execution.

## Functional coverage

| Module | Scenarios |
|---|---:|
| Homepage | 1 |
| Registration | 2 |
| Login and logout | 5 |
| Products, search, and filters | 5 |
| Shopping cart | 5 |
| Checkout, payment, and invoice | 6 |
| Contact Us | 4 |
| Subscription | 3 |
| Advertisement handling | 2 |
| Environment monitoring | 1 |
| Account cleanup | 1 |
| **Total** | **35** |

Tests use stable IDs such as `TC_LOGIN_001`, `TC_CART_004`, and `TC_REG_002` for traceability. Utility scenarios can use controlled mock responses.

## Architecture

```text
Playwright specifications
    -> Custom fixtures (logging, advertisement and environment monitoring)
    -> Page objects
    -> Reusable business utilities and synthetic test data
    -> Application under test
    -> Execution logs, failure classification, HTML and Allure evidence

Optional post-execution AI analysis:
    Allure results -> allowlisted evidence -> schema validation
    -> versioned prompt -> Gemini -> response validation -> HTML/JSON report

Optional in-browser locator review:
    Unexpected locator failure -> local DOM evidence -> sanitization/schema
    -> deterministic candidate scoring -> optional Gemini suggestion
    -> response validation -> browser identity and state checks
    -> restricted review result -> manual human review / implementation
```

The normal suite does not need an AI API key. The locator review hook runs during fixture teardown before the browser page is closed, when enabled.

## Project structure

```text
Tests/                 Functional and utility Playwright specifications
pages/                 Page Object Model classes
fixtures/              Custom test lifecycle and monitoring
utils/                 Reusable actions, logging, classification, reporting
config/                Allure categories
test-data/             Synthetic dynamic and static test data
unit-tests/            Core offline tests
diagnostic-tests/      Intentional failure validation (separate config)
ai/
  collectors/          Failure and locator evidence collection/sanitization
  prompts/             Versioned failure and locator prompts
  providers/           Gemini integration
  schemas/             Strict outbound and inbound validation
  services/            Analysis, scoring, validation, approval, reporting
ai-tests/              Offline AI-related unit/integration/regression tests
scripts/               Review CLI, browser validations, AI analysis CLI
.vscode/mcp.json       Shared Playwright MCP configuration
playwright.config.js   Normal execution configuration
playwright.diagnostic.config.js
.env.example           Safe environment template
package.json
package-lock.json
```

## Getting started

Prerequisites: Node.js 24.x, npm, Git, and Java JDK 21 if using the Allure CLI.

From the repository directory:

```bash
npm ci
npx playwright install chromium
```

On Linux, use `npx playwright install --with-deps chromium` if browser system dependencies are required.

Create a local configuration (Windows PowerShell):

```powershell
Copy-Item .env.example .env
```

On macOS/Linux: `cp .env.example .env`.

Safe configuration:

```dotenv
BASE_URL=https://automationexercise.com/
BROWSER=chromium
HEADLESS=true
TIMEOUT=30000
AD_MODE=block
AI_ENABLED=false
AI_PROVIDER=gemini
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite
AI_REQUEST_TIMEOUT_MS=30000
AI_LOCATOR_ENABLED=false
AI_LOCATOR_EXTERNAL_CONSENT=false
```

Chromium and single-worker execution are the validated local setup. Never commit the actual `.env` file or API credentials.

## Run automated tests

| Command | Purpose |
|---|---|
| `npm run test:list` | Discover Playwright tests |
| `npm test -- --workers=1 --retries=0` | Full suite without retries |
| `npm run test:smoke` | Smoke-tagged tests |
| `npm run test:sanity` | Sanity-tagged tests |
| `npm run test:regression` | Regression-tagged tests |
| `npm run test:e2e` | End-to-end-tagged tests |
| `npm run test:unit` | Core offline tests |
| `npm run test:ai` | Offline AI-related tests |
| `npx playwright test --grep TC_LOGIN_001` | Execute a specific test |
| `npm run test:diagnostic` | Separate intentional-failure validation |

The diagnostic suite intentionally produces failures and a non-zero exit code. Keep its evidence separate from regular regression reports. Tests against the public application may create synthetic accounts or submit practice forms; use only synthetic test data.

## Reports and investigation

```bash
npm run report:allure:clean
npm test -- --workers=1 --retries=0
npm run report:allure:generate
npm run report:allure:open
```

Use `npm run report:html` to open the native Playwright report.

| Output | Location |
|---|---|
| Playwright HTML report | `reports/html-report/` |
| Allure raw results and generated report | `allure-results/`, `allure-report/` |
| Logs, traces, screenshots, videos | `test-results/` and report attachments |
| AI analysis HTML/JSON | `reports/ai-analysis/` |
| Local report history | `reports/allure-history/` |

Additional utilities include `npm run audit:allure -- regression` for the complete 35-test single-attempt scope, and `history:restore`, `history:backup`, and `history:status` for separate reporting scopes. Do not merge intentional failures or retries into a single-attempt report scope. Preserve prior evidence before cleaning generated results.

## AI-assisted quality engineering

### 1. Development assistance (MCP)

Playwright MCP is configured in `.vscode/mcp.json` for optional browser inspection and test design. It is not required for regular test execution. AI-assisted locator and coverage suggestions are reviewed before code implementation.

### 2. Post-execution Gemini failure analysis

This separate CLI collects approved failure metadata from Allure, validates it against a versioned schema, calls Gemini only when enabled and explicitly authorized, validates the response, and produces advisory HTML and JSON reports.

Preview sanitized evidence locally:

```bash
node -e "const {buildAnalysisEvidence}=require('./ai/services/evidenceService'); console.log(JSON.stringify(buildAnalysisEvidence('allure-results'),null,2))"
```

After reviewing the metadata and explicitly agreeing to send it to Gemini, configure the API key in the ignored local `.env`, then use PowerShell:

```powershell
$env:AI_ENABLED = "true"
npm run ai:analyze -- --results allure-results --allow-external-ai
Remove-Item Env:AI_ENABLED
```

`npm run ai:help` displays usage. `npm run ai:connectivity` sends a synthetic live API test message and should be run only when external communication is authorized.

Live failure analysis was previously verified on three sanitized regression failures containing HTTP 503 evidence. The original 163 evidence files were unchanged in that validation. The analysis identified environment-related investigation priorities; it did not establish a definitive backend root cause.

### 3. Secure locator recommendation

The opt-in fixture integration detects unexpected locator failures, excludes monitored environment failures and ordinary content assertion mismatches, collects bounded local evidence, strips raw attribute values from outbound metadata, and ranks allowed alternative strategies.

- If the original target cannot be reliably identified, the system abstains.
- Hidden, disabled, ambiguous, or unrelated candidates cannot be approved as replacement targets.
- Gemini may choose only a locally authorized candidate and strategy; it cannot return arbitrary executable selectors or code.
- Live browser validation checks uniqueness, target identity, visibility, enabled state and page context.
- A successful validation is advisory and still requires human review.

To enable **local-only** scoring without connecting to Gemini:

```powershell
$env:AI_LOCATOR_ENABLED = "true"
$env:AI_LOCATOR_EXTERNAL_CONSENT = "false"
$env:AI_ENABLED = "false"
npm test -- --workers=1 --retries=0
```

The restricted `AI Locator Review` attachment records the outcome when evidence is collected. External locator requests require all three AI flags to be `true` and are blocked when `CI` is set. Only enable external mode after explicit consent and review of the data policy. Restore all flags to `false` after the review session.

The full locator fixture path was verified with a mock Gemini response and a controlled DOM restoration after timeout. This is not proof of real-model locator accuracy or automatic recovery of a permanently missing locator.

### 4. Human approval (local demo)

```bash
node scripts/locatorApprovalCli.js
```

The demo uses a local synthetic DOM and mock AI. It requires the exact current proposal ID for `APPROVE` or `REJECT`; `CANCEL` ends the review. Proposals are one-time and expire after five minutes.

Approval permits manual implementation only. No normal regression prompts for interactive approval. A saved review attachment does not recreate an expired or in-memory validation session.

### 5. Local browser validations

```bash
node scripts/cartBrowserValidation.js
node scripts/locatorBrowserValidation.js
node scripts/locatorPayloadBrowserValidation.js
node scripts/locatorSuggestionBrowserValidation.js
```

These scripts use synthetic local browser scenarios without external AI requests or requiring the practice website.

## Security and limitations

- AI is disabled by default. External submission is explicit; normal tests run without Gemini.
- Outbound AI payloads contain restricted metadata, not raw credentials, DOM snapshots, full selectors, or trace files.
- Pattern-based log masking is not complete artifact sanitization. Review screenshots, videos, traces, and reports before sharing.
- Never commit credentials, real customer information, generated reports, private artifacts, or dependency directories.
- Original failures and test results remain unchanged; AI recommendations are not confirmed root causes.
- Browser evidence is collected during teardown, not necessarily at the exact failure instant. Cleanup or navigation can change the page.
- The selector scorer ranks strategy preference; its scores are not probabilities of correct identification.
- The framework does not implement autonomous self-healing or automatic source changes.
- Public application availability and HTTP 503 errors can prevent successful account cleanup. Retry-aware reporting, cross-browser coverage, and multi-run history validation remain improvement areas.
- The Automated Quality Gate has been successfully validated on GitHub-hosted Ubuntu runners. Live e-commerce regression remains an optional manually triggered job.
## Continuous Integration and Security Validation

- GitHub Actions automated quality pipeline.
- GitHub-hosted Ubuntu runner with Node.js and Chromium.
- Automated core unit tests and AI integration tests.
- Browser-based locator evidence and suggestion validation.
- Playwright test discovery verification.
- Optional manually triggered live e-commerce regression.
- Gitleaks Git history scan completed with no secrets detected.

The automated quality gate has been successfully executed on GitHub Actions.

External AI requests are disabled during CI validation.

## Author

**Raman Burla** — QA Engineer | Software Test Automation

Portfolio project focused on functional automation, reusable framework design, evidence-driven failure investigation, and human-controlled AI assistance.

This project is for learning and professional demonstration. It is not affiliated with Automation Exercise or the providers of the tools used.

[![Automation Quality Pipeline](https://github.com/Braam3/AI-Ecommerce-Automation/actions/workflows/automation-ci.yml/badge.svg?branch=main)](https://github.com/Braam3/AI-Ecommerce-Automation/actions/workflows/automation-ci.yml)