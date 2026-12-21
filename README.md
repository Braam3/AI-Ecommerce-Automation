# AI-Ecommerce-Automation

![Playwright](https://img.shields.io/badge/Playwright-Automation-2EAD33)
![JavaScript](https://img.shields.io/badge/JavaScript-ES6-F7DF1E)
![Node.js](https://img.shields.io/badge/Node.js-24-339933)
![Allure](https://img.shields.io/badge/Reporting-Allure-orange)
![Architecture](https://img.shields.io/badge/Architecture-POM-blue)
![Version](https://img.shields.io/badge/Version-1.0.0-blue)

## 1. Project Overview

An end-to-end e-commerce test automation framework built
using Playwright and JavaScript.

The framework focuses on maintainability, reusable
components, dynamic test data, execution stability,
structured logging, failure classification, sensitive
data masking and detailed test reporting.

The project is designed to support future AI-assisted
testing and CI/CD integration.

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
| GitHub | Source code management |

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
- Automated test account cleanup
- Utility unit testing
- Controlled diagnostic failure validation

---

## 4. Framework Architecture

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

The framework separates test scenarios, page interactions,
business workflows, test data and reporting responsibilities
to improve maintainability and reusability.

---

## 5. Project Structure

```text
AI-Ecommerce-Automation/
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
|-- .env.example
|-- .gitignore
|-- .gitattributes
|-- package.json
|-- package-lock.json
|-- playwright.config.js
|-- playwright.diagnostic.config.js
|-- README.md
```

Generated execution artifacts and installed dependencies
are excluded from version control.

---

## 6. Test Coverage

### Functional and Utility Automation

| Module | Test Cases |
|---|---:|
| Homepage | 1 |
| User Registration | 2 |
| Login and Logout | 4 |
| Product Management | 5 |
| Shopping Cart | 5 |
| Checkout and Payment | 6 |
| Contact Us | 4 |
| Subscription | 3 |
| Advertisement Handling | 2 |
| Environment Monitoring | 1 |
| Account Cleanup | 1 |
| Total | 34 |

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

### Overall Test Inventory

| Test Category | Count |
|---|---:|
| Functional and Utility Automation | 34 |
| Utility Unit Tests | 33 |
| Intentional Diagnostic Failures | 3 |
| Total Test Inventory | 70 |

Diagnostic tests intentionally fail to validate failure
classification, reporting and evidence collection.

They are executed separately from the normal test suite.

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

---

## 8. Prerequisites

Install the following tools before running the framework:

- Node.js 24.x (validated local runtime)
- NPM
- Git
- Java JDK 21 (validated for Allure CLI)
- Visual Studio Code (recommended)

Verify the installation:

```bash
node --version
npm --version
git --version
java -version
```

---

## 9. Installation and Setup

Clone this repository using its GitHub clone URL.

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
```

| Variable | Description |
|---|---|
| BASE_URL | Application URL |
| BROWSER | Browser selection |
| HEADLESS | Headless execution setting |
| TIMEOUT | Action and navigation timeout |
| AD_MODE | Default advertisement handling mode |

Chromium and single-worker execution are the validated
local execution configuration.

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

### Execute a Specific Test Case

```bash
npx playwright test --grep TC_LOGIN_001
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

Run after a clean execution of all 34 normal tests:

```bash
npm run audit:allure -- regression
```

### Diagnostic Validation

```bash
npm run audit:allure -- diagnostic
```

The audit checks selected attachment availability,
log structure, failure classification, environment
error evidence and recognized sensitive data patterns.

The current audit implementation is designed for
single-attempt local execution results.

---

## 17. Allure History Management

The framework supports local history management
for separate reporting scopes:

- homepage
- full-suite
- diagnostic

### Full Suite History Workflow

```bash
npm run report:allure:clean
npm test
npm run history:restore -- full-suite
npm run report:allure:generate
npm run history:backup -- full-suite
npm run history:status -- full-suite
```

Run each command sequentially and verify its result
before continuing.

The history manager preserves previous Allure trend
data between local executions.

Homepage and full-suite reports share output locations,
so reporting scopes must be managed separately.

The current implementation does not provide
concurrent execution safety or atomic history backups.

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

Raw screenshots, videos, traces and downloaded
documents are not guaranteed to be sanitized.

Review execution artifacts before sharing or
publishing them.

---

## 20. Local Validation Results

Recorded local validation baseline:

| Validation | Result |
|---|---|
| Complete Playwright suite | 34/34 passed |
| Utility unit tests | 33/33 passed |
| Controlled diagnostic tests | 3 expected failures |
| NPM vulnerability audit | 0 reported vulnerabilities |
| Playwright test discovery | 34 tests in 11 files |

These results represent previously observed local
executions and are not live CI/CD status indicators.

Results may vary depending on application availability,
network conditions and dependency changes.

---

## 21. Known Limitations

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

---

## 22. Future Enhancements

- [ ] GitHub Actions CI/CD integration
- [ ] Jenkins pipeline integration
- [ ] Automated reporting quality gates
- [ ] Retry-aware Allure result validation
- [ ] Improved execution history management
- [ ] AI-assisted test failure analysis
- [ ] AI-assisted test case generation
- [ ] Playwright MCP integration
- [ ] AI API integration
- [ ] API automation coverage
- [ ] Cross-browser execution
- [ ] Jira integration
- [ ] Enhanced execution dashboards

These features are planned enhancements and are not
represented as completed implementations.

---

## 23. Author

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

## 24. Disclaimer

This project is developed for software testing,
learning and professional portfolio purposes.

Automation Exercise is an external practice website.
This project is not affiliated with its owners.

Only synthetic test data should be used.