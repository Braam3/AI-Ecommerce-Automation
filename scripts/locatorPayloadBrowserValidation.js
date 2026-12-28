'use strict';

// ==========================================
// Locator Payload Browser Integration
// ==========================================
//
// Purpose:
// Validate the complete locator evidence
// pipeline using real Chromium failures.
//
// Coverage:
// - Missing locator
// - Strict mode violation
// - Hidden element
// - Disabled element
// - Sensitive data protection
// - Non-locator assertion exclusion
// - Unauthorized payload rejection
// - Maximum candidate boundary
//
// No external website or AI API required.
// ==========================================

const assert = require('node:assert/strict');

const {
    chromium,
    expect
} = require('@playwright/test');

const {
    classifyFailure
} = require('../utils/failureClassifier');

const {
    collectLocatorEvidence
} = require('../ai/collectors/locatorEvidenceCollector');

const {
    sanitizeLocatorEvidence
} = require('../ai/collectors/locatorEvidenceSanitizer');

const {
    validateLocatorEvidence,
    serializeLocatorEvidence,
    MAX_PAYLOAD_BYTES
} = require('../ai/schemas/locatorEvidenceSchema');


// ==========================================
// Configuration
// ==========================================

const ACTION_TIMEOUT_MS = 1000;

const TEST_CASE_ID = 'TC_LOGIN_001';

const DUMMY_PASSWORD =
    'DummyPrivatePassword123';

const DUMMY_TOKEN =
    'DummyPrivateAccessToken456';

const DUMMY_EMAIL =
    'private@example.com';


// ==========================================
// Controlled Browser Application
// ==========================================
//
// Synthetic HTML is used to avoid dependency
// on external application availability.
// ==========================================

const TEST_HTML = `
<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <title>Locator Payload Validation</title>
</head>

<body>

    <h1>Login Application</h1>

    <input
        id="email"
        type="email"
        data-qa="login-email"
        placeholder="Email Address"
    >

    <input
        id="password"
        type="password"
        data-qa="login-password"
    >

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
        style="display:none"
    >
        Hidden Button
    </button>

    <button
        id="disabled-button"
        disabled
    >
        Disabled Button
    </button>

    <input
        id="${DUMMY_TOKEN}"
        name="${DUMMY_EMAIL}"
        placeholder="${DUMMY_PASSWORD}"
        type="text"
    >

    <private-customer-component
        data-qa="private-customer-reference"
    >
        Private Customer Content
    </private-customer-component>

    <p id="status-message">
        Signup
    </p>

</body>

</html>
`;


// ==========================================
// Capture Real Playwright Failure
// ==========================================

async function captureFailure(operation) {

    let capturedError = null;

    try {

        await operation();

    } catch (error) {

        capturedError = error;

    }

    assert.ok(

        capturedError,

        'Expected browser operation to fail.'

    );

    return capturedError;

}


// ==========================================
// Create Playwright Test Metadata
// ==========================================
//
// The browser error is real.
//
// Test metadata is constructed locally
// for controlled integration validation.
// ==========================================

function createTestInfo(error) {

    return {

        title:
            `${TEST_CASE_ID} | Locator payload validation`,

        status: 'failed',

        expectedStatus: 'passed',

        errors: [error]

    };

}


// ==========================================
// Collect Real Browser Evidence
// ==========================================

async function collectFailureEvidence(
    page,
    error
) {

    const testInfo =
        createTestInfo(error);

    const primaryFailureType =
        classifyFailure(testInfo);

    return collectLocatorEvidence({

        page,

        testInfo,

        primaryFailureType

    });

}


// ==========================================
// Execute Complete Evidence Pipeline
// ==========================================

async function buildValidatedPayload(
    page,
    error
) {

    // Step 1: Detect failure and collect evidence.

    const localEvidence =
        await collectFailureEvidence(
            page,
            error
        );

    assert.equal(

        localEvidence.detection.isLocatorFailure,

        true

    );

    assert.equal(

        localEvidence.collectionStatus,

        'COLLECTED'

    );

    assert.ok(

        localEvidence.candidateCount > 0

    );

    assert.ok(

        localEvidence.candidateCount <= 30

    );

    // Step 2: Sanitize raw local metadata.

    const sanitized =
        sanitizeLocatorEvidence(localEvidence);

    // Step 3: Validate outbound schema.

    assert.equal(

        validateLocatorEvidence(sanitized),

        true

    );

    // Step 4: Serialize approved payload.

    const serialized =
        serializeLocatorEvidence(sanitized);

    // Step 5: Verify serialized data integrity.

    const parsed =
        JSON.parse(serialized);

    assert.deepEqual(

        parsed,

        sanitized

    );

    // Step 6: Verify payload size.

    const payloadBytes =
        Buffer.byteLength(
            serialized,
            'utf8'
        );

    assert.ok(payloadBytes > 0);

    assert.ok(

        payloadBytes <= MAX_PAYLOAD_BYTES

    );

    // Step 7: Verify candidate count consistency.

    assert.equal(

        parsed.candidateCount,

        localEvidence.candidateCount

    );

    assert.equal(

        parsed.candidates.length,

        parsed.candidateCount

    );

    return {

        localEvidence,

        sanitized,

        serialized,

        payloadBytes

    };

}


