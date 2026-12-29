
'use strict';

// ==========================================
// Locator Suggestion Browser Validation
// ==========================================
// Real Chromium browser.
// Real DOM evidence collection.
// Mock Gemini API communication.
// No external website access.
// No real API credentials.
// ==========================================

const assert = require('node:assert/strict');

const {
    chromium
} = require('@playwright/test');

const {
    collectCandidateElements
} = require('../ai/collectors/locatorEvidenceCollector');

const {
    createGeminiProvider
} = require('../ai/providers/geminiProvider');

const {
    createLocatorValidationContext
} = require('../ai/services/locatorSuggestionValidator');


// ==========================================
// Synthetic Local HTML
// ==========================================

const TEST_HTML = `

<!DOCTYPE html>

<html lang="en">

<head>

    <meta charset="UTF-8">

    <title>Locator Validation Fixture</title>

</head>

<body>

    <input

        id="login-button"

        data-qa="login-submit"

        data-testid="login-testid"

        aria-label="Login"

        name="login"

        placeholder="Enter login"

        type="text"

    />

    <button id="other-button">

        Another action

    </button>

</body>

</html>

`;


// ==========================================
// Collect Actual Browser Candidate Evidence
// ==========================================

async function createEvidence(

    page,

    originalLocator = "locator('#login-button')"

) {

    const candidateElements =
        await collectCandidateElements(page);

    assert.ok(

        Array.isArray(candidateElements)

    );

    return {

        collectorVersion: '1.0.0',

        testCaseId: 'TC_LOGIN_001',

        status: 'failed',

        originalLocator,

        collectionStatus: 'COLLECTED',

        detection: {

            detectorVersion: '1.0.0',

            isLocatorFailure: true,

            requiresLocatorReview: true,

            failureType: 'LOCATOR_TIMEOUT',

            confidence: 'MEDIUM'

        },

        candidateCount: candidateElements.length,

        candidateElements

    };

}


// ==========================================
// Create Restricted AI Response
// ==========================================

function createAiResponse(

    candidateId,

    strategy,

    abstain = false

) {

    return {

        schemaVersion: '1.0.0',

        promptVersion: '1.0.0',

        testCaseId: 'TC_LOGIN_001',

        decision: abstain ? 'ABSTAIN' : 'SUGGEST',

        candidateId: abstain ? null : candidateId,

        strategy: abstain ? null : strategy,

        reason:

            abstain

                ? 'INSUFFICIENT_EVIDENCE'

                : 'PREFERRED_STABLE_STRATEGY',

        requiresBrowserValidation: !abstain,

        requiresHumanApproval: !abstain

    };

}


// ==========================================
// Create Mock Gemini Provider
// ==========================================

function createMockProvider(response) {

    let requestCount = 0;

    const provider = createGeminiProvider({

        env: {

            AI_ENABLED: 'true',

            AI_PROVIDER: 'gemini',

            GEMINI_API_KEY: 'synthetic-test-key',

            GEMINI_MODEL: 'gemini-3.5-flash-lite',

            AI_REQUEST_TIMEOUT_MS: '30000'

        },

        fetchImpl: async () => {

            requestCount++;

            return new Response(

                JSON.stringify({

                    candidates: [

                        {

                            finishReason: 'STOP',

                            content: {

                                parts: [

                                    {

                                        text:
                                            JSON.stringify(
                                                response
                                            )

                                    }

                                ]

                            }

                        }

                    ]

                }),

                {

                    status: 200,

                    headers: {

                        'Content-Type':
                            'application/json'

                    }

                }

            );

        }

    });

    return {

        provider,

        getRequestCount: () => requestCount

    };

}


// ==========================================
// Complete Browser Validation Workflow
// ==========================================

