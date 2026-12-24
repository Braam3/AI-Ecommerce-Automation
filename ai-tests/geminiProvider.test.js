
/**
 * Gemini Provider Unit Tests
 *
 * All API responses are mocked.
 * No real API requests are performed.
 * No actual API credentials are required.
 */

const { test } = require('node:test');
const assert = require('node:assert/strict');

const {
    GeminiProviderError,
    getGeminiConfig,
    createHttpError,
    extractGeneratedText,
    readResponseJson,
    createGeminiProvider
} = require('../ai/providers/geminiProvider');


// Synthetic environment configuration
function createEnv(overrides = {}) {

    return {
        AI_ENABLED: 'true',
        AI_PROVIDER: 'gemini',
        GEMINI_API_KEY: 'synthetic-test-key',
        GEMINI_MODEL: 'gemini-3.5-flash-lite',
        AI_REQUEST_TIMEOUT_MS: '30000',
        ...overrides
    };
}


// Synthetic validated evidence
function createPayload() {

    return {
        schemaVersion: '1.1.0',

        generatedAt: '2026-12-23T10:00:00.000Z',

        summary: {
            collectedFailures: 1,
            failed: 1,
            broken: 0,
            withEnvironmentEvidence: 1,
            totalEnvironmentErrors: 1
        },

        failures: [
            {
                testCaseId: 'TC_LOGIN_001',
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
            }
        ]
    };
}


// Synthetic successful Gemini response
function createGeminiResponse(
    text = '{"analysis":"Synthetic analysis"}'
) {

    return {
        candidates: [
            {
                finishReason: 'STOP',

                content: {
                    parts: [
                        { text }
                    ]
                }
            }
        ]
    };
}


// Create mock HTTP response
function createResponse(body, status = 200) {

    return new Response(
        JSON.stringify(body),
        {
            status,

            headers: {
                'Content-Type': 'application/json'
            }
        }
    );
}


// Verify controlled provider errors
function hasErrorCode(code) {

    return error =>
        error instanceof GeminiProviderError &&
        error.code === code;
}


// ========================================
// CONFIGURATION TESTS
// ========================================

test('TC_AI_PRV_001 | Accept valid configuration', () => {

    const config = getGeminiConfig(createEnv());

    assert.equal(config.model, 'gemini-3.5-flash-lite');
    assert.equal(config.timeoutMs, 30000);
    assert.equal(config.apiKey, 'synthetic-test-key');
});


test('TC_AI_PRV_002 | Reject disabled AI integration', () => {

    assert.throws(
        () => getGeminiConfig(
            createEnv({ AI_ENABLED: 'false' })
        ),
        hasErrorCode('AI_DISABLED')
    );
});


test('TC_AI_PRV_003 | Reject invalid provider', () => {

    assert.throws(
        () => getGeminiConfig(
            createEnv({ AI_PROVIDER: 'unknown' })
        ),
        hasErrorCode('INVALID_PROVIDER')
    );
});


test('TC_AI_PRV_004 | Reject invalid API keys', () => {

    const invalidKeys = [
        undefined,
        null,
        '',
        ' ',
        'YOUR_NEW_API_KEY',
        'PASTE_YOUR_API_KEY_HERE',
        ' invalid-key',
        'invalid key'
    ];

    for (const apiKey of invalidKeys) {

        assert.throws(
            () => getGeminiConfig(
                createEnv({
                    GEMINI_API_KEY: apiKey
                })
            ),
            hasErrorCode('INVALID_API_KEY')
        );
    }
});


test('TC_AI_PRV_005 | Reject unapproved model', () => {

    assert.throws(
        () => getGeminiConfig(
            createEnv({
                GEMINI_MODEL: 'unknown-model'
            })
        ),
        hasErrorCode('INVALID_MODEL')
    );
});


