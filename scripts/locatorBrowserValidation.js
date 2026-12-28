
'use strict';

// ==========================================
// Locator Evidence Browser Validation
// ==========================================

const assert = require('node:assert/strict');

const {
    chromium,
    expect
} = require('@playwright/test');

const {
    collectLocatorEvidence
} = require('../ai/collectors/locatorEvidenceCollector');

const {
    classifyFailure
} = require('../utils/failureClassifier');


// ==========================================
// Controlled Local HTML Application
// ==========================================

const TEST_HTML = `
<!DOCTYPE html>
<html lang="en">
<head>
    <title>Locator Validation Application</title>
</head>
<body>

    <h1>Login Application</h1>

    <input
        id="email"
        type="email"
        data-qa="login-email"
        placeholder="Email Address"
    />

    <input
        id="password"
        type="password"
        data-qa="login-password"
    />

    <button
        id="new-login-button"
        data-qa="login-button"
        aria-label="Login"
    >
        Login
    </button>

    <button class="duplicate-button">
        Continue
    </button>

    <button class="duplicate-button">
        Continue
    </button>

    <button
        id="hidden-button"
        style="display: none"
    >
        Hidden Button
    </button>

    <button
        id="disabled-button"
        disabled
    >
        Disabled Button
    </button>

    <p id="status-message">
        Signup
    </p>

</body>
</html>
`;


// ==========================================
// Validation Configuration
// ==========================================

const ACTION_TIMEOUT_MS = 1000;

const DUMMY_PASSWORD = 'DummyPrivatePassword123';

const DUMMY_EMAIL = 'private@example.com';


// ==========================================
// Generate Actual Playwright Failure
// ==========================================

async function captureFailure(action) {

    let capturedError = null;

    try {

        await action();

    } catch (error) {

        capturedError = error;

    }

    assert.ok(
        capturedError,
        'Expected browser failure was not generated'
    );

    return capturedError;

}


// ==========================================
// Build Test Information
// ==========================================

function createTestInfo(testCaseId, error) {

    return {

        title: `${testCaseId} | Browser validation`,

        status: 'failed',

        expectedStatus: 'passed',

        errors: [error]

    };

}


// ==========================================
// Collect Actual Browser Failure Evidence
// ==========================================

async function collectFailure(
    page,
    testCaseId,
    action
) {

    const error = await captureFailure(action);

    const testInfo = createTestInfo(
        testCaseId,
        error
    );

    const primaryFailureType =
        classifyFailure(testInfo);

    const evidence = await collectLocatorEvidence({

        page,

        testInfo,

        primaryFailureType

    });

    return evidence;

}


// ==========================================
// Verify Locator Failure Evidence
// ==========================================

function assertCollectedEvidence(evidence) {

    assert.equal(
        evidence.detection.isLocatorFailure,
        true
    );

    assert.equal(
        evidence.collectionStatus,
        'COLLECTED'
    );

    assert.ok(
        evidence.candidateCount > 0
    );

    assert.ok(
        evidence.candidateCount <= 30
    );

}


// ==========================================
// Display Safe Validation Summary
// ==========================================

function printEvidenceSummary(evidence) {

    console.log(JSON.stringify({

        testCaseId: evidence.testCaseId,

        failureType:
            evidence.detection.failureType,

        confidence:
            evidence.detection.confidence,

        detectionReason:
            evidence.detection.reason,

        collectionStatus:
            evidence.collectionStatus,

        originalLocator:
            evidence.originalLocator,

        candidateCount:
            evidence.candidateCount,

        pageContext:
            evidence.pageContext

    }, null, 2));

}


// ==========================================
// Main Browser Validation Workflow
// ==========================================