async function runValidation(page, {

    originalLocator = "locator('#login-button')",

    strategy = 'DATA_QA',

    mutate = null,

    abstain = false,

    expectProviderSkip = false

} = {}) {

    const evidence = await createEvidence(
        page,
        originalLocator
    );

    // Snapshot must be created before the
    // mocked Gemini communication.

    const context = createLocatorValidationContext(
        page,
        evidence
    );

    try {

        const selectedCandidate =
            context.payload.candidates.find(

                candidate =>
                    candidate.exactMatchStrategies.length > 0

            );

        if (!expectProviderSkip) {

            assert.ok(

                selectedCandidate,

                'Expected locally authorized candidate'

            );

        }

        const response = createAiResponse(

            selectedCandidate?.candidateId || 'CAND_001',

            strategy,

            abstain

        );

        const {

            provider,

            getRequestCount

        } = createMockProvider(response);

        const providerResult =
            await provider.suggestLocator(

                context.payload,

                {

                    allowExternalAI: true

                }

            );

        if (expectProviderSkip) {

            assert.equal(
                providerResult.skipped,
                true
            );

            assert.equal(getRequestCount(), 0);

            return {

                status: 'SKIPPED',

                reason: providerResult.reason

            };

        }

        assert.equal(
            providerResult.skipped,
            false
        );

        assert.equal(getRequestCount(), 1);

        // Deliberately change the synthetic DOM
        // after evidence collection to verify
        // that stale suggestions are rejected.

        if (mutate) {

            await mutate(page);

        }

        const result =
            await context.validateSuggestion(
                providerResult.suggestion
            );

        return result;

    } finally {

        context.dispose();

    }

}


// ==========================================
// Browser Result Assertions
// ==========================================

function assertValidated(result) {

    assert.equal(result.status, 'VALIDATED');

    assert.equal(

        result.reason,

        'VALIDATION_SUCCESSFUL'

    );

    assert.equal(

        result.requiresHumanApproval,

        true

    );

}


function assertRejected(result, expectedReason) {

    assert.equal(result.status, 'REJECTED');

    assert.equal(

        result.reason,

        expectedReason

    );

}


// ==========================================
// Browser Validation Scenarios
// ==========================================

const scenarios = [

    {

        id: 'TC_AI_LSB_001',

        name: 'Validate actual DOM target identity',

        async run(page) {

            await page.evaluate(() => {

                window.syntheticClickCount = 0;

                document.addEventListener(
                    'click',
                    () => window.syntheticClickCount++
                );

            });

            const result = await runValidation(page);

            assertValidated(result);

            const clicks = await page.evaluate(
                () => window.syntheticClickCount
            );

            // Validation must never click elements.

            assert.equal(clicks, 0);

            return result;

        }

    },

    {

        id: 'TC_AI_LSB_002',

        name: 'Validate all six approved locator strategies',

        async run(page) {

            const strategies = [

                'DATA_TEST_ID',

                'DATA_QA',

                'CSS_ID',

                'ARIA_LABEL',

                'CSS_NAME',

                'PLACEHOLDER'

            ];

            for (const strategy of strategies) {

                const originalLocator =

                    strategy === 'CSS_ID'

                        ? "getByTestId('login-testid')"

                        : "locator('#login-button')";

                const result = await runValidation(

                    page,

                    {

                        originalLocator,

                        strategy

                    }

                );

                assertValidated(result);

            }

            return {
                validatedStrategies: strategies.length
            };

        }

    },

    {

        id: 'TC_AI_LSB_003',

        name: 'Validate safe escaping in actual Chromium',

        async run(page) {

            await page.evaluate(() => {

                document

                    .getElementById('login-button')

                    .setAttribute(

                        'data-qa',

                        'login"] >> css=body'

                    );

            });

            const result = await runValidation(page);

            assertValidated(result);

            return result;

        }

    },

    {

        id: 'TC_AI_LSB_004',

        name: 'Reject missing alternative locator',

        async run(page) {

            const result = await runValidation(page, {

                mutate: async browserPage => {

                    await browserPage.evaluate(() => {

                        document

                            .getElementById('login-button')

                            .removeAttribute('data-qa');

                    });

                }

            });

            assertRejected(
                result,
                'TARGET_NOT_FOUND'
            );

            return result;

        }

    },

    {

        id: 'TC_AI_LSB_005',

        name: 'Reject duplicate alternative locator',

        async run(page) {

            const result = await runValidation(page, {

                mutate: async browserPage => {

                    await browserPage.evaluate(() => {

                        document

                            .getElementById('other-button')

                            .setAttribute(

                                'data-qa',

                                'login-submit'

                            );

                    });

                }

            });

            assertRejected(
                result,
                'TARGET_NOT_UNIQUE'
            );

            return result;

        }

    },

    {

        id: 'TC_AI_LSB_006',

        name: 'Reject unique locator pointing to wrong element',

        async run(page) {

            const result = await runValidation(page, {

                mutate: async browserPage => {

                    await browserPage.evaluate(() => {

                        document

                            .getElementById('login-button')

                            .removeAttribute('data-qa');

                        document

                            .getElementById('other-button')

                            .setAttribute(

                                'data-qa',

                                'login-submit'

                            );

                    });

                }

            });

            assertRejected(
                result,
                'TARGET_IDENTITY_MISMATCH'
            );

            return result;

        }

    },

    {

        id: 'TC_AI_LSB_007',

        name: 'Reject hidden target',

        async run(page) {

            const result = await runValidation(page, {

                mutate: async browserPage => {

                    await browserPage.evaluate(() => {

                        document

                            .getElementById('login-button')

                            .style.display = 'none';

                    });

                }

            });

            assertRejected(
                result,
                'TARGET_NOT_VISIBLE'
            );

            return result;

        }

    },

    {

        id: 'TC_AI_LSB_008',

        name: 'Reject disabled target',

        async run(page) {

            const result = await runValidation(page, {

                mutate: async browserPage => {

                    await browserPage.evaluate(() => {

                        document

                            .getElementById('login-button')

                            .disabled = true;

                    });

                }

            });

            assertRejected(
                result,
                'TARGET_NOT_ENABLED'
            );

            return result;

        }

    },

    {

        id: 'TC_AI_LSB_009',

        name: 'Reject missing original identity anchor',

        async run(page) {

            const result = await runValidation(page, {

                mutate: async browserPage => {

                    await browserPage.evaluate(() => {

                        document

                            .getElementById('login-button')

                            .removeAttribute('id');

                    });

                }

            });

            assertRejected(
                result,
                'IDENTITY_ANCHOR_NOT_UNIQUE'
            );

            return result;

        }

    },

    {

        id: 'TC_AI_LSB_010',

        name: 'Reject changed browser page context',

        async run(page) {

            const result = await runValidation(page, {

                mutate: async browserPage => {

                    await browserPage.goto(

                        'data:text/html,<h1>New document</h1>'

                    );

                }

            });

            assertRejected(
                result,
                'PAGE_CONTEXT_CHANGED'
            );

            return result;

        }

    },

    {

        id: 'TC_AI_LSB_011',

        name: 'Handle valid AI abstention',

        async run(page) {

            const result = await runValidation(page, {

                abstain: true

            });

            assert.equal(
                result.status,
                'SKIPPED'
            );

            assert.equal(
                result.reason,
                'AI_ABSTAINED'
            );

            return result;

        }

    },

    {

        id: 'TC_AI_LSB_012',

        name: 'Abstain when original target cannot be identified',

        async run(page) {

            const result = await runValidation(page, {

                originalLocator:
                    "locator('#permanently-missing-id')",

                expectProviderSkip: true

            });

            assert.equal(
                result.status,
                'SKIPPED'
            );

            assert.equal(

                result.reason,

                'INSUFFICIENT_TARGET_EVIDENCE'

            );

            return result;

        }

    }

];