test('TC_AI_PRV_006 | Reject invalid timeout values', () => {

    const invalidTimeouts = [
        '0',
        '999',
        '120001',
        '-1000',
        'abc',
        '1000.5',
        'Infinity',
        ''
    ];

    for (const timeout of invalidTimeouts) {

        assert.throws(
            () => getGeminiConfig(
                createEnv({
                    AI_REQUEST_TIMEOUT_MS: timeout
                })
            ),
            hasErrorCode('INVALID_TIMEOUT')
        );
    }
});


test('TC_AI_PRV_007 | Accept timeout boundaries', () => {

    for (const timeout of [1000, 120000]) {

        const config = getGeminiConfig(
            createEnv({
                AI_REQUEST_TIMEOUT_MS: String(timeout)
            })
        );

        assert.equal(config.timeoutMs, timeout);
    }
});


test('TC_AI_PRV_008 | Use default request timeout', () => {

    const config = getGeminiConfig(
        createEnv({
            AI_REQUEST_TIMEOUT_MS: undefined
        })
    );

    assert.equal(config.timeoutMs, 30000);
});


// ========================================
// HTTP ERROR TESTS
// ========================================

test('TC_AI_PRV_009 | Map HTTP client errors', () => {

    const expectedErrors = [
        [400, 'INVALID_REQUEST'],
        [401, 'AUTHENTICATION_FAILURE'],
        [403, 'AUTHENTICATION_FAILURE'],
        [404, 'MODEL_UNAVAILABLE'],
        [429, 'RATE_LIMIT_EXCEEDED']
    ];

    for (const [status, code] of expectedErrors) {

        const error = createHttpError(status);

        assert.ok(error instanceof GeminiProviderError);
        assert.equal(error.code, code);
        assert.equal(error.status, status);
    }
});


test('TC_AI_PRV_010 | Map HTTP server errors', () => {

    for (const status of [500, 502, 503, 504, 599]) {

        const error = createHttpError(status);

        assert.equal(error.code, 'SERVICE_UNAVAILABLE');
        assert.equal(error.status, status);
    }
});


test('TC_AI_PRV_011 | Handle unexpected HTTP errors', () => {

    const error = createHttpError(418);

    assert.equal(error.code, 'HTTP_FAILURE');
    assert.equal(error.status, 418);
});


// ========================================
// RESPONSE EXTRACTION TESTS
// ========================================

test('TC_AI_PRV_012 | Extract valid generated text', () => {

    const response = createGeminiResponse('Sample analysis');

    assert.equal(
        extractGeneratedText(response),
        'Sample analysis'
    );
});


test('TC_AI_PRV_013 | Exclude internal thinking parts', () => {

    const response = createGeminiResponse();

    response.candidates[0].content.parts = [
        {
            text: 'Internal thinking',
            thought: true
        },
        {
            text: 'Final analysis'
        }
    ];

    assert.equal(
        extractGeneratedText(response),
        'Final analysis'
    );
});


test('TC_AI_PRV_014 | Reject missing response candidate', () => {

    assert.throws(
        () => extractGeneratedText({
            candidates: []
        }),
        hasErrorCode('EMPTY_RESPONSE')
    );
});


test('TC_AI_PRV_015 | Reject incomplete responses', () => {

    for (const reason of [
        'MAX_TOKENS',
        'SAFETY',
        'RECITATION',
        undefined
    ]) {

        const response = createGeminiResponse();

        response.candidates[0].finishReason = reason;

        assert.throws(
            () => extractGeneratedText(response),
            hasErrorCode('INCOMPLETE_RESPONSE')
        );
    }
});


test('TC_AI_PRV_016 | Reject invalid response parts', () => {

    const response = createGeminiResponse();

    response.candidates[0].content.parts = null;

    assert.throws(
        () => extractGeneratedText(response),
        hasErrorCode('INVALID_RESPONSE')
    );
});


test('TC_AI_PRV_017 | Reject empty generated text', () => {

    assert.throws(
        () => extractGeneratedText(
            createGeminiResponse('   ')
        ),
        hasErrorCode('EMPTY_RESPONSE')
    );
});