async function runBrowserValidation() {

    let browser;

    let passed = 0;

    let failed = 0;

    let warnings = 0;

    try {

        browser = await chromium.launch({

            headless: true

        });

        const context = await browser.newContext({

            viewport: {
                width: 1280,
                height: 720
            }

        });

        // Prevent external network communication
        await context.route(
            '**/*',
            route => route.abort()
        );

        const page = await context.newPage();


        // ==================================
        // Reusable Validation Runner
        // ==================================

        async function runValidation(
            testCaseId,
            description,
            validation
        ) {

            console.log(
                `\n${testCaseId} | ${description}`
            );

            try {

                // Reset application before every scenario
                await page.setContent(TEST_HTML);

                const result = await validation();

                if (result === 'WARNING') {

                    warnings++;

                    console.log(
                        `[WARNING] ${testCaseId}`
                    );

                } else {

                    passed++;

                    console.log(
                        `[PASS] ${testCaseId}`
                    );

                }

            } catch (error) {

                failed++;

                console.error(
                    `[FAIL] ${testCaseId}`
                );

                console.error(
                    error.message
                );

            }

        }


        // ==================================
        // TC_AI_LBI_001
        // Missing Locator Failure
        // ==================================

        await runValidation(

            'TC_AI_LBI_001',

            'Verify missing locator failure',

            async () => {

                const evidence = await collectFailure(

                    page,

                    'TC_AI_LBI_001',

                    () => page
                        .locator('#old-login-button')
                        .click({
                            timeout: ACTION_TIMEOUT_MS
                        })

                );

                printEvidenceSummary(evidence);

                assertCollectedEvidence(evidence);

                assert.ok(
                    evidence.originalLocator
                        ?.includes('old-login-button')
                );

                assert.ok(

                    evidence.candidateElements.some(
                        element =>
                            element.attributes.dataQa ===
                            'login-button'
                    )

                );

            }

        );


        // ==================================
        // TC_AI_LBI_002
        // Strict Mode Violation
        // ==================================

        await runValidation(

            'TC_AI_LBI_002',

            'Verify strict mode violation',

            async () => {

                const evidence = await collectFailure(

                    page,

                    'TC_AI_LBI_002',

                    () => page
                        .locator('.duplicate-button')
                        .click({
                            timeout: ACTION_TIMEOUT_MS
                        })

                );

                printEvidenceSummary(evidence);

                assertCollectedEvidence(evidence);

                assert.equal(

                    evidence.detection.failureType,

                    'STRICT_MODE_VIOLATION'

                );

            }

        );


        // ==================================
        // TC_AI_LBI_003
        // Hidden Element Failure
        // ==================================

        await runValidation(

            'TC_AI_LBI_003',

            'Verify hidden element failure',

            async () => {

                const evidence = await collectFailure(

                    page,

                    'TC_AI_LBI_003',

                    () => page
                        .locator('#hidden-button')
                        .click({
                            timeout: ACTION_TIMEOUT_MS
                        })

                );

                printEvidenceSummary(evidence);

                assertCollectedEvidence(evidence);

                assert.equal(

                    evidence.detection.failureType,

                    'ELEMENT_NOT_VISIBLE'

                );

                const hiddenElement =
                    evidence.candidateElements.find(

                        element =>
                            element.attributes.id ===
                            'hidden-button'

                    );

                assert.ok(hiddenElement);

                assert.equal(
                    hiddenElement.visible,
                    false
                );

            }

        );


        // ==================================
        // TC_AI_LBI_004
        // Disabled Element Failure
        // ==================================

        await runValidation(

            'TC_AI_LBI_004',

            'Verify disabled element failure',

            async () => {

                const evidence = await collectFailure(

                    page,

                    'TC_AI_LBI_004',

                    () => page
                        .locator('#disabled-button')
                        .click({
                            timeout: ACTION_TIMEOUT_MS
                        })

                );

                printEvidenceSummary(evidence);

                assertCollectedEvidence(evidence);

                assert.equal(

                    evidence.detection.failureType,

                    'ELEMENT_NOT_ENABLED'

                );

                const disabledElement =
                    evidence.candidateElements.find(

                        element =>
                            element.attributes.id ===
                            'disabled-button'

                    );

                assert.ok(disabledElement);

                assert.equal(
                    disabledElement.enabled,
                    false
                );

            }

        );


        // ==================================
        // TC_AI_LBI_005
        // Sensitive Input Value Exclusion
        // ==================================

        await runValidation(

            'TC_AI_LBI_005',

            'Verify sensitive input value exclusion',

            async () => {

                await page
                    .locator('#email')
                    .fill(DUMMY_EMAIL);

                await page
                    .locator('#password')
                    .fill(DUMMY_PASSWORD);

                const evidence = await collectFailure(

                    page,

                    'TC_AI_LBI_005',

                    () => page
                        .locator('#missing-submit')
                        .click({
                            timeout: ACTION_TIMEOUT_MS
                        })

                );

                assertCollectedEvidence(evidence);

                const serialized =
                    JSON.stringify(evidence);

                assert.equal(

                    serialized.includes(DUMMY_EMAIL),

                    false

                );

                assert.equal(

                    serialized.includes(DUMMY_PASSWORD),

                    false

                );

                console.log(
                    'Sensitive input values excluded'
                );

            }

        );


        // ==================================
        // TC_AI_LBI_006
        // Content Assertion False Positive
        // ==================================

        await runValidation(

            'TC_AI_LBI_006',

            'Verify content assertion classification',

            async () => {

                const evidence = await collectFailure(

                    page,

                    'TC_AI_LBI_006',

                    () => expect(

                        page.locator('#status-message')

                    ).toHaveText('Login', {

                        timeout: ACTION_TIMEOUT_MS

                    })

                );

                printEvidenceSummary(evidence);

                // The locator exists and is correct.
                // Only the expected content is incorrect.
                if (evidence.detection.isLocatorFailure) {

                    console.log(
                        'Known limitation: content assertion ' +
                        'incorrectly classified as locator failure.'
                    );

                    return 'WARNING';

                }

                assert.equal(

                    evidence.collectionStatus,

                    'SKIPPED'

                );

            }

        );

    } finally {

        if (browser) {

            await browser.close();

        }

    }


    // ======================================
    // Final Validation Summary
    // ======================================

    console.log(
        '\n=========================================='
    );

    console.log(
        'LOCATOR BROWSER VALIDATION SUMMARY'
    );

    console.log(
        '=========================================='
    );

    console.log(
        `Total scenarios : ${passed + failed + warnings}`
    );

    console.log(
        `Passed          : ${passed}`
    );

    console.log(
        `Failed          : ${failed}`
    );

    console.log(
        `Warnings        : ${warnings}`
    );

    console.log(
        'External AI API : NOT USED'
    );

    console.log(
        'External website: NOT USED'
    );

    const validationPassed =
        failed === 0 && warnings === 0;

    console.log(

        `Overall status  : ${
            validationPassed ? 'PASS' : 'FAIL'
        }`

    );

    process.exitCode =
        validationPassed ? 0 : 1;

}


// ==========================================
// Execute Browser Validation
// ==========================================

runBrowserValidation().catch(error => {

    console.error(
        '[FATAL] Browser validation failed'
    );

    console.error(error.message);

    process.exitCode = 1;

});