// ==========================================
// Verify Prohibited Raw Values
// ==========================================

function assertNoSensitiveValues(serialized) {

    const prohibitedValues = [

        DUMMY_PASSWORD,

        DUMMY_TOKEN,

        DUMMY_EMAIL,

        'old-login-button',

        'new-login-button',

        'login-email',

        'login-password',

        'private-customer-reference',

        'private-customer-component',

        'Private Customer Content',

        'Email Address'

    ];

    for (const value of prohibitedValues) {

        assert.equal(

            serialized.includes(value),

            false,

            'Prohibited raw value found in payload.'

        );

    }

}


// ==========================================
// Print Restricted Validation Summary
// ==========================================
//
// Never print raw evidence or credentials.
// ==========================================

function printPayloadSummary(result) {

    console.log(

        JSON.stringify({

            testCaseId:
                result.sanitized.testCaseId,

            failureType:
                result.sanitized.failureType,

            confidence:
                result.sanitized.confidence,

            collectionStatus:
                result.localEvidence.collectionStatus,

            candidateCount:
                result.sanitized.candidateCount,

            payloadBytes:
                result.payloadBytes,

            schemaValidation:
                'PASS',

            sensitiveDataCheck:
                'PASS'

        }, null, 2)

    );

}


// ==========================================
// Main Browser Validation
// ==========================================