// ========================================
// RESPONSE BODY TESTS
// ========================================

test('TC_AI_PRV_018 | Read valid JSON response', async () => {

    const expected = {
        result: 'success'
    };

    const actual = await readResponseJson(
        createResponse(expected)
    );

    assert.deepEqual(actual, expected);
});


test('TC_AI_PRV_019 | Reject malformed response JSON', async () => {

    await assert.rejects(
        () => readResponseJson(
            new Response('Invalid JSON')
        ),
        hasErrorCode('INVALID_JSON')
    );
});


test('TC_AI_PRV_020 | Reject empty response body', async () => {

    await assert.rejects(
        () => readResponseJson(
            new Response(null)
        ),
        hasErrorCode('EMPTY_RESPONSE')
    );
});


test('TC_AI_PRV_021 | Reject oversized response body', async () => {

    const oversizedBody = 'x'.repeat(
        1024 * 1024 + 1
    );

    await assert.rejects(
        () => readResponseJson(
            new Response(oversizedBody)
        ),
        hasErrorCode('RESPONSE_TOO_LARGE')
    );
});


// ========================================
// MOCK API INTEGRATION TESTS
// ========================================

test('TC_AI_PRV_022 | Execute successful mock API request', async () => {

    let requestCount = 0;

    const provider = createGeminiProvider({

        env: createEnv(),

        fetchImpl: async (url, options) => {

            requestCount++;

            assert.equal(
                url,
                'https://generativelanguage.googleapis.com' +
                '/v1beta/models/gemini-3.5-flash-lite:generateContent'
            );

            assert.equal(options.method, 'POST');

            assert.equal(
                options.headers['x-goog-api-key'],
                'synthetic-test-key'
            );

            assert.equal(
                options.headers['Content-Type'],
                'application/json'
            );

            assert.equal(options.redirect, 'error');

            assert.ok(
                options.signal instanceof AbortSignal
            );

            const body = JSON.parse(options.body);

            assert.equal(
                body.generationConfig.responseMimeType,
                'application/json'
            );

            assert.deepEqual(
                JSON.parse(
                    body.contents[0].parts[0].text
                ),
                createPayload()
            );

            assert.ok(
                !options.body.includes('synthetic-test-key')
            );

            assert.ok(
                !url.includes('synthetic-test-key')
            );

            return createResponse(
                createGeminiResponse()
            );
        }
    });

    const result = await provider.analyzeEvidence(
        createPayload()
    );

    assert.equal(requestCount, 1);
    assert.equal(result.provider, 'gemini');
    assert.equal(result.skipped, false);
    assert.equal(result.reason, null);

    assert.equal(
        result.responseText,
        '{"analysis":"Synthetic analysis"}'
    );

    assert.ok(result.durationMs >= 0);
});


test('TC_AI_PRV_023 | Skip API request when no failures exist', async () => {

    const payload = createPayload();

    payload.failures = [];

    payload.summary = {
        collectedFailures: 0,
        failed: 0,
        broken: 0,
        withEnvironmentEvidence: 0,
        totalEnvironmentErrors: 0
    };

    let requestCount = 0;

    const provider = createGeminiProvider({

        env: createEnv(),

        fetchImpl: async () => {

            requestCount++;

            throw new Error('Unexpected API request');
        }
    });

    const result = await provider.analyzeEvidence(payload);

    assert.equal(requestCount, 0);
    assert.equal(result.skipped, true);
    assert.equal(result.reason, 'NO_FAILURES');
    assert.equal(result.responseText, null);
});


test('TC_AI_PRV_024 | Block invalid outbound evidence', async () => {

    const payload = createPayload();

    payload.secret = 'synthetic-sensitive-value';

    let requestCount = 0;

    const provider = createGeminiProvider({

        env: createEnv(),

        fetchImpl: async () => {

            requestCount++;

            throw new Error('Unexpected API request');
        }
    });

    await assert.rejects(
        () => provider.analyzeEvidence(payload),
        hasErrorCode('INVALID_PAYLOAD')
    );

    assert.equal(requestCount, 0);
});


