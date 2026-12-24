
/**
 * Gemini Prompt Integration Tests
 *
 * Verifies integration between:
 *
 * - Dedicated failure analysis prompt
 * - Outbound evidence schema
 * - Gemini request body builder
 * - Gemini provider
 * - AI response schema
 *
 * All API requests are mocked.
 * No actual API credentials are required.
 */

const { test } = require('node:test');
const assert = require('node:assert/strict');

const {
    GeminiProviderError,
    buildGeminiRequestBody,
    createGeminiProvider
} = require('../ai/providers/geminiProvider');

const {
    PROMPT_VERSION,
    RESPONSE_SCHEMA_VERSION,
    FAILURE_CATEGORIES,
    buildFailureAnalysisPrompt
} = require('../ai/prompts/failureAnalysisPrompt');

const {
    parseAnalysisResponse,
    AnalysisResponseValidationError
} = require('../ai/schemas/analysisResponseSchema');


// ========================================
// REUSABLE SYNTHETIC TEST DATA
// ========================================

function createEnv() {

    return {

        AI_ENABLED: 'true',

        AI_PROVIDER: 'gemini',

        GEMINI_API_KEY: 'synthetic-test-key',

        GEMINI_MODEL: 'gemini-3.5-flash-lite',

        AI_REQUEST_TIMEOUT_MS: '30000'
    };
}


// Create synthetic failure evidence
function createEvidence(
    ids = ['TC_LOGIN_001']
) {

    return {

        schemaVersion: '1.1.0',

        generatedAt: '2026-12-23T10:00:00.000Z',

        summary: {

            collectedFailures: ids.length,

            failed: ids.length,

            broken: 0,

            withEnvironmentEvidence: ids.length,

            totalEnvironmentErrors: ids.length
        },

        failures: ids.map(testCaseId => ({

            testCaseId,

            module: 'LOGIN',

            status: 'failed',

            durationMs: 1500,

            failureSignals: {

                classifications: [
                    'ENVIRONMENT_FAILURE'
                ],

                httpStatusHints: [503],

                timeoutMentioned: false,

                assertionMentioned: false
            },

            availableEvidence: [
                'Environment Errors'
            ],

            environmentEvidence: {

                evidenceAvailable: true,

                errorCount: 1,

                httpStatuses: [503]
            }
        }))
    };
}


// Create synthetic structured AI response
function createAnalysisResponse(
    ids = ['TC_LOGIN_001']
) {

    const categoryCounts = Object.fromEntries(

        FAILURE_CATEGORIES.map(
            category => [category, 0]
        )
    );

    categoryCounts.ENVIRONMENT = ids.length;

    return {

        schemaVersion: RESPONSE_SCHEMA_VERSION,

        promptVersion: PROMPT_VERSION,

        summary: {

            totalAnalyzed: ids.length,

            categoryCounts,

            overallAssessment:
                'Recorded environment errors require investigation.'
        },

        analyses: ids.map(testCaseId => ({

            testCaseId,

            category: 'ENVIRONMENT',

            confidence: 'MEDIUM',

            observations: [
                'Structured evidence contains HTTP 503.'
            ],

            probableCause:
                'Service unavailability may have contributed to the failure.',

            recommendedActions: [
                'Review application service health.',
                'Inspect relevant execution artifacts.'
            ],

            investigationPriority: 'HIGH',

            limitations: [
                'The exact backend root cause is not confirmed.'
            ]
        }))
    };
}


