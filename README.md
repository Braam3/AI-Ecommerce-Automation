
# AI-Ecommerce-Automation

![Playwright](https://img.shields.io/badge/Playwright-Automation-2EAD33)
![JavaScript](https://img.shields.io/badge/JavaScript-ES6-F7DF1E)
![Node.js](https://img.shields.io/badge/Node.js-24-339933)
![Allure](https://img.shields.io/badge/Reporting-Allure-orange)
![Architecture](https://img.shields.io/badge/Architecture-POM-blue)
![MCP](https://img.shields.io/badge/Playwright-MCP-purple)
![AI](https://img.shields.io/badge/AI-Assisted%20Testing-blueviolet)
![Version](https://img.shields.io/badge/Version-1.0.0-blue)

## 1. Project Overview

An end-to-end e-commerce test automation framework built
using Playwright and JavaScript.

The framework focuses on maintainability, reusable
components, dynamic test data, execution stability,
structured logging, failure classification, sensitive
data masking and detailed test reporting.

The project includes AI-assisted development using
GitHub Copilot and Playwright MCP for browser inspection,
locator identification, test coverage analysis and
test case generation.

Optional Gemini API integration provides structured
post-execution failure analysis. CI/CD integration
remains a planned enhancement.

The normal automation suite does not depend on
an AI service for test execution.

### Application Under Test

- Application: Automation Exercise
- URL: https://automationexercise.com/
- Domain: E-Commerce
- Application Type: Public automation practice website
- Testing Type: Functional and End-to-End Automation

---

## 2. Technology Stack

| Technology | Purpose |
|---|---|
| Playwright Test | Web automation framework |
| JavaScript | Programming language |
| Node.js | JavaScript runtime |
| NPM | Dependency management |
| Faker.js | Dynamic test data generation |
| Dotenv | Environment configuration |
| Allure | Advanced test reporting |
| Playwright HTML | Native execution reporting |
| Node.js Test Runner | Utility unit testing |
| Git | Version control |
| GitHub | Planned remote source code management |
| GitHub Copilot | AI-assisted development |
| Playwright MCP | AI-assisted browser inspection |
| Gemini API | Optional AI failure analysis |
| Native Fetch API | AI service communication |
| Node.js Crypto | Evidence integrity verification support |
| Visual Studio Code | Development environment |

---

## 3. Framework Features

- Page Object Model architecture
- Custom Playwright fixtures
- Reusable business workflows
- Dynamic test data generation
- Environment-based configuration
- Positive and negative test scenarios
- Smoke, sanity and regression test tagging
- End-to-end business flow validation
- Automatic advertisement handling
- Advertisement network request blocking
- HTTP server error monitoring
- Structured JSONL execution logging
- Sensitive data masking in structured logs
- Automated failure classification
- Screenshot capture on failure
- Video recording on failure
- Playwright trace capture on failure
- Allure reporting and execution metadata
- Allure attachment validation
- Local Allure execution history management
- Exact test case ID validation for history scopes
- Missing and duplicate result detection
- Unexpected test case detection
- Validated temporary history backup replacement
- Backup rollback handling
- Automated test account cleanup
- Utility unit testing
- Controlled diagnostic failure validation
- Playwright MCP integration
- AI-assisted browser inspection
- AI-assisted locator identification
- AI-assisted test coverage analysis
- AI-assisted test case generation
- Human-reviewed AI-generated test implementation
- Optional Gemini API integration
- Structured Allure failure evidence collection
- Allowlist-based AI evidence sanitization
- AI request and response schema validation
- Versioned failure analysis prompts
- AI failure categorization and investigation suggestions
- Standalone AI HTML and JSON reports
- Explicit external AI execution consent
- AI service error handling and timeout protection
- Separate AI unit testing

---

## 4. Framework Architecture

### Core Automation Architecture

```text
Test Specifications
        |
        v
Custom Playwright Fixtures
        |
        v
Page Object Model
        |
        v
Reusable Business Utilities
        |
        v
Application Under Test

Supporting Components:

    Environment Configuration
    Dynamic Test Data
    Advertisement Handling
    Environment Monitoring
    Structured Logging
    Sensitive Data Masking
    Failure Classification
    Test Reporting
```

### AI-Assisted Development Architecture

```text
QA Engineer
    |
    v
GitHub Copilot
    |
    v
Playwright MCP Server
    |
    v
Browser Inspection
    |
    v
Application Under Test
    |
    v
Accessibility Snapshot
    |
    v
AI-Assisted Analysis
    |
    v
Locator and Test Case Suggestions
    |
    v
Human Review
    |
    v
Playwright Test Implementation
    |
    v
Regression Validation
```

The framework separates test scenarios, page interactions,
business workflows, test data and reporting responsibilities
to improve maintainability and reusability.

AI-assisted development operates separately from
the normal Playwright execution lifecycle.

AI suggestions are reviewed before implementation.

### Runtime AI Failure Analysis Architecture

```text
Playwright Test Execution
        |
        v
Allure Results
        |
        v
Evidence Collectors
        |
        v
Evidence Sanitizer
        |
        v
Evidence Service and Schema Validation
        |
        v
Versioned Prompt and Gemini Provider
        |
        v
Gemini API
        |
        v
Response Schema Validation
        |
        v
Failure Analyzer
        |
        v
HTML and JSON Report Generator
```

AI analysis runs separately after test execution.
It does not change Playwright test outcomes or
automatically modify test scripts.

---

## 5. Project Structure

```text
AI-Ecommerce-Automation/
|
|-- .vscode/
|   |-- mcp.json
|
|-- Tests/
|   |-- accountCleanupValidation.spec.js
|   |-- adHandlerValidation.spec.js
|   |-- browserCheck.spec.js
|   |-- cart.spec.js
|   |-- checkout.spec.js
|   |-- contactUs.spec.js
|   |-- environmentValidation.spec.js
|   |-- login.spec.js
|   |-- products.spec.js
|   |-- registration.spec.js
|   |-- subscription.spec.js
|
|-- pages/
|   |-- CartPage.js
|   |-- CheckoutPage.js
|   |-- ContactUsPage.js
|   |-- HomePage.js
|   |-- LoginPage.js
|   |-- PaymentPage.js
|   |-- ProductsPage.js
|   |-- SignupPage.js
|   |-- SubscriptionPage.js
|
|-- fixtures/
|   |-- testFixtures.js
|
|-- utils/
|   |-- accountUtils.js
|   |-- adNetworkUtils.js
|   |-- adUtils.js
|   |-- allureAttachmentAudit.js
|   |-- allureHistoryManager.js
|   |-- checkoutUtils.js
|   |-- currencyUtils.js
|   |-- environmentUtils.js
|   |-- failureClassifier.js
|   |-- logger.js
|   |-- paymentUtils.js
|   |-- sensitiveDataMasker.js
|
|-- config/
|   |-- allureCategories.js
|
|-- test-data/
|   |-- contactData.json
|   |-- paymentData.json
|   |-- productData.json
|   |-- userData.js
|   |-- upload/
|       |-- sample.txt
|
|-- unit-tests/
|   |-- failureClassifier.test.js
|   |-- logger.test.js
|   |-- sensitiveDataMasker.test.js
|
|-- diagnostic-tests/
|   |-- failureClassification.spec.js
|
|-- ai/
|   |-- collectors/
|   |   |-- environmentEvidenceCollector.js
|   |   |-- evidenceCollector.js
|   |   |-- evidenceSanitizer.js
|   |
|   |-- prompts/
|   |   |-- failureAnalysisPrompt.js
|   |
|   |-- providers/
|   |   |-- geminiProvider.js
|   |
|   |-- schemas/
|   |   |-- analysisEvidenceSchema.js
|   |   |-- analysisResponseSchema.js
|   |
|   |-- services/
|       |-- analysisReportGenerator.js
|       |-- evidenceService.js
|       |-- failureAnalyzer.js
|
|-- ai-tests/
|   |-- analysisEvidenceSchema.test.js
|   |-- analysisReportGenerator.test.js
|   |-- analysisResponseSchema.test.js
|   |-- environmentEvidenceCollector.test.js
|   |-- evidenceCollector.test.js
|   |-- evidenceService.test.js
|   |-- failureAnalysisPrompt.test.js
|   |-- failureAnalyzer.test.js
|   |-- geminiPromptIntegration.test.js
|   |-- geminiProvider.test.js
|   |-- runAiAnalysis.test.js
|
|-- scripts/
|   |-- aiConnectivityCheck.js
|   |-- runAiAnalysis.js
|
|-- .env.example
|-- .gitignore
|-- .gitattributes
|-- LICENSE
|-- package.json
|-- package-lock.json
|-- playwright.config.js
|-- playwright.diagnostic.config.js
|-- README.md
```

Generated execution artifacts, temporary MCP snapshots,
personal IDE settings and installed dependencies
are excluded from version control.

The shared Playwright MCP configuration is retained.

---

## 6. Test Coverage

### Functional and Utility Automation

| Module | Test Cases |
|---|---:|
| Homepage | 1 |
| User Registration | 2 |
| Login and Logout | 5 |
| Product Management | 5 |
| Shopping Cart | 5 |
| Checkout and Payment | 6 |
| Contact Us | 4 |
| Subscription | 3 |
| Advertisement Handling | 2 |
| Environment Monitoring | 1 |
| Account Cleanup | 1 |
| Total | 35 |

### Utility Unit Testing

| Component | Test Cases |
|---|---:|
| Failure Classification | 9 |
| Sensitive Data Masking | 18 |
| Structured Logging | 6 |
| Total | 33 |

### Diagnostic Validation

| Diagnostic Scenario | Test Cases |
|---|---:|
| Configuration Failure | 1 |
| Environment Failure | 1 |
| Assertion Failure | 1 |
| Total | 3 |

### AI Integration Unit Testing

| Component | Test Cases |
|---|---:|
| Evidence Collector | 16 |
| Evidence Sanitizer | 18 |
| Environment Evidence Collector | 20 |
| Evidence Service | 21 |
| Evidence Schema | 28 |
| Gemini Provider | 32 |
| Failure Analysis Prompt | 26 |
| Response Schema | 45 |
| Gemini Prompt Integration | 20 |
| Failure Analyzer | 40 |
| Analysis Report Generator | 40 |
| AI CLI | 20 |
| Total | 326 |

### Overall Test Inventory

| Test Category | Count |
|---|---:|
| Functional and Utility Automation | 35 |
| Utility Unit Tests | 33 |
| Intentional Diagnostic Failures | 3 |
| AI Integration Unit Tests | 326 |
| Live API Connectivity Check | 1 |
| Total Test and Validation Inventory | 398 |

The inventory includes intentional diagnostic failures
and a separate live API connectivity check.
It does not represent 398 successful test executions.

The AI unit test suite uses controlled local fixtures
and mocked external API responses.

Diagnostic tests intentionally fail to validate failure
classification, reporting and evidence collection.

They are executed separately from the normal test suite.

Manual MCP verification sessions are not included
in the automated test inventory.

---

## 7. Test Case Identification

Each automated scenario uses a unique test case ID
for traceability and execution analysis.

| Prefix | Module |
|---|---|
| TC_HOME | Homepage |
| TC_REG | Registration |
| TC_LOGIN | Authentication |
| TC_PROD | Product Management |
| TC_CART | Shopping Cart |
| TC_CHK | Checkout and Payment |
| TC_CONTACT | Contact Us |
| TC_SUB | Subscription |
| TC_UTIL_AD | Advertisement Handling |
| TC_UTIL_ENV | Environment Monitoring |
| TC_UTIL_ACC | Account Cleanup |
| TC_DIAG_FC | Diagnostic Validation |

### Authentication Test Coverage

| Test Case ID | Scenario |
|---|---|
| TC_LOGIN_001 | Valid login and logout |
| TC_LOGIN_002 | Invalid credentials |
| TC_LOGIN_003 | Empty credentials |
| TC_LOGIN_004 | Valid email and incorrect password |
| TC_LOGIN_005 | Invalid email format |

TC_LOGIN_005 was identified through AI-assisted
test coverage analysis and implemented after
human review.

---

## 8. Prerequisites

Install the following tools before running the framework:

- Node.js 24.x (validated local runtime)
- NPM
- Git
- Java JDK 21 (validated for Allure CLI)
- Visual Studio Code (recommended)

Optional AI-assisted development requirements:

- VS Code with supported AI chat and MCP capabilities
- GitHub Copilot access
- Internet access for MCP package retrieval

Verify the installation:

```bash
node --version
npm --version
git --version
java -version
```

Copilot and MCP are optional for normal test execution.

Optional runtime AI analysis requires:

- A valid Gemini API key
- Access to the configured Gemini model
- Internet connectivity
- Explicit approval before sending sanitized evidence

Normal Playwright execution requires no Gemini API key.

---

## 9. Installation and Setup

Once the repository is published, clone it using
its GitHub clone URL.

Navigate to the project directory:

```bash
cd AI-Ecommerce-Automation
```

Install dependencies using the committed lock file:

```bash
npm ci
```

Install the Chromium browser:

```bash
npx playwright install chromium
```

For Linux environments requiring browser dependencies:

```bash
npx playwright install --with-deps chromium
```

Create a local environment configuration file.

Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Linux or macOS:

```bash
cp .env.example .env
```

---

## 10. Environment Configuration

The framework uses environment variables to control
application and execution settings.

```env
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
```

| Variable | Description |
|---|---|
| BASE_URL | Application URL |
| BROWSER | Browser selection |
| HEADLESS | Headless execution setting |
| TIMEOUT | Action and navigation timeout |
| AD_MODE | Default advertisement handling mode |
| AI_ENABLED | Enable optional AI analysis |
| AI_PROVIDER | Configured AI service provider |
| GEMINI_API_KEY | Private API authentication credential |
| GEMINI_MODEL | Approved Gemini model |
| AI_REQUEST_TIMEOUT_MS | AI request timeout in milliseconds |

Chromium and single-worker execution are the validated
local execution configuration.

Individual utility tests may override the default
advertisement handling mode.

The actual `.env` file must not be committed.

---

## 11. Test Execution

### Discover Available Tests

```bash
npm run test:list
```

### Execute Complete Test Suite

```bash
npm run report:allure:clean
npm test
```

### Execute Smoke Tests

```bash
npm run report:allure:clean
npm run test:smoke
```

### Execute Sanity Tests

```bash
npm run report:allure:clean
npm run test:sanity
```

### Execute Regression-Tagged Tests

```bash
npm run report:allure:clean
npm run test:regression
```

### Execute End-to-End Tests

```bash
npm run report:allure:clean
npm run test:e2e
```

### Execute Utility Unit Tests

```bash
npm run test:unit
```

### Execute AI Unit Tests

```bash
npm run test:ai
```

### Display AI CLI Help

```bash
npm run ai:help
```

### Display AI CLI Version

```bash
npm run ai:version
```

### Verify Gemini API Connectivity

```bash
npm run ai:connectivity
```

The connectivity command sends a synthetic test
message to the external Gemini API.
A configured API key and approval for the external
request are required.

### Execute Optional AI Failure Analysis

```bash
npm run ai:analyze
```

AI analysis is skipped when AI_ENABLED=false.

When enabled, external evidence submission requires
the explicit --allow-external-ai command-line flag.

See Section 27 for the complete execution workflow.

### Execute a Specific Test Case

```bash
npx playwright test --grep TC_LOGIN_001
```

### Execute AI-Assisted Login Test

```bash
npx playwright test --grep TC_LOGIN_005
```

### Execute a Specific Module

```bash
npx playwright test Tests/products.spec.js
```

### Execute Diagnostic Tests

```bash
npm run test:diagnostic
```

Note: Diagnostic tests intentionally produce failures
and a non-zero exit code.

Clean the relevant Allure results before starting a new
reporting scope to prevent results from different runs
being mixed together.

---

## 12. Test Reporting

### Playwright HTML Report

```bash
npm run report:html
```

### Allure Report Generation

```bash
npm run report:allure:generate
```

### Open Allure Report

```bash
npm run report:allure:open
```

### Diagnostic Allure Report

```bash
npx allure generate diagnostic-results/allure-results --clean -o diagnostic-results/allure-report
```

```bash
npx allure open diagnostic-results/allure-report
```

### Generated Report Locations

```text
reports/html-report/
allure-results/
allure-report/
test-results/
diagnostic-results/
reports/ai-analysis/
reports/ai-evidence/
```

Allure reports include execution metadata, test steps,
severity, feature classification and available
execution evidence.

---

## 13. Structured Logging

The framework generates structured JSONL execution logs
for automated test scenarios.

Each structured log entry includes:

- Timestamp
- Log level
- Test case ID
- Test title
- Retry number
- Execution message

Supported log levels:

- INFO
- DEBUG
- WARN
- ERROR

Sensitive data masking is applied through the structured
logger to reduce accidental exposure of recognized
sensitive values.

ProductsPage uses the injected structured logger
for product navigation and interaction messages.

Pattern-based masking is not a substitute for complete
secret detection or artifact sanitization.

---

## 14. Failure Classification

The framework supports the following failure categories:

| Category | Purpose |
|---|---|
| CONFIGURATION_FAILURE | Invalid execution configuration |
| ENVIRONMENT_FAILURE | Application or server errors |
| ADVERTISEMENT_FAILURE | Advertisement handling errors |
| NAVIGATION_TIMEOUT | Navigation timeout |
| NAVIGATION_FAILURE | Navigation failure |
| TEST_TIMEOUT | Test execution timeout |
| EXECUTION_INTERRUPTED | Interrupted execution |
| ASSERTION_FAILURE | Assertion failure |
| UNCLASSIFIED_FAILURE | Unrecognized failure |

Failure classification uses deterministic rules and
execution error information.

It is not an AI-based root cause analysis system.

Three failure categories have been validated through
controlled end-to-end diagnostic scenarios.

Runtime AI-assisted failure analysis is implemented as
a separate optional post-execution capability.

---

## 15. Execution Evidence

Depending on the scenario and execution outcome,
the framework collects:

- Structured execution logs
- Failure screenshots
- Failure videos
- Playwright traces
- Error context
- Advertisement network summaries
- Environment error details
- Downloaded invoice evidence

These artifacts support debugging and test failure
investigation.

MCP accessibility snapshots may also be collected
during AI-assisted development.

MCP snapshots are development artifacts and are
not required for normal test execution.

---

## 16. Allure Attachment Audit

The attachment audit utility validates expected
execution evidence and selected reporting properties.

### Homepage Validation

Run after a clean TC_HOME_001 execution:

```bash
npm run audit:allure -- smoke
```

### Full Suite Validation

Run after a clean execution of all 35 normal tests:

```bash
npm run audit:allure -- regression
```

This audit scope expects the complete normal suite,
not only regression-tagged tests.

### Diagnostic Validation

```bash
npm run audit:allure -- diagnostic
```

### Combined Validation

```bash
npm run audit:allure -- combined
```

The combined scope expects the homepage test and
the three separately generated diagnostic results.

The audit checks selected attachment availability,
log structure, failure classification, environment
error evidence and recognized sensitive data patterns.

The quality gate returns a non-zero exit code when
audit failures, normal test failures or potential
masking warnings are detected.

The current audit implementation is designed for
single-attempt local execution results.

---

## 17. Allure History Management

The framework supports local history management
for separate reporting scopes:

- homepage
- full-suite
- diagnostic

### History Scope Configuration

| Scope | Expected Test Cases |
|---|---:|
| homepage | 1 |
| full-suite | 35 |
| diagnostic | 3 |

### History Validation Features

- Exact current execution test case ID validation
- Duplicate result detection
- Missing test case detection
- Unexpected test case detection
- Historical execution count validation
- Required history file validation
- JSON syntax validation
- Temporary backup validation
- Backup replacement rollback handling
- Stale history cleanup for a new baseline

### Full Suite History Workflow

```bash
npm run report:allure:clean
npm test
npm run audit:allure -- regression
npm run history:restore -- full-suite
npm run report:allure:generate
npm run history:backup -- full-suite
npm run history:status -- full-suite
```

Run each command sequentially and verify its result
before continuing.

Do not continue the reporting workflow after an
unexpected command failure.

### History Versioning

The previous 34-test full-suite execution history
was archived before increasing the expected
test inventory to 35.

```text
reports/allure-history/
|
|-- homepage/
|-- diagnostic/
|-- full-suite-v1-34-tests/
|-- full-suite/
```

The new full-suite directory is created after
successful report generation and history backup.

The archived history is a local artifact and
is excluded from Git.

Homepage and full-suite reports share output locations,
so reporting scopes must be managed separately.

Historical trend validation remains count-based.

The current implementation does not guarantee
atomic backups, concurrent execution safety,
retry-aware history validation or stale report detection.

The updated backup, restore and status workflow
has been validated using the new 35-test inventory.

The first historical execution contains 32 passed
and 3 failed tests.

Restoration of the saved history was verified.

Multiple-execution trend accumulation and backup
rollback behavior require further validation.

Do not regenerate and back up the same execution
after restoring its own history, as this may
create duplicate historical records.

---

## 18. Test Data Management

The framework uses Faker.js to generate dynamic
registration and user information.

Static JSON files provide reusable product,
contact and dummy payment test data.

Key practices:

- Dynamic user registration data
- Independent test data where applicable
- Reusable test data files
- Dummy payment information
- Test account cleanup
- No production customer information

Account cleanup is attempted through reusable
workflows. External application failures may prevent
successful cleanup.

---

## 19. Security Practices

- Environment files excluded from Git
- Installed dependencies excluded from Git
- Generated reports excluded from Git
- Execution logs excluded from Git
- Private key file exclusions
- Pattern-based sensitive data masking
- Dependency vulnerability scanning
- Dummy payment data for testing
- No real payment credentials
- Temporary MCP snapshots excluded from Git
- Personal VS Code settings excluded from Git
- Shared MCP configuration contains no API credentials
- Human review of AI-generated code
- AI disabled by default
- API credentials stored in local environment variables
- Explicit CLI consent before external AI analysis
- Allowlist-based outbound evidence validation
- Structured AI response validation
- Separate AI report output directories
- No automatic source code modification

Raw screenshots, videos, traces, accessibility snapshots
and downloaded documents are not guaranteed to be sanitized.

Review execution artifacts before sharing or
publishing them.

Do not submit real credentials, payment information
or confidential application data to AI tools.

Treat webpage content and AI-generated suggestions
as untrusted until reviewed.

---

## 20. Local Validation Results

### Previous Stable Baseline

| Validation | Result |
|---|---|
| Complete Playwright suite | 34/34 passed |
| Utility unit tests | 33/33 passed |
| Controlled diagnostic tests | 3 expected failures |
| NPM vulnerability audit | 0 reported vulnerabilities |

### Current AI Integration Validation

| Validation | Result |
|---|---|
| Playwright test discovery | 35 tests in 11 files |
| Login module | 5/5 passed |
| Products module | 5/5 passed |
| Cart and Checkout modules | 11/11 passed |
| Impact regression | 21/21 passed |
| MCP package version | 0.0.88 verified |
| MCP configuration JSON | Valid |
| MCP browser inspection | Successful, Copilot-reported |
| AI-assisted test implementation | TC_LOGIN_005 passed |
| Allure audit configuration | Updated to 35 tests |
| Allure history configuration | Updated to 35 tests |
| Complete updated Playwright suite | 32/35 passed |
| Normal test failures | 3 |
| Full-suite pass rate | 91.43% |
| Allure attachment audit | 35/35 passed |
| Audit failures | 0 |
| Potential masking warnings | 0 |
| Allure quality gate | Failed due to normal test failures |
| Utility unit tests | 33/33 passed |
| Allure metadata presence | 35/35 passed |
| Exact history test ID validation | 35/35 passed |
| Allure report generation | Successful |
| Allure history backup | Successful |
| Allure history restore | Successful |
| Allure history status | Successful |
| AI failure evidence backup | 35 result files preserved |
| Evidence Git exclusion | Verified |
| Successful 35-test regression | Pending |
| AI unit tests | 326/326 passed |
| Combined framework and AI unit tests | 359/359 passed |
| Gemini API connectivity | Passed |
| Synthetic live AI analysis | 1/1 analyzed |
| Actual regression AI analysis | 3/3 analyzed |
| Actual AI analysis duration | 3221 ms |
| AI response test case mapping | 3/3 verified |
| Actual JSON report parsing | Passed |
| Actual HTML report generation | Passed |
| Actual HTML visual inspection | Pending |
| Original regression file integrity | 163/163 unchanged |
| AI default configuration restoration | Verified |

### Latest Full-Suite Execution

Execution date: 23 December 2026.

| Failed Test Case | Observed Error |
|---|---|
| TC_CHK_005 | HTTP 503 |
| TC_LOGIN_001 | HTTP 503 |
| TC_CHK_006 | HTTP 503 |

HTTP 503 errors were recorded during these failures.
The underlying server-side root cause has not
been independently established.

All three failed tests retained execution evidence.

The attachment audit passed, but the overall
quality gate correctly returned a non-zero exit code.

The execution was preserved as a historical record,
not as a successful regression baseline.

### Local AI Evidence Backup

Raw Allure execution evidence was preserved under:

`reports/ai-evidence/`

The backup contains 35 Allure result JSON files.

The evidence directory is excluded from Git.

Raw execution evidence must not be submitted
directly to an external AI service.

Evidence sanitization and controlled AI input
collection are implemented and validated locally.

These results represent previously observed local
executions and are not live CI/CD status indicators.

The impact regression results represent separate
module executions, not a single complete suite run.

MCP browser results are based on Copilot-reported
tool execution and have not been independently
verified against raw tool logs.

Results may vary depending on application availability,
network conditions and dependency changes.

---

## 21. Playwright MCP Integration

### Overview

Model Context Protocol (MCP) enables compatible AI
clients to interact with external tools.

Playwright MCP provides browser interaction
capabilities to supported AI clients.

The project uses Playwright MCP during development
to inspect the application and support test design.

### Configuration

File:

```text
.vscode/mcp.json
```

```json
{
    "servers": {
        "playwright": {
            "type": "stdio",
            "command": "npx",
            "args": [
                "-y",
                "@playwright/mcp@0.0.88",
                "--headless",
                "--isolated"
            ]
        }
    }
}
```

### Configuration Parameters

| Parameter | Purpose |
|---|---|
| stdio | Communication between client and server |
| npx | Execute the MCP package |
| -y | Accept package execution confirmation |
| 0.0.88 | Pinned MCP package version |
| --headless | Configure headless browser execution |
| --isolated | Configure an isolated browser profile |

Version pinning reduces unexpected changes caused
by automatic package version updates.

### Verify MCP Version

```bash
npx -y @playwright/mcp@0.0.88 --version
```

Expected version:

```text
Version 0.0.88
```

### Validate MCP Configuration

```bash
node -e "JSON.parse(require('fs').readFileSync('.vscode/mcp.json','utf8')); console.log('MCP configuration JSON is valid');"
```

### Start MCP Server

In Visual Studio Code:

1. Open the project workspace.
2. Open the supported AI chat interface.
3. Initialize the chat session if required.
4. Open the Command Palette.
5. Search for `MCP: List Servers`.
6. Select the `playwright` server.
7. Start the server.
8. Approve trusted tool execution when prompted.

Command names and interface behavior may vary
depending on the VS Code version.

### Example Browser Inspection Prompt

```text
Use only the configured Playwright MCP server.

Navigate to https://automationexercise.com/.

Verify the homepage title.

Inspect the Products and Signup / Login links.

Capture an accessibility snapshot without saving
it to disk.

Report the exact tools used and verification results.

Do not modify project files or submit forms.

Close the browser after verification.
```

### Observed MCP Tools

| Tool | Purpose |
|---|---|
| playwright-browser_navigate | Navigate to a webpage |
| playwright-browser_snapshot | Inspect accessibility structure |
| playwright-browser_click | Interact with page elements |
| playwright-browser_evaluate | Inspect browser-side properties |
| playwright-browser_close | Close browser session |

Tool names are based on reported development
sessions and may vary by client or server version.

### MCP Verification Scenarios

| Scenario | Purpose |
|---|---|
| TC_MCP_001 | Homepage and login page inspection |
| TC_MCP_002 | Pinned MCP browser verification |

Observed development activities include:

- Homepage navigation
- Homepage title verification
- Navigation link inspection
- Login page inspection
- Accessibility snapshot analysis
- Locator identification
- Browser console issue investigation

Browser console errors were reported during
application navigation.

These observations do not establish that the
application is free from browser errors.

### Stop MCP Server

When AI-assisted browser inspection is complete:

1. Open the VS Code Command Palette.
2. Select `MCP: List Servers`.
3. Select `playwright`.
4. Stop the server.

The MCP server is not required during normal
Playwright Test execution.

---

## 22. AI-Assisted Test Development

### Development Workflow

```text
Application Inspection
        |
        v
Existing Coverage Analysis
        |
        v
AI-Generated Test Suggestions
        |
        v
Human Review
        |
        v
Page Object and Test Implementation
        |
        v
Individual Test Execution
        |
        v
Module Regression
        |
        v
Impact Regression
        |
        v
Full Suite Validation
```

### AI-Assisted Locator Identification

Playwright MCP was used to inspect the login page
and identify relevant element attributes.

| Element | Locator |
|---|---|
| Login email | [data-qa="login-email"] |
| Login password | [data-qa="login-password"] |
| Login button | [data-qa="login-button"] |

The identified attributes were compared with
existing Page Object Model locators.

Existing valid locators were retained.

AI-generated locator suggestions require review
because accessibility roles and accessible names
may not match every suggested locator.

### AI-Assisted Coverage Analysis

Existing login scenarios were reviewed to identify
potential coverage gaps.

Suggested areas included:

- Invalid email format
- Individual mandatory field validation
- Password masking
- Additional negative authentication scenarios

Not all suggestions have been implemented.

Undocumented input boundaries and duplicate
scenarios require further review before implementation.

### Implemented AI-Assisted Test Case

| Field | Details |
|---|---|
| Test Case ID | TC_LOGIN_005 |
| Module | Authentication |
| Scenario | Invalid email format |
| Test Type | Negative |
| Test Tags | Sanity, Regression, Negative |
| Implementation | Tests/login.spec.js |
| Execution Result | Passed |

The scenario validates:

- Invalid email input
- Browser email format validation
- Unauthenticated application state
- Login page availability
- Absence of an unexpected server credential error

The test validates browser and observable UI behavior.

It does not independently establish that no
authentication network request was submitted.

### Human Review and Quality Control

AI-generated suggestions are not automatically
accepted or committed.

Review activities include:

- Existing framework compatibility
- Locator correctness
- Reusable component usage
- Assertion correctness
- Duplicate test detection
- Test data safety
- Execution stability
- Regression impact analysis

The implemented test executes using standard
Playwright Test without requiring an AI API.

### Current AI Capability Boundary

| Capability | Status |
|---|---|
| AI-assisted browser inspection | Implemented |
| AI-assisted locator identification | Demonstrated |
| AI-assisted test coverage analysis | Demonstrated |
| AI-assisted test generation | Demonstrated |
| Human-reviewed test implementation | Implemented |
| Runtime AI API integration | Implemented and live-tested |
| Automated AI failure analysis | Implemented through optional CLI |
| AI-generated execution summaries | Failure-analysis summaries implemented |
| Automatic locator self-healing | Not implemented |
| Autonomous code modification | Not enabled |

The project provides AI-assisted development and
optional post-execution AI failure analysis rather
than autonomous AI-powered test execution.

---

## 23. Known Limitations

- The application is hosted externally.
- Application availability cannot be controlled.
- Advertisement behavior may change.
- Browser validation currently focuses on Chromium.
- Some utility scenarios use controlled mock responses.
- Contact and subscription tests primarily validate
  observable UI behavior.
- Failure classification is rule-based.
- Sensitive data masking is pattern-based.
- Some fallback console messages bypass structured logging.
- Allure audit and history utilities require further
  retry-aware and concurrent execution improvements.
- Historical trend validation is count-based.
- Updated history rollback behavior requires further testing.
- MCP browser results are based on AI-reported tool usage.
- Headless MCP execution was configured but not
  independently verified from browser runtime evidence.
- AI-generated suggestions may be incorrect or incomplete.
- AI tools may have usage limits or availability restrictions.
- AI analysis depends on external model availability,
  API quotas and valid credentials.
- AI confidence labels are model-generated assessments,
  not calibrated probabilities.
- AI suggestions do not establish confirmed root causes.
- Response validation checks structure and consistency,
  not the factual correctness of every generated statement.
- The current AI evidence contract supports up to
  35 unique failed test case IDs.
- Retry-aware AI evidence collection requires improvement.
- External AI consent is enforced by the CLI;
  direct internal service calls require trusted callers.
- No automatic locator self-healing is implemented.
- Actual HTML report visual inspection remains pending.
- The latest 35-test full-suite execution passed
  32 tests and failed 3 tests.
- HTTP 503 errors were observed in the failed tests.
- A successful 35/35 regression remains pending.
- Multiple-execution history trends require validation.
- Metadata validation verifies field presence,
  not the correctness of every metadata value.
- Attachment auditing and masking checks do not
  guarantee complete artifact sanitization.

---

## 24. Future Enhancements

### Completed Development Milestones

- [x] Playwright MCP configuration and integration
- [x] AI-assisted browser inspection
- [x] AI-assisted locator identification
- [x] AI-assisted test case generation
- [x] Human-reviewed AI-assisted test implementation
- [x] Exact test ID validation for current history scopes
- [x] Full-suite attachment audit validation
- [x] Utility unit test validation
- [x] Allure metadata presence validation
- [x] Allure history backup and restore validation
- [x] Local failure evidence preservation
- [x] Failure evidence Git exclusion verification
- [x] Gemini API integration
- [x] Sanitized AI evidence collection
- [x] AI request and response schema validation
- [x] Versioned AI failure analysis prompt
- [x] Optional AI failure analysis CLI
- [x] AI HTML and JSON report generation
- [x] AI unit test validation
- [x] Synthetic live AI analysis
- [x] Actual regression live AI analysis
- [x] Original regression evidence integrity verification
- [x] AI configuration template update

### Planned Enhancements

- [ ] Successful 35-test full regression
- [ ] Multiple-execution history trend validation
- [ ] History backup rollback testing
- [ ] AI-assisted locator improvement suggestions
- [ ] Enhanced AI-generated execution summaries
- [ ] Retry-aware AI evidence collection
- [ ] Automated AI-assisted test generation workflow
- [ ] Actual HTML report visual verification
- [ ] GitHub Actions CI/CD integration
- [ ] Jenkins pipeline integration
- [ ] Automated CI reporting quality gates
- [ ] Retry-aware Allure result validation
- [ ] Improved execution history management
- [ ] API automation coverage
- [ ] Cross-browser execution
- [ ] Jira integration
- [ ] Enhanced execution dashboards

Planned features are not represented as completed
implementations.

---

## 25. Author

**Raman Burla**

QA Engineer | Software Test Automation

Focus Areas:

- Functional Testing
- Web Automation
- Mobile Automation
- API Testing
- Test Framework Development
- AI-Assisted Quality Engineering

---

## 26. Disclaimer

This project is developed for software testing,
learning and professional portfolio purposes.

Automation Exercise is an external practice website.
This project is not affiliated with its owners.

Only synthetic test data should be used.

AI-generated suggestions must be reviewed before
implementation or execution.


---

## 27. Gemini AI Failure Analysis

### Overview

The framework provides optional post-execution AI
failure analysis using the Gemini API.

The AI service analyzes approved failure metadata
and generates investigation suggestions.

It does not execute the functional tests, change
their outcomes or automatically repair test scripts.

### AI Component Responsibilities

| Component | Responsibility |
|---|---|
| evidenceCollector.js | Collect failed Allure test results |
| evidenceSanitizer.js | Convert raw failures into approved metadata |
| environmentEvidenceCollector.js | Extract structured HTTP server error evidence |
| evidenceService.js | Combine sanitized and environment evidence |
| analysisEvidenceSchema.js | Validate outbound AI evidence |
| failureAnalysisPrompt.js | Define analysis instructions and response contract |
| geminiProvider.js | Communicate with the Gemini API |
| analysisResponseSchema.js | Validate generated AI responses |
| failureAnalyzer.js | Coordinate the analysis workflow |
| analysisReportGenerator.js | Generate standalone HTML and JSON reports |
| runAiAnalysis.js | Provide command-line execution and consent checks |
| aiConnectivityCheck.js | Verify live API connectivity |

### Local Configuration

Configure the following values in the ignored
local .env file:

```env
AI_ENABLED=false
AI_PROVIDER=gemini
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite
AI_REQUEST_TIMEOUT_MS=30000
```

Insert your own API key locally when required.

Never commit actual API credentials.

### AI Execution Workflow

1. Execute the Playwright test suite.
2. Preserve the relevant Allure execution results.
3. Review the sanitized evidence locally.
4. Approve external AI data submission.
5. Temporarily enable AI analysis.
6. Execute the AI analysis CLI.
7. Review the generated reports.
8. Restore the disabled AI configuration.

### Preview Sanitized Evidence

```bash
node -e "const {buildAnalysisEvidence}=require('./ai/services/evidenceService'); console.log(JSON.stringify(buildAnalysisEvidence('allure-results'),null,2))"
```

Review the output before external submission.

### Windows PowerShell Execution

After reviewing the evidence and approving the
external request:

```powershell
$env:AI_ENABLED = "true"

npm run ai:analyze -- --results allure-results --allow-external-ai

$LASTEXITCODE

Remove-Item Env:AI_ENABLED
```

The local .env configuration should retain
AI_ENABLED=false.

### CLI Exit Codes

| Exit Code | Meaning |
|---|---|
| 0 | Analysis completed or safely skipped |
| 1 | AI analysis failed |
| 2 | CLI, consent or execution setup error |

An AI analysis exit code of zero does not mean
that the underlying functional tests passed.

### AI Analysis Status

| Status | Meaning |
|---|---|
| COMPLETED | Valid AI analysis generated |
| SKIPPED | AI disabled or no failures available |
| FAILED | Analysis could not be completed |

### Approved Outbound Evidence

The AI evidence contract permits:

- Approved test case identifiers
- Module identifiers
- Failure status
- Execution duration
- Recognized failure classification signals
- HTTP server error status codes
- Timeout and assertion indicators
- Approved attachment availability names
- Structured environment error counts

Raw execution artifacts are not included in the
validated outbound evidence contract.

### AI Response Contract

The structured AI response includes:

- Test case ID
- Failure category
- Confidence level
- Evidence-based observations
- Probable cause
- Recommended investigation actions
- Investigation priority
- Analysis limitations

Response validation checks expected test case IDs,
required fields, allowed categories, summary counts
and supported schema versions.

### AI Failure Categories

| Category | Purpose |
|---|---|
| ENVIRONMENT | Application or environment issues |
| CONFIGURATION | Execution configuration issues |
| ADVERTISEMENT | Advertisement-related issues |
| NAVIGATION | Page navigation issues |
| TIMEOUT | Timeout-related failures |
| ASSERTION | Assertion-related failures |
| INTERRUPTED | Interrupted execution |
| UNKNOWN | Insufficient or unclassified evidence |

### AI Report Locations

```text
reports/ai-analysis/
    analysis-<timestamp>-<unique-id>/
        analysis-report.html
        analysis-report.json
```

Reports are generated in separate output directories.
The HTML report uses local embedded styling without
external scripts or assets.

### Actual Regression Analysis

Execution evidence collected on 23 December 2026
was analyzed through the live Gemini API.

Analysis date: 25 December 2026 (IST).

| Test Case ID | Observed HTTP Status | AI Category | AI Confidence |
|---|---:|---|---|
| TC_CHK_005 | 503 | ENVIRONMENT | HIGH |
| TC_CHK_006 | 503 | ENVIRONMENT | HIGH |
| TC_LOGIN_001 | 503 | ENVIRONMENT | HIGH |

| Metric | Result |
|---|---|
| Analysis status | COMPLETED |
| Collected failures | 3 |
| Analyzed failures | 3 |
| Analysis coverage | 100% |
| Analysis duration | 3221 ms |
| Investigation priority | HIGH for all three |
| CLI exit code | 0 |
| JSON parsing | Passed |
| HTML report generation | Passed |

The common HTTP 503 evidence suggests a possible
service availability or infrastructure issue.

The exact backend root cause has not been confirmed.

### Original Evidence Integrity

SHA256 file hashes and file paths were compared
before and after the live regression AI analysis.

| Metric | Result |
|---|---:|
| Original files before analysis | 163 |
| Original files after analysis | 163 |
| Detected differences | 0 |

This verifies that the preserved regression file
paths and contents were unchanged in that execution.

### AI Unit Test Execution

```bash
npm run test:ai
```

Latest observed result: 326 passed, 0 failed.

The AI unit tests use mocked API responses and
controlled fixtures to validate the implementation
without requiring live API calls.

### Privacy and Security

External AI analysis is optional and requires
explicit CLI consent.

Do not submit confidential application information,
real customer data, credentials or payment details.

Gemini free-tier data handling and usage limits
are subject to the provider's applicable terms.

Review the current provider terms before use:

https://ai.google.dev/gemini-api/terms

Generated AI reports and preserved evidence are
excluded from version control.

### AI Limitations

- AI analysis is advisory rather than definitive.
- HTTP 503 evidence does not confirm the exact root cause.
- Model confidence is not a measured accuracy score.
- AI output requires human review.
- API availability and free-tier quotas may change.
- Raw artifacts are not guaranteed to be sanitized.
- Schema validation does not guarantee factual accuracy.
- No autonomous code repair or locator self-healing.
- Normal functional test execution remains independent
  of the external AI service.
- A successful 35/35 functional regression remains pending.