async function runBrowserValidation() {

    let browser;

    let passed = 0;

    let failed = 0;

    const TOTAL_VALIDATIONS = 8;

    try {

        // Launch one lightweight browser.

        browser = await chromium.launch({

            headless: true

        });

        const context =
            await browser.newContext({

                viewport: {

                    width: 1280,

                    height: 720

                },

                serviceWorkers: 'block'

            });

        // Prevent external page requests.

        await context.route(

            '**/*',

            route => route.abort()

        );

        const page =
            await context.newPage();

        // Reset browser state before each test.

        async function resetPage(
            html = TEST_HTML
        ) {

            await page.setContent(html);

            await expect(

                page.getByRole('heading', {

                    name: 'Login Application',

                    exact: true

                })

            ).toBeVisible();

        }


        // ==================================
        // Reusable Validation Runner
        // ==================================

        async function runValidation(
            id,
            description,
            operation
        ) {

            console.log(

                `\n${id} | ${description}`

            );

            try {

                await operation();

                passed++;

                console.log(`[PASS] ${id}`);

            } catch {

                failed++;

                // Do not print raw error messages,
                // which may contain private metadata.

                console.error(

                    `[FAIL] ${id} | Validation assertion failed.`

                );

            }

        }


        // ==================================
        // TC_AI_LPB_001
        // Missing Locator
        // ==================================

        await runValidation(

            'TC_AI_LPB_001',

            'Validate missing locator evidence pipeline',

            async () => {

                await resetPage();

                const error =
                    await captureFailure(

                        () => page.locator(

                            '#old-login-button'

                        ).click({

                            timeout: ACTION_TIMEOUT_MS

                        })

                    );

                const result =
                    await buildValidatedPayload(
                        page,
                        error
                    );

                assert.ok(

                    [

                        'ELEMENT_NOT_FOUND',

                        'LOCATOR_TIMEOUT'

                    ].includes(

                        result.sanitized.failureType

                    )

                );

                // Confirm actual browser metadata
                // contains the replacement button.

                assert.ok(

                    result.localEvidence
                        .candidateElements.some(

                            candidate =>

                                candidate.attributes.id ===

                                'new-login-button'

                        )

                );

                assertNoSensitiveValues(
                    result.serialized
                );

                printPayloadSummary(result);

            }

        );


        // ==================================
        // TC_AI_LPB_002
        // Strict Mode Violation
        // ==================================

        await runValidation(

            'TC_AI_LPB_002',

            'Validate duplicate locator failure',

            async () => {

                await resetPage();

                const error =
                    await captureFailure(

                        () => page.locator(

                            '.duplicate-button'

                        ).click({

                            timeout: ACTION_TIMEOUT_MS

                        })

                    );

                const result =
                    await buildValidatedPayload(
                        page,
                        error
                    );

                assert.equal(

                    result.sanitized.failureType,

                    'STRICT_MODE_VIOLATION'

                );

                assertNoSensitiveValues(
                    result.serialized
                );

                printPayloadSummary(result);

            }

        );


        // ==================================
        // TC_AI_LPB_003
        // Hidden Element
        // ==================================

        await runValidation(

            'TC_AI_LPB_003',

            'Validate hidden element failure',

            async () => {

                await resetPage();

                const error =
                    await captureFailure(

                        () => page.locator(

                            '#hidden-button'

                        ).click({

                            timeout: ACTION_TIMEOUT_MS

                        })

                    );

                const result =
                    await buildValidatedPayload(
                        page,
                        error
                    );

                assert.equal(

                    result.sanitized.failureType,

                    'ELEMENT_NOT_VISIBLE'

                );

                const candidateIndex =
                    result.localEvidence
                        .candidateElements.findIndex(

                            candidate =>

                                candidate.attributes.id ===

                                'hidden-button'

                        );

                assert.ok(candidateIndex >= 0);

                assert.equal(

                    result.sanitized
                        .candidates[candidateIndex]
                        .visible,

                    false

                );

                assertNoSensitiveValues(
                    result.serialized
                );

                printPayloadSummary(result);

            }

        );


        // ==================================
        // TC_AI_LPB_004
        // Disabled Element
        // ==================================

        await runValidation(

            'TC_AI_LPB_004',

            'Validate disabled element failure',

            async () => {

                await resetPage();

                const error =
                    await captureFailure(

                        () => page.locator(

                            '#disabled-button'

                        ).click({

                            timeout: ACTION_TIMEOUT_MS

                        })

                    );

                const result =
                    await buildValidatedPayload(
                        page,
                        error
                    );

                assert.equal(

                    result.sanitized.failureType,

                    'ELEMENT_NOT_ENABLED'

                );

                const candidateIndex =
                    result.localEvidence
                        .candidateElements.findIndex(

                            candidate =>

                                candidate.attributes.id ===

                                'disabled-button'

                        );

                assert.ok(candidateIndex >= 0);

                assert.equal(

                    result.sanitized
                        .candidates[candidateIndex]
                        .enabled,

                    false

                );

                assertNoSensitiveValues(
                    result.serialized
                );

                printPayloadSummary(result);

            }

        );


        // ==================================
        // TC_AI_LPB_005
        // Sensitive Browser Data
        // ==================================

        await runValidation(

            'TC_AI_LPB_005',

            'Prevent sensitive browser data transmission',

            async () => {

                await resetPage();

                // Populate synthetic credentials.

                await page.locator('#email').fill(

                    DUMMY_EMAIL

                );

                await page.locator('#password').fill(

                    DUMMY_PASSWORD

                );

                // Confirm synthetic values exist
                // in the browser before collection.

                assert.equal(

                    await page.locator(
                        '#password'
                    ).inputValue(),

                    DUMMY_PASSWORD

                );

                assert.equal(

                    await page.locator(
                        '#email'
                    ).inputValue(),

                    DUMMY_EMAIL

                );

                const error =
                    await captureFailure(

                        () => page.locator(

                            '#missing-submit'

                        ).click({

                            timeout: ACTION_TIMEOUT_MS

                        })

                    );

                const result =
                    await buildValidatedPayload(
                        page,
                        error
                    );

                // Confirm arbitrary attribute data
                // actually reached local evidence.

                assert.ok(

                    result.localEvidence
                        .candidateElements.some(

                            candidate =>

                                candidate.attributes.id ===

                                DUMMY_TOKEN

                        )

                );

                // Ensure no raw values reach
                // the serialized outbound payload.

                assertNoSensitiveValues(
                    result.serialized
                );

                assert.equal(

                    result.serialized.includes(
                        'missing-submit'
                    ),

                    false

                );

                assert.ok(

                    result.sanitized.candidates.some(

                        candidate =>

                            candidate.elementCategory ===

                            'other'

                    )

                );

                printPayloadSummary(result);

            }

        );


        // ==================================
        // TC_AI_LPB_006
        // Non-Locator Assertion Failure
        // ==================================

        await runValidation(

            'TC_AI_LPB_006',

            'Exclude ordinary assertion mismatch',

            async () => {

                await resetPage();

                const error =
                    await captureFailure(

                        () => expect(

                            page.locator(
                                '#status-message'
                            )

                        ).toHaveText('Login', {

                            timeout: ACTION_TIMEOUT_MS

                        })

                    );

                const localEvidence =
                    await collectFailureEvidence(
                        page,
                        error
                    );

                assert.equal(

                    localEvidence.detection
                        .isLocatorFailure,

                    false

                );

                assert.equal(

                    localEvidence.collectionStatus,

                    'SKIPPED'

                );

                assert.equal(

                    localEvidence.candidateCount,

                    0

                );

                // Sanitizer must reject this evidence.

                assert.throws(

                    () => sanitizeLocatorEvidence(

                        localEvidence

                    ),

                    /Locator review is not required/

                );

                console.log(

                    'Non-locator assertion correctly excluded.'

                );

            }

        );


        // ==================================
        // TC_AI_LPB_007
        // Unauthorized Payload Modification
        // ==================================

        await runValidation(

            'TC_AI_LPB_007',

            'Reject tampered browser payload',

            async () => {

                await resetPage();

                const error =
                    await captureFailure(

                        () => page.locator(

                            '#missing-button'

                        ).click({

                            timeout: ACTION_TIMEOUT_MS

                        })

                    );

                const result =
                    await buildValidatedPayload(
                        page,
                        error
                    );

                // Inject unauthorized top-level data.

                const tamperedPayload =
                    structuredClone(

                        result.sanitized

                    );

                tamperedPayload.rawLocator =
                    DUMMY_TOKEN;

                assert.throws(

                    () => serializeLocatorEvidence(

                        tamperedPayload

                    ),

                    /Unexpected or missing object fields/

                );

                // Inject unauthorized candidate data.

                const tamperedCandidate =
                    structuredClone(

                        result.sanitized

                    );

                tamperedCandidate.candidates[0]
                    .rawAttributes = {

                        password: DUMMY_PASSWORD

                    };

                assert.throws(

                    () => serializeLocatorEvidence(

                        tamperedCandidate

                    ),

                    /Unexpected or missing object fields/

                );

                // Verify original payload remains valid.

                assert.equal(

                    validateLocatorEvidence(

                        result.sanitized

                    ),

                    true

                );

                assertNoSensitiveValues(
                    result.serialized
                );

                console.log(

                    'Unauthorized payload modifications rejected.'

                );

            }

        );


        // ==================================
        // TC_AI_LPB_008
        // Maximum Candidate Boundary
        // ==================================

        await runValidation(

            'TC_AI_LPB_008',

            'Validate maximum browser candidate limit',

            async () => {

                // Generate 45 actual browser elements.

                const buttons = Array.from(

                    { length: 45 },

                    (_, index) => `

                        <button
                            id="candidate-${index + 1}"
                            data-qa="button-${index + 1}"
                        >
                            Button ${index + 1}
                        </button>

                    `

                ).join('');

                await resetPage(`

                    <html>

                        <body>

                            <h1>Login Application</h1>

                            ${buttons}

                        </body>

                    </html>

                `);

                // Confirm browser contains 45 buttons.

                assert.equal(

                    await page.locator('button').count(),

                    45

                );

                const error =
                    await captureFailure(

                        () => page.locator(

                            '#nonexistent-button'

                        ).click({

                            timeout: ACTION_TIMEOUT_MS

                        })

                    );

                const result =
                    await buildValidatedPayload(
                        page,
                        error
                    );

                assert.equal(

                    result.localEvidence.candidateCount,

                    30

                );

                assert.equal(

                    result.sanitized.candidateCount,

                    30

                );

                assert.equal(

                    result.sanitized
                        .candidates[0].candidateId,

                    'CAND_001'

                );

                assert.equal(

                    result.sanitized
                        .candidates[29].candidateId,

                    'CAND_030'

                );

                const uniqueIds = new Set(

                    result.sanitized.candidates.map(

                        candidate =>

                            candidate.candidateId

                    )

                );

                assert.equal(uniqueIds.size, 30);

                assertNoSensitiveValues(
                    result.serialized
                );

                assert.equal(

                    result.serialized.includes(
                        'candidate-1'
                    ),

                    false

                );

                printPayloadSummary(result);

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

    const successful =

        passed === TOTAL_VALIDATIONS &&

        failed === 0;

    console.log(

        '\n=========================================='

    );

    console.log(

        'LOCATOR PAYLOAD BROWSER VALIDATION SUMMARY'

    );

    console.log(

        '=========================================='

    );

    console.log(

        `Total validations: ${TOTAL_VALIDATIONS}`

    );

    console.log(`Passed: ${passed}`);

    console.log(`Failed: ${failed}`);

    console.log('External website: NOT USED');

    console.log('External AI API: NOT USED');

    console.log(

        `Overall result: ${successful ? 'PASS' : 'FAIL'}`

    );

    process.exitCode =
        successful ? 0 : 1;

}


// ==========================================
// Execute Validation
// ==========================================

runBrowserValidation().catch(() => {

    console.error(

        'Fatal locator payload browser validation failure.'

    );

    process.exitCode = 1;

});