// Create mock Gemini HTTP response
function createMockResponse(
    analysisResponse = createAnalysisResponse()
) {

    return new Response(

        JSON.stringify({

            candidates: [

                {
                    finishReason: 'STOP',

                    content: {

                        parts: [
                            {
                                text: JSON.stringify(
                                    analysisResponse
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
                'Content-Type': 'application/json'
            }
        }
    );
}


// Verify controlled provider errors
function hasProviderError(code) {

    return error => (

        error instanceof GeminiProviderError &&

        error.code === code
    );
}


// ========================================
// REQUEST BODY INTEGRATION TESTS
// ========================================

test('TC_AI_INT_001 | Build valid Gemini request body', () => {

    const body = buildGeminiRequestBody(
        createEvidence()
    );

    assert.deepEqual(

        Object.keys(body).sort(),

        [
            'systemInstruction',
            'contents',
            'generationConfig'
        ].sort()
    );

    assert.equal(
        body.systemInstruction.parts.length,
        1
    );

    assert.equal(body.contents.length, 1);
});


test('TC_AI_INT_002 | Use dedicated failure analysis prompt', () => {

    const body = buildGeminiRequestBody(
        createEvidence()
    );

    assert.equal(

        body.systemInstruction.parts[0].text,

        buildFailureAnalysisPrompt()
    );
});


test('TC_AI_INT_003 | Include correct prompt and schema versions', () => {

    const body = buildGeminiRequestBody(
        createEvidence()
    );

    const prompt =
        body.systemInstruction.parts[0].text;

    assert.ok(

        prompt.includes(
            `Set promptVersion to "${PROMPT_VERSION}".`
        )
    );

    assert.ok(

        prompt.includes(
            `Set schemaVersion to "${RESPONSE_SCHEMA_VERSION}".`
        )
    );
});


test('TC_AI_INT_004 | Preserve validated outbound evidence', () => {

    const evidence = createEvidence();

    const body = buildGeminiRequestBody(
        evidence
    );

    const outboundEvidence = JSON.parse(
        body.contents[0].parts[0].text
    );

    assert.deepEqual(
        outboundEvidence,
        evidence
    );
});


test('TC_AI_INT_005 | Separate instructions from evidence', () => {

    const body = buildGeminiRequestBody(
        createEvidence()
    );

    assert.equal(
        body.contents[0].role,
        'user'
    );

    assert.equal(
        body.contents[0].parts.length,
        1
    );

    assert.ok(

        body.systemInstruction.parts[0].text
            .includes('EVIDENCE RULES:')
    );

    assert.ok(

        !body.contents[0].parts[0].text
            .includes('EVIDENCE RULES:')
    );
});


test('TC_AI_INT_006 | Configure JSON response generation', () => {

    const body = buildGeminiRequestBody(
        createEvidence()
    );

    assert.deepEqual(

        body.generationConfig,

        {
            temperature: 0,

            maxOutputTokens: 8192,

            responseMimeType: 'application/json'
        }
    );
});


test('TC_AI_INT_007 | Preserve multiple failure entries', () => {

    const ids = [
        'TC_LOGIN_001',
        'TC_LOGIN_002',
        'TC_LOGIN_003'
    ];

    const body = buildGeminiRequestBody(
        createEvidence(ids)
    );

    const evidence = JSON.parse(
        body.contents[0].parts[0].text
    );

    assert.deepEqual(

        evidence.failures.map(
            failure => failure.testCaseId
        ),

        ids
    );

    assert.equal(
        evidence.summary.collectedFailures,
        3
    );
});


test('TC_AI_INT_008 | Preserve zero failure evidence', () => {

    const body = buildGeminiRequestBody(
        createEvidence([])
    );

    const evidence = JSON.parse(
        body.contents[0].parts[0].text
    );

    assert.deepEqual(
        evidence.failures,
        []
    );

    assert.equal(
        evidence.summary.collectedFailures,
        0
    );
});


test('TC_AI_INT_009 | Generate deterministic request body', () => {

    const evidence = createEvidence();

    const firstBody =
        buildGeminiRequestBody(evidence);

    const secondBody =
        buildGeminiRequestBody(evidence);

    assert.deepEqual(
        firstBody,
        secondBody
    );
});


test('TC_AI_INT_010 | Preserve original evidence object', () => {

    const evidence = createEvidence();

    const originalEvidence =
        structuredClone(evidence);

    buildGeminiRequestBody(evidence);

    assert.deepEqual(
        evidence,
        originalEvidence
    );
});


// ========================================
// SECURITY AND NEGATIVE TESTS
// ========================================

test('TC_AI_INT_011 | Reject invalid outbound evidence', () => {

    for (const evidence of [
        null,
        undefined,
        {},
        [],
        'invalid'
    ]) {

        assert.throws(

            () => buildGeminiRequestBody(
                evidence
            ),

            hasProviderError('INVALID_PAYLOAD')
        );
    }
});


test('TC_AI_INT_012 | Reject unexpected sensitive fields', () => {

    const evidence = createEvidence();

    evidence.failures[0].password =
        'synthetic-password';

    assert.throws(

        () => buildGeminiRequestBody(
            evidence
        ),

        error => {

            assert.ok(

                hasProviderError(
                    'INVALID_PAYLOAD'
                )(error)
            );

            assert.ok(

                !error.message.includes(
                    'synthetic-password'
                )
            );

            return true;
        }
    );
});


test('TC_AI_INT_013 | Exclude credentials from request body', () => {

    const env = createEnv();

    const body = buildGeminiRequestBody(
        createEvidence()
    );

    const serializedBody =
        JSON.stringify(body);

    assert.ok(

        !serializedBody.includes(
            env.GEMINI_API_KEY
        )
    );

    assert.ok(

        !serializedBody.includes(
            'GEMINI_API_KEY'
        )
    );

    assert.ok(

        !serializedBody.includes(
            'x-goog-api-key'
        )
    );
});


// ========================================
// MOCK PROVIDER INTEGRATION TESTS
// ========================================

test('TC_AI_INT_014 | Send dedicated prompt through provider', async () => {

    let capturedBody;

    let requestCount = 0;

    const provider = createGeminiProvider({

        env: createEnv(),

        fetchImpl: async (url, options) => {

            requestCount++;

            capturedBody = JSON.parse(
                options.body
            );

            return createMockResponse();
        }
    });

    const evidence = createEvidence();

    const result =
        await provider.analyzeEvidence(evidence);

    assert.equal(requestCount, 1);

    assert.equal(result.skipped, false);

    assert.deepEqual(

        capturedBody,

        buildGeminiRequestBody(evidence)
    );
});


test('TC_AI_INT_015 | Send API key only through authentication header', async () => {

    const env = createEnv();

    let capturedUrl;

    let capturedOptions;

    const provider = createGeminiProvider({

        env,

        fetchImpl: async (url, options) => {

            capturedUrl = url;

            capturedOptions = options;

            return createMockResponse();
        }
    });

    await provider.analyzeEvidence(
        createEvidence()
    );

    assert.equal(

        capturedOptions.headers['x-goog-api-key'],

        env.GEMINI_API_KEY
    );

    assert.ok(

        !capturedUrl.includes(
            env.GEMINI_API_KEY
        )
    );

    assert.ok(

        !capturedOptions.body.includes(
            env.GEMINI_API_KEY
        )
    );
});


test('TC_AI_INT_016 | Validate complete mock AI response workflow', async () => {

    const evidence = createEvidence();

    const expectedResponse =
        createAnalysisResponse();

    const provider = createGeminiProvider({

        env: createEnv(),

        fetchImpl: async () =>
            createMockResponse(expectedResponse)
    });

    const result =
        await provider.analyzeEvidence(evidence);

    const validatedResponse =
        parseAnalysisResponse(
            result.responseText,
            evidence
        );

    assert.deepEqual(

        validatedResponse,

        expectedResponse
    );

    assert.equal(

        validatedResponse.analyses[0].testCaseId,

        'TC_LOGIN_001'
    );

    assert.equal(

        validatedResponse.analyses[0].category,

        'ENVIRONMENT'
    );
});


test('TC_AI_INT_017 | Reject incorrect AI-generated test case ID', async () => {

    const evidence = createEvidence();

    const invalidResponse =
        createAnalysisResponse();

    invalidResponse.analyses[0].testCaseId =
        'TC_LOGIN_999';

    const provider = createGeminiProvider({

        env: createEnv(),

        fetchImpl: async () =>
            createMockResponse(invalidResponse)
    });

    const result =
        await provider.analyzeEvidence(evidence);

    assert.throws(

        () => parseAnalysisResponse(
            result.responseText,
            evidence
        ),

        AnalysisResponseValidationError
    );
});


test('TC_AI_INT_018 | Skip provider request for zero failures', async () => {

    let requestCount = 0;

    const provider = createGeminiProvider({

        env: createEnv(),

        fetchImpl: async () => {

            requestCount++;

            return createMockResponse();
        }
    });

    const result =
        await provider.analyzeEvidence(
            createEvidence([])
        );

    assert.equal(requestCount, 0);

    assert.equal(result.skipped, true);

    assert.equal(
        result.reason,
        'NO_FAILURES'
    );

    assert.equal(
        result.responseText,
        null
    );
});


test('TC_AI_INT_019 | Block invalid evidence before API communication', async () => {

    let requestCount = 0;

    const provider = createGeminiProvider({

        env: createEnv(),

        fetchImpl: async () => {

            requestCount++;

            return createMockResponse();
        }
    });

    const evidence = createEvidence();

    evidence.schemaVersion = 'invalid';

    await assert.rejects(

        () => provider.analyzeEvidence(
            evidence
        ),

        hasProviderError('INVALID_PAYLOAD')
    );

    assert.equal(requestCount, 0);
});


test('TC_AI_INT_020 | Block API communication when AI is disabled', async () => {

    let requestCount = 0;

    const env = createEnv();

    env.AI_ENABLED = 'false';

    const provider = createGeminiProvider({

        env,

        fetchImpl: async () => {

            requestCount++;

            return createMockResponse();
        }
    });

    await assert.rejects(

        () => provider.analyzeEvidence(
            createEvidence()
        ),

        hasProviderError('AI_DISABLED')
    );

    assert.equal(requestCount, 0);
});
