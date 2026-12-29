
'use strict';

// ==========================================
// Gemini Locator Suggestion Integration Tests
// ==========================================
// Purpose:
// Validate provider integration, consent,
// request security, AI response validation,
// abstention and error handling.
//
// All API requests are mocked.
// No external API communication.
// No actual API credentials required.
// ==========================================

const test = require('node:test');
const assert = require('node:assert/strict');

const {
    GeminiProviderError,
    createGeminiProvider
} = require('../ai/providers/geminiProvider');

const {
    MAX_RESPONSE_BYTES
} = require('../ai/schemas/locatorSuggestionResponseSchema');


// ==========================================
// Synthetic Environment Configuration
// ==========================================

const TEST_API_KEY = 'synthetic-test-key';

function createEnv(overrides = {}) {

    return {
        AI_ENABLED: 'true',
        AI_PROVIDER: 'gemini',
        GEMINI_API_KEY: TEST_API_KEY,
        GEMINI_MODEL: 'gemini-3.5-flash-lite',
        AI_REQUEST_TIMEOUT_MS: '30000',
        ...overrides
    };

}


// ==========================================
// Reusable Candidate Factory
// ==========================================

function createCandidate(index = 0, overrides = {}) {

    return {
        candidateId:
            `CAND_${String(index + 1).padStart(3, '0')}`,

        elementCategory: 'button',

        visible: true,

        enabled: true,

        availableStrategies: [
            'DATA_QA',
            'CSS_ID',
            'ARIA_LABEL'
        ],

        exactMatchStrategies: [
            'CSS_ID'
        ],

        ...overrides
    };

}


// ==========================================
// Valid Sanitized Evidence Factory
// ==========================================

function createPayload(
    candidates = [createCandidate()],
    overrides = {}
) {

    return {
        schemaVersion: '1.0.0',
        testCaseId: 'TC_LOGIN_001',
        module: 'LOGIN',
        status: 'failed',
        failureType: 'LOCATOR_TIMEOUT',
        confidence: 'MEDIUM',
        originalLocatorAvailable: true,
        candidateCount: candidates.length,
        candidates,
        ...overrides
    };

}


// ==========================================
// Mock AI Response Factories
// ==========================================

function createSuggestResponse(overrides = {}) {

    return {
        schemaVersion: '1.0.0',
        promptVersion: '1.0.0',
        testCaseId: 'TC_LOGIN_001',
        decision: 'SUGGEST',
        candidateId: 'CAND_001',
        strategy: 'DATA_QA',
        reason: 'PREFERRED_STABLE_STRATEGY',
        requiresBrowserValidation: true,
        requiresHumanApproval: true,
        ...overrides
    };

}


function createAbstainResponse(overrides = {}) {

    return {
        schemaVersion: '1.0.0',
        promptVersion: '1.0.0',
        testCaseId: 'TC_LOGIN_001',
        decision: 'ABSTAIN',
        candidateId: null,
        strategy: null,
        reason: 'INSUFFICIENT_EVIDENCE',
        requiresBrowserValidation: false,
        requiresHumanApproval: false,
        ...overrides
    };

}


// ==========================================
// Mock Gemini HTTP Response
// ==========================================