// ==========================================
// Main Browser Validation Runner
// ==========================================

async function main() {

    let browser;

    let passed = 0;

    let failed = 0;

    try {

        browser = await chromium.launch({

            headless: true

        });

        for (const scenario of scenarios) {

            let browserContext;

            console.log(

                `\n${scenario.id} | ${scenario.name}`

            );

            try {

                browserContext =
                    await browser.newContext({

                        serviceWorkers: 'block'

                    });

                // Prevent network requests to
                // external websites.

                await browserContext.route(

                    '**/*',

                    route => route.abort()

                );

                const page =
                    await browserContext.newPage();

                await page.setContent(TEST_HTML);

                const result =
                    await scenario.run(page);

                console.log(

                    JSON.stringify(result, null, 2)

                );

                console.log(`[PASS] ${scenario.id}`);

                passed++;

            } catch (error) {

                console.error(

                    `[FAIL] ${scenario.id}: ${error.message}`

                );

                failed++;

            } finally {

                if (browserContext) {

                    await browserContext.close();

                }

            }

        }

    } finally {

        if (browser) {

            await browser.close();

        }

    }

    console.log('\n==========================================');

    console.log('LOCATOR SUGGESTION BROWSER VALIDATION');

    console.log('==========================================');

    console.log('Total scenarios:', scenarios.length);

    console.log('Passed:', passed);

    console.log('Failed:', failed);

    console.log('External AI API: NOT USED');

    console.log('External website: NOT USED');

    console.log(

        'Overall result:',

        failed === 0 ? 'PASS' : 'FAIL'

    );

    console.log('==========================================');

    if (failed > 0) {

        process.exitCode = 1;

    }

}

if (require.main === module) {

    main().catch(error => {

        console.error(
            'Browser validation runner failed:',
            error.message
        );

        process.exitCode = 1;

    });

}

module.exports = {

    TEST_HTML,

    runValidation

};