test('TC_AI_PRV_025 | Block API request when AI is disabled', async () => {

    let requestCount = 0;

    const provider = createGeminiProvider({

        env: createEnv({
            AI_ENABLED: 'false'
        }),

        fetchImpl: async () => {

            requestCount++;

            throw new Error('Unexpected API request');
        }
    });

    await assert.rejects(
        () => provider.analyzeEvidence(createPayload()),
        hasErrorCode('AI_DISABLED')
    );

    assert.equal(requestCount, 0);
});


test('TC_AI_PRV_026 | Handle rate limit without retry', async () => {

    let requestCount = 0;

    const provider = createGeminiProvider({

        env: createEnv(),

        fetchImpl: async () => {

            requestCount++;

            return createResponse(
                { error: 'Synthetic quota error' },
                429
            );
        }
    });

    await assert.rejects(
        () => provider.analyzeEvidence(createPayload()),
        hasErrorCode('RATE_LIMIT_EXCEEDED')
    );

    assert.equal(requestCount, 1);
});


test('TC_AI_PRV_027 | Handle authentication failure', async () => {

    const provider = createGeminiProvider({

        env: createEnv(),

        fetchImpl: async () =>
            createResponse(
                { error: 'Synthetic authentication error' },
                403
            )
    });

    await assert.rejects(
        () => provider.analyzeEvidence(createPayload()),
        hasErrorCode('AUTHENTICATION_FAILURE')
    );
});


test('TC_AI_PRV_028 | Handle service unavailable response', async () => {

    const provider = createGeminiProvider({

        env: createEnv(),

        fetchImpl: async () =>
            createResponse(
                { error: 'Synthetic service error' },
                503
            )
    });

    await assert.rejects(
        () => provider.analyzeEvidence(createPayload()),
        hasErrorCode('SERVICE_UNAVAILABLE')
    );
});


test('TC_AI_PRV_029 | Handle request timeout', async () => {

    const provider = createGeminiProvider({

        env: createEnv(),

        fetchImpl: async () => {

            const error = new Error('Synthetic timeout');

            error.name = 'TimeoutError';

            throw error;
        }
    });

    await assert.rejects(
        () => provider.analyzeEvidence(createPayload()),
        hasErrorCode('REQUEST_TIMEOUT')
    );
});


test('TC_AI_PRV_030 | Handle network failure securely', async () => {

    const provider = createGeminiProvider({

        env: createEnv(),

        fetchImpl: async () => {

            throw new Error(
                'Sensitive network error synthetic-test-key'
            );
        }
    });

    await assert.rejects(
        () => provider.analyzeEvidence(createPayload()),

        error => {

            assert.equal(
                error.code,
                'COMMUNICATION_FAILURE'
            );

            assert.ok(
                !error.message.includes('synthetic-test-key')
            );

            assert.ok(
                !error.message.includes('Sensitive network error')
            );

            return true;
        }
    );
});


test('TC_AI_PRV_031 | Exclude sensitive HTTP error details', async () => {

    const provider = createGeminiProvider({

        env: createEnv(),

        fetchImpl: async () =>
            createResponse(
                {
                    error: 'Secret synthetic-test-key'
                },
                400
            )
    });

    await assert.rejects(
        () => provider.analyzeEvidence(createPayload()),

        error => {

            assert.equal(error.code, 'INVALID_REQUEST');

            assert.ok(
                !error.message.includes('synthetic-test-key')
            );

            return true;
        }
    );
});


test('TC_AI_PRV_032 | Reject invalid fetch implementation', () => {

    assert.throws(
        () => createGeminiProvider({
            fetchImpl: null
        }),
        hasErrorCode('INVALID_FETCH')
    );
});