function createGeminiResponse(
    responseText,
    finishReason = 'STOP'
) {

    return new Response(

        JSON.stringify({
            candidates: [
                {
                    finishReason,

                    content: {
                        parts: [
                            { text: responseText }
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


// ==========================================
// Reusable Mock Provider
// ==========================================

function createMockProvider({

    env = createEnv(),

    responseText =
        JSON.stringify(createSuggestResponse()),

    finishReason = 'STOP',

    httpStatus = 200,

    fetchError = null,

    onRequest = null

} = {}) {

    const calls = [];

    const fetchImpl = async (url, options) => {

        calls.push({
            url: String(url),
            options
        });

        if (onRequest) {

            onRequest();

        }

        if (fetchError) {

            throw fetchError;

        }

        if (httpStatus !== 200) {

            return new Response(

                JSON.stringify({
                    error: {
                        message: 'Synthetic provider error'
                    }
                }),

                { status: httpStatus }

            );

        }

        return createGeminiResponse(
            responseText,
            finishReason
        );

    };

    const provider = createGeminiProvider({
        env,
        fetchImpl
    });

    return {
        provider,
        calls
    };

}


// Explicit consent for mocked requests
const CONSENT = Object.freeze({
    allowExternalAI: true
});


// ==========================================
// Reusable Rejection Assertions
// ==========================================

async function assertInvalidResponse(responseText) {

    const { provider, calls } = createMockProvider({
        responseText
    });

    await assert.rejects(

        () => provider.suggestLocator(
            createPayload(),
            CONSENT
        ),

        error => {

            assert.ok(
                error instanceof GeminiProviderError
            );

            assert.equal(
                error.code,
                'INVALID_LOCATOR_RESPONSE'
            );

            return true;

        }

    );

    assert.equal(calls.length, 1);

}


async function assertProviderError(options, expectedCode) {

    const { provider, calls } = createMockProvider(
        options
    );

    await assert.rejects(

        () => provider.suggestLocator(
            createPayload(),
            CONSENT
        ),

        error => {

            assert.ok(
                error instanceof GeminiProviderError
            );

            if (expectedCode) {

                assert.equal(error.code, expectedCode);

            }

            assert.ok(
                !error.message.includes(TEST_API_KEY)
            );

            return true;

        }

    );

    // No automatic retry
    assert.equal(calls.length, 1);

}


async function assertSkipped(payload) {

    const { provider, calls } = createMockProvider();

    const result = await provider.suggestLocator(
        payload,
        CONSENT
    );

    assert.equal(result.skipped, true);
    assert.equal(result.suggestion, null);
    assert.equal(result.durationMs, 0);
    assert.equal(typeof result.reason, 'string');

    // No API communication
    assert.equal(calls.length, 0);

}


// ==========================================
// Functional Integration Tests
// ==========================================

test('TC_AI_GLS_001 | Preserve existing provider interface', () => {

    const { provider } = createMockProvider();

    assert.equal(
        typeof provider.analyzeEvidence,
        'function'
    );

    assert.equal(
        typeof provider.suggestLocator,
        'function'
    );

});


test('TC_AI_GLS_002 | Accept valid AI locator suggestion', async () => {

    const { provider, calls } = createMockProvider();

    const result = await provider.suggestLocator(
        createPayload(),
        CONSENT
    );

    assert.equal(result.provider, 'gemini');
    assert.equal(result.model, 'gemini-3.5-flash-lite');
    assert.equal(result.skipped, false);
    assert.equal(result.reason, null);

    assert.deepEqual(
        result.suggestion,
        createSuggestResponse()
    );

    assert.ok(
        Number.isFinite(result.durationMs)
    );

    assert.ok(result.durationMs >= 0);

    assert.equal(calls.length, 1);

});


test('TC_AI_GLS_003 | Accept valid AI abstention', async () => {

    const expected = createAbstainResponse();

    const { provider, calls } = createMockProvider({
        responseText: JSON.stringify(expected)
    });

    const result = await provider.suggestLocator(
        createPayload(),
        CONSENT
    );

    assert.equal(result.skipped, false);

    assert.deepEqual(result.suggestion, expected);

    assert.equal(calls.length, 1);

});


test('TC_AI_GLS_004 | Accept authorized alternative strategy', async () => {

    const expected = createSuggestResponse({
        strategy: 'ARIA_LABEL'
    });

    const { provider } = createMockProvider({
        responseText: JSON.stringify(expected)
    });

    const result = await provider.suggestLocator(
        createPayload(),
        CONSENT
    );

    assert.deepEqual(result.suggestion, expected);

});


// ==========================================
// Request Integration and Security
// ==========================================

test('TC_AI_GLS_005 | Verify Gemini request configuration', async () => {

    const { provider, calls } = createMockProvider();

    await provider.suggestLocator(
        createPayload(),
        CONSENT
    );

    assert.equal(calls.length, 1);

    const { url, options } = calls[0];

    assert.equal(
        url,
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent'
    );

    assert.equal(options.method, 'POST');
    assert.equal(options.redirect, 'error');

    assert.ok(options.signal instanceof AbortSignal);

    const body = JSON.parse(options.body);

    assert.equal(
        body.generationConfig.temperature,
        0
    );

    assert.equal(
        body.generationConfig.maxOutputTokens,
        1024
    );

    assert.equal(
        body.generationConfig.responseMimeType,
        'application/json'
    );

    const instructions =
        body.systemInstruction.parts[0].text;

    assert.ok(instructions.includes('TC_LOGIN_001'));
    assert.ok(instructions.includes('CAND_001'));

    assert.ok(Array.isArray(body.contents));

});


test('TC_AI_GLS_006 | Protect API authentication credentials', async () => {

    const { provider, calls } = createMockProvider();

    await provider.suggestLocator(
        createPayload(),
        CONSENT
    );

    const { url, options } = calls[0];

    const headers = new Headers(options.headers);

    assert.equal(
        headers.get('x-goog-api-key'),
        TEST_API_KEY
    );

    assert.ok(!url.includes(TEST_API_KEY));

    assert.ok(
        !options.body.includes(TEST_API_KEY)
    );

});


test('TC_AI_GLS_007 | Block requests without explicit boolean consent', async () => {

    const { provider, calls } = createMockProvider();

    await assert.rejects(
        () => provider.suggestLocator(createPayload())
    );

    for (const invalidConsent of [
        false,
        'true',
        1,
        null
    ]) {

        await assert.rejects(

            () => provider.suggestLocator(
                createPayload(),
                {
                    allowExternalAI: invalidConsent
                }
            )

        );

    }

    assert.equal(calls.length, 0);

});


test('TC_AI_GLS_008 | Block external AI when integration is disabled', async () => {

    const { provider, calls } = createMockProvider({

        env: createEnv({
            AI_ENABLED: 'false'
        })

    });

    await assert.rejects(

        () => provider.suggestLocator(
            createPayload(),
            CONSENT
        )

    );

    assert.equal(calls.length, 0);

});


test('TC_AI_GLS_009 | Reject unauthorized outbound evidence', async () => {

    const { provider, calls } = createMockProvider();

    const payload = createPayload();

    payload.rawHtml = '<div>private synthetic content</div>';

    await assert.rejects(

        () => provider.suggestLocator(
            payload,
            CONSENT
        )

    );

    assert.equal(calls.length, 0);

});


// ==========================================
// Local Scoring and Abstention
// ==========================================

test('TC_AI_GLS_010 | Skip API when no candidates exist', async () => {

    await assertSkipped(createPayload([]));

});


test('TC_AI_GLS_011 | Skip API for ambiguous target evidence', async () => {

    await assertSkipped(

        createPayload([
            createCandidate(0),
            createCandidate(1)
        ])

    );

});


test('TC_AI_GLS_012 | Skip hidden and disabled candidates', async () => {

    await assertSkipped(

        createPayload([
            createCandidate(0, {
                visible: false
            })
        ])

    );

    await assertSkipped(

        createPayload([
            createCandidate(0, {
                enabled: false
            })
        ])

    );

});


test('TC_AI_GLS_013 | Skip failures without exact target evidence', async () => {

    await assertSkipped(

        createPayload([
            createCandidate(0, {
                exactMatchStrategies: []
            })
        ])

    );

    await assertSkipped(

        createPayload(

            [
                createCandidate(0, {
                    exactMatchStrategies: []
                })
            ],

            {
                originalLocatorAvailable: false
            }

        )

    );

});


test('TC_AI_GLS_014 | Skip actionability failures', async () => {

    await assertSkipped(

        createPayload(

            [createCandidate()],

            {
                failureType: 'ELEMENT_NOT_VISIBLE'
            }

        )

    );

});


// ==========================================
// AI Response Security Tests
// ==========================================

test('TC_AI_GLS_015 | Reject invented candidate and test case IDs', async () => {

    for (const overrides of [

        { candidateId: 'CAND_999' },

        { testCaseId: 'TC_CART_001' }

    ]) {

        await assertInvalidResponse(

            JSON.stringify(
                createSuggestResponse(overrides)
            )

        );

    }

});


test('TC_AI_GLS_016 | Reject unauthorized locator strategies', async () => {

    for (const strategy of [
        'XPATH',
        'CSS_ID',
        'JAVASCRIPT'
    ]) {

        await assertInvalidResponse(

            JSON.stringify(
                createSuggestResponse({ strategy })
            )

        );

    }

});


test('TC_AI_GLS_017 | Prevent validation and approval bypass', async () => {

    for (const overrides of [

        {
            requiresBrowserValidation: false
        },

        {
            requiresHumanApproval: false
        }

    ]) {

        await assertInvalidResponse(

            JSON.stringify(
                createSuggestResponse(overrides)
            )

        );

    }

});


test('TC_AI_GLS_018 | Reject raw selectors and executable response fields', async () => {

    for (const overrides of [

        {
            selector: '#synthetic-login'
        },

        {
            code: 'console.log("synthetic")'
        }

    ]) {

        await assertInvalidResponse(

            JSON.stringify(
                createSuggestResponse(overrides)
            )

        );

    }

});


test('TC_AI_GLS_019 | Reject malformed and Markdown-wrapped responses', async () => {

    await assertInvalidResponse(
        '{"decision":'
    );

    const markdownResponse =

        '```json\n' +

        JSON.stringify(createSuggestResponse()) +

        '\n```';

    await assertInvalidResponse(markdownResponse);

});


test('TC_AI_GLS_020 | Reject duplicate AI response keys', async () => {

    const original = JSON.stringify(
        createSuggestResponse()
    );

    const duplicate = original.replace(

        '"decision":"SUGGEST"',

        '"decision":"SUGGEST","decision":"SUGGEST"'

    );

    await assertInvalidResponse(duplicate);

});


test('TC_AI_GLS_021 | Reject oversized AI response', async () => {

    const oversizedResponse =

        ' '.repeat(MAX_RESPONSE_BYTES + 1) +

        JSON.stringify(createSuggestResponse());

    await assertInvalidResponse(oversizedResponse);

});


// ==========================================
// Provider Error Handling
// ==========================================

test('TC_AI_GLS_022 | Handle API rate limit without retry', async () => {

    await assertProviderError(

        { httpStatus: 429 },

        'RATE_LIMIT_EXCEEDED'

    );

});


test('TC_AI_GLS_023 | Handle provider service unavailability', async () => {

    await assertProviderError(

        { httpStatus: 503 },

        'SERVICE_UNAVAILABLE'

    );

});


test('TC_AI_GLS_024 | Handle provider authentication failure', async () => {

    await assertProviderError({
        httpStatus: 403
    });

});


test('TC_AI_GLS_025 | Handle provider timeout without retry', async () => {

    await assertProviderError(

        {

            fetchError: new DOMException(
                'Synthetic timeout',
                'TimeoutError'
            )

        },

        'REQUEST_TIMEOUT'

    );

});


test('TC_AI_GLS_026 | Normalize network errors without exposing credentials', async () => {

    await assertProviderError(

        {

            fetchError: new Error(
                `Synthetic network failure: ${TEST_API_KEY}`
            )

        },

        'COMMUNICATION_FAILURE'

    );

});


test('TC_AI_GLS_027 | Reject incomplete Gemini responses', async () => {

    await assertProviderError({
        finishReason: 'MAX_TOKENS'
    });

});


// ==========================================
// Data Integrity Tests
// ==========================================

test('TC_AI_GLS_028 | Preserve original evidence and restrict returned fields', async () => {

    const payload = createPayload();

    const original = structuredClone(payload);

    const { provider } = createMockProvider();

    const result = await provider.suggestLocator(
        payload,
        CONSENT
    );

    assert.deepEqual(payload, original);

    assert.deepEqual(

        Object.keys(result).sort(),

        [
            'provider',
            'model',
            'skipped',
            'reason',
            'suggestion',
            'durationMs'
        ].sort()

    );

    assert.ok(

        !JSON.stringify(result).includes(TEST_API_KEY)

    );

});


test('TC_AI_GLS_029 | Validate response against immutable request snapshot', async () => {

    const payload = createPayload();

    const { provider, calls } = createMockProvider({

        onRequest: () => {

            payload.testCaseId = 'TC_CART_001';

            payload.module = 'CART';

        }

    });

    const result = await provider.suggestLocator(
        payload,
        CONSENT
    );

    assert.equal(

        result.suggestion.testCaseId,

        'TC_LOGIN_001'

    );

    assert.equal(calls.length, 1);

});
