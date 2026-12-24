
/**
 * AI Failure Analyzer Unit Tests
 *
 * Validates:
 * - Analyzer configuration
 * - Standardized result structure
 * - Disabled AI and zero failure workflows
 * - Evidence validation
 * - Provider integration
 * - AI response validation
 * - Controlled error handling
 * - Sensitive error information protection
 *
 * No actual Gemini API requests are performed.
 */

const { test } = require('node:test');
const assert = require('node:assert/strict');

const {
    ANALYZER_VERSION,
    RESULT_SCHEMA_VERSION,
    FailureAnalyzerError,
    createAnalysisResult,
    validateProviderResult,
    normalizeAnalysisError,
    createFailureAnalyzer
} = require('../ai/services/failureAnalyzer');

const {
    GeminiProviderError,
    createGeminiProvider
} = require('../ai/providers/geminiProvider');

const {
    PROMPT_VERSION,
    RESPONSE_SCHEMA_VERSION,
    FAILURE_CATEGORIES
} = require('../ai/prompts/failureAnalysisPrompt');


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


// Create valid sanitized evidence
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


// Create valid synthetic AI response
function createResponse(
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
                'Environment errors require investigation.'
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
                'Inspect relevant execution evidence.'
            ],

            investigationPriority: 'HIGH',

            limitations: [
                'The exact backend root cause is not confirmed.'
            ]
        }))
    };
}


// Create valid provider result
function createProviderResult(
    response = createResponse()
) {

    return {

        provider: 'gemini',

        model: 'gemini-3.5-flash-lite',

        skipped: false,

        reason: null,

        responseText: JSON.stringify(response),

        durationMs: 100
    };
}


// Create analyzer with safe mocked dependencies
function createTestAnalyzer(overrides = {}) {

    return createFailureAnalyzer({

        env: createEnv(),

        evidenceBuilder: () =>
            createEvidence(),

        providerFactory: () => ({

            analyzeEvidence: async () =>
                createProviderResult()
        }),

        ...overrides
    });
}


// Verify controlled analyzer failure
function assertFailedResult(result, code) {

    assert.equal(result.status, 'FAILED');

    assert.equal(result.reason, 'ANALYSIS_ERROR');

    assert.equal(result.analysis, null);

    assert.equal(result.error.code, code);

    assert.equal(
        typeof result.error.message,
        'string'
    );
}


// Verify controlled analyzer exception
function hasAnalyzerError(code) {

    return error => (

        error instanceof FailureAnalyzerError &&

        error.code === code
    );
}


// ========================================
// CONFIGURATION AND RESULT TESTS
// ========================================

test('TC_AI_ANL_001 | Verify analyzer version', () => {

    assert.equal(
        ANALYZER_VERSION,
        '1.0.0'
    );
});


test('TC_AI_ANL_002 | Verify result schema version', () => {

    assert.equal(
        RESULT_SCHEMA_VERSION,
        '1.0.0'
    );
});


test('TC_AI_ANL_003 | Build standardized analysis result', () => {

    const result = createAnalysisResult({

        status: 'SKIPPED',

        reason: 'AI_DISABLED'
    });

    assert.deepEqual(

        Object.keys(result).sort(),

        [

            'schemaVersion',

            'analyzerVersion',

            'promptVersion',

            'responseSchemaVersion',

            'generatedAt',

            'status',

            'reason',

            'provider',

            'model',

            'durationMs',

            'evidenceSummary',

            'analysis',

            'error'

        ].sort()
    );

    assert.equal(
        result.schemaVersion,
        RESULT_SCHEMA_VERSION
    );

    assert.equal(
        result.analyzerVersion,
        ANALYZER_VERSION
    );

    assert.equal(
        result.promptVersion,
        PROMPT_VERSION
    );

    assert.equal(
        result.responseSchemaVersion,
        RESPONSE_SCHEMA_VERSION
    );

    assert.equal(result.provider, null);

    assert.equal(result.model, null);

    assert.equal(result.durationMs, 0);

    assert.equal(result.evidenceSummary, null);

    assert.equal(result.analysis, null);

    assert.equal(result.error, null);
});


test('TC_AI_ANL_004 | Generate valid ISO timestamp', () => {

    const result = createAnalysisResult({

        status: 'SKIPPED'
    });

    assert.ok(

        Number.isFinite(
            Date.parse(result.generatedAt)
        )
    );

    assert.equal(

        new Date(
            result.generatedAt
        ).toISOString(),

        result.generatedAt
    );
});


test('TC_AI_ANL_005 | Reject invalid environment configuration', () => {

    for (const env of [
        null,
        [],
        'invalid',
        123,
        true
    ]) {

        assert.throws(

            () => createFailureAnalyzer({ env }),

            hasAnalyzerError(
                'INVALID_CONFIGURATION'
            )
        );
    }
});


test('TC_AI_ANL_006 | Reject invalid analyzer dependencies', () => {

    assert.throws(

        () => createFailureAnalyzer({

            evidenceBuilder: null
        }),

        hasAnalyzerError(
            'INVALID_DEPENDENCY'
        )
    );

    assert.throws(

        () => createFailureAnalyzer({

            providerFactory: 'invalid'
        }),

        hasAnalyzerError(
            'INVALID_DEPENDENCY'
        )
    );
});


// ========================================
// PROVIDER RESULT VALIDATION TESTS
// ========================================

test('TC_AI_ANL_007 | Accept valid provider result', () => {

    assert.equal(

        validateProviderResult(
            createProviderResult()
        ),

        true
    );
});


test('TC_AI_ANL_008 | Reject invalid provider result objects', () => {

    for (const result of [
        null,
        undefined,
        [],
        '',
        123
    ]) {

        assert.throws(

            () => validateProviderResult(result),

            hasAnalyzerError(
                'INVALID_PROVIDER_RESULT'
            )
        );
    }
});


test('TC_AI_ANL_009 | Reject invalid provider metadata', () => {

    const invalidResults = [

        {
            provider: 'unknown'
        },

        {
            model: 'unknown-model'
        },

        {
            skipped: true
        },

        {
            reason: 'NO_FAILURES'
        }
    ];

    for (const overrides of invalidResults) {

        const result = {

            ...createProviderResult(),

            ...overrides
        };

        assert.throws(

            () => validateProviderResult(result),

            hasAnalyzerError(
                'INVALID_PROVIDER_RESULT'
            )
        );
    }
});


test('TC_AI_ANL_010 | Reject invalid provider response text', () => {

    for (const responseText of [
        null,
        undefined,
        '',
        '   ',
        123
    ]) {

        const result = {

            ...createProviderResult(),

            responseText
        };

        assert.throws(

            () => validateProviderResult(result),

            hasAnalyzerError(
                'INVALID_PROVIDER_RESULT'
            )
        );
    }
});


test('TC_AI_ANL_011 | Reject invalid provider duration', () => {

    for (const durationMs of [
        -1,
        1.5,
        Infinity,
        NaN,
        '100',
        null
    ]) {

        const result = {

            ...createProviderResult(),

            durationMs
        };

        assert.throws(

            () => validateProviderResult(result),

            hasAnalyzerError(
                'INVALID_PROVIDER_RESULT'
            )
        );
    }
});


// ========================================
// SKIPPED ANALYSIS WORKFLOWS
// ========================================

test('TC_AI_ANL_012 | Skip analysis when AI is disabled', async () => {

    const analyzer = createTestAnalyzer({

        env: {
            AI_ENABLED: 'false'
        }
    });

    const result =
        await analyzer.analyzeFailures(
            'synthetic-results'
        );

    assert.equal(result.status, 'SKIPPED');

    assert.equal(result.reason, 'AI_DISABLED');

    assert.equal(result.analysis, null);

    assert.equal(result.error, null);

    assert.equal(result.durationMs, 0);
});


test('TC_AI_ANL_013 | Avoid dependencies when AI is disabled', async () => {

    let evidenceCalls = 0;

    let providerCalls = 0;

    const analyzer = createTestAnalyzer({

        env: {
            AI_ENABLED: 'false'
        },

        evidenceBuilder: () => {

            evidenceCalls++;

            throw new Error(
                'Evidence should not be collected'
            );
        },

        providerFactory: () => {

            providerCalls++;

            throw new Error(
                'Provider should not be created'
            );
        }
    });

    const result =
        await analyzer.analyzeFailures(
            'synthetic-results'
        );

    assert.equal(result.status, 'SKIPPED');

    assert.equal(evidenceCalls, 0);

    assert.equal(providerCalls, 0);
});


test('TC_AI_ANL_014 | Skip analysis when no failures exist', async () => {

    const analyzer = createTestAnalyzer({

        evidenceBuilder: () =>
            createEvidence([])
    });

    const result =
        await analyzer.analyzeFailures(
            'synthetic-results'
        );

    assert.equal(result.status, 'SKIPPED');

    assert.equal(result.reason, 'NO_FAILURES');

    assert.equal(
        result.evidenceSummary.collectedFailures,
        0
    );

    assert.equal(result.analysis, null);

    assert.equal(result.error, null);
});


test('TC_AI_ANL_015 | Avoid provider creation for zero failures', async () => {

    let providerCalls = 0;

    const analyzer = createTestAnalyzer({

        evidenceBuilder: () =>
            createEvidence([]),

        providerFactory: () => {

            providerCalls++;

            throw new Error(
                'Provider should not be created'
            );
        }
    });

    const result =
        await analyzer.analyzeFailures(
            'synthetic-results'
        );

    assert.equal(result.status, 'SKIPPED');

    assert.equal(result.reason, 'NO_FAILURES');

    assert.equal(providerCalls, 0);
});


// ========================================
// SUCCESSFUL ANALYSIS WORKFLOWS
// ========================================

test('TC_AI_ANL_016 | Complete valid failure analysis', async () => {

    const analyzer = createTestAnalyzer();

    const result =
        await analyzer.analyzeFailures(
            'synthetic-results'
        );

    assert.equal(result.status, 'COMPLETED');

    assert.equal(result.reason, null);

    assert.equal(result.provider, 'gemini');

    assert.equal(
        result.model,
        'gemini-3.5-flash-lite'
    );

    assert.equal(result.error, null);

    assert.deepEqual(
        result.analysis,
        createResponse()
    );

    assert.ok(
        Number.isSafeInteger(result.durationMs)
    );

    assert.ok(result.durationMs >= 0);
});


test('TC_AI_ANL_017 | Analyze multiple failed test cases', async () => {

    const ids = [
        'TC_LOGIN_001',
        'TC_LOGIN_002',
        'TC_LOGIN_003'
    ];

    const analyzer = createTestAnalyzer({

        evidenceBuilder: () =>
            createEvidence(ids),

        providerFactory: () => ({

            analyzeEvidence: async () =>
                createProviderResult(
                    createResponse(ids)
                )
        })
    });

    const result =
        await analyzer.analyzeFailures(
            'synthetic-results'
        );

    assert.equal(result.status, 'COMPLETED');

    assert.equal(
        result.analysis.summary.totalAnalyzed,
        3
    );

    assert.deepEqual(

        result.analysis.analyses.map(
            entry => entry.testCaseId
        ),

        ids
    );
});


test('TC_AI_ANL_018 | Preserve validated evidence summary', async () => {

    const evidence = createEvidence();

    const analyzer = createTestAnalyzer({

        evidenceBuilder: () => evidence
    });

    const result =
        await analyzer.analyzeFailures(
            'synthetic-results'
        );

    assert.deepEqual(

        result.evidenceSummary,

        evidence.summary
    );

    assert.notEqual(

        result.evidenceSummary,

        evidence.summary
    );
});


test('TC_AI_ANL_019 | Forward directory and evidence correctly', async () => {

    const evidence = createEvidence();

    let capturedDirectory;

    let capturedEvidence;

    const analyzer = createTestAnalyzer({

        evidenceBuilder: directory => {

            capturedDirectory = directory;

            return evidence;
        },

        providerFactory: () => ({

            analyzeEvidence: async payload => {

                capturedEvidence = payload;

                return createProviderResult();
            }
        })
    });

    const result =
        await analyzer.analyzeFailures(
            'synthetic-results'
        );

    assert.equal(result.status, 'COMPLETED');

    assert.equal(
        capturedDirectory,
        'synthetic-results'
    );

    assert.deepEqual(
        capturedEvidence,
        evidence
    );
});


test('TC_AI_ANL_020 | Execute each dependency exactly once', async () => {

    let evidenceCalls = 0;

    let factoryCalls = 0;

    let analysisCalls = 0;

    const analyzer = createTestAnalyzer({

        evidenceBuilder: () => {

            evidenceCalls++;

            return createEvidence();
        },

        providerFactory: () => {

            factoryCalls++;

            return {

                analyzeEvidence: async () => {

                    analysisCalls++;

                    return createProviderResult();
                }
            };
        }
    });

    const result =
        await analyzer.analyzeFailures(
            'synthetic-results'
        );

    assert.equal(result.status, 'COMPLETED');

    assert.equal(evidenceCalls, 1);

    assert.equal(factoryCalls, 1);

    assert.equal(analysisCalls, 1);
});


// ========================================
// EVIDENCE FAILURE WORKFLOWS
// ========================================

test('TC_AI_ANL_021 | Reject invalid results directory argument', async () => {

    const analyzer = createTestAnalyzer();

    for (const directory of [
        null,
        undefined,
        '',
        '   ',
        123
    ]) {

        const result =
            await analyzer.analyzeFailures(
                directory
            );

        assertFailedResult(

            result,

            'INVALID_RESULTS_DIRECTORY'
        );
    }
});


test('TC_AI_ANL_022 | Handle evidence collection failure', async () => {

    const analyzer = createTestAnalyzer({

        evidenceBuilder: () => {

            throw new Error(
                'Synthetic collection failure'
            );
        }
    });

    const result =
        await analyzer.analyzeFailures(
            'synthetic-results'
        );

    assertFailedResult(

        result,

        'EVIDENCE_COLLECTION_FAILED'
    );
});


test('TC_AI_ANL_023 | Reject invalid collected evidence', async () => {

    const evidence = createEvidence();

    evidence.schemaVersion = 'invalid';

    const analyzer = createTestAnalyzer({

        evidenceBuilder: () => evidence
    });

    const result =
        await analyzer.analyzeFailures(
            'synthetic-results'
        );

    assertFailedResult(

        result,

        'INVALID_EVIDENCE'
    );
});


test('TC_AI_ANL_024 | Block provider when evidence is invalid', async () => {

    let providerCalls = 0;

    const analyzer = createTestAnalyzer({

        evidenceBuilder: () => ({}),

        providerFactory: () => {

            providerCalls++;

            return {};
        }
    });

    const result =
        await analyzer.analyzeFailures(
            'synthetic-results'
        );

    assertFailedResult(

        result,

        'INVALID_EVIDENCE'
    );

    assert.equal(providerCalls, 0);
});


// ========================================
// PROVIDER FAILURE WORKFLOWS
// ========================================

test('TC_AI_ANL_025 | Reject unsupported AI provider', async () => {

    const env = createEnv();

    env.AI_PROVIDER = 'unknown';

    const analyzer = createTestAnalyzer({

        env
    });

    const result =
        await analyzer.analyzeFailures(
            'synthetic-results'
        );

    assertFailedResult(

        result,

        'INVALID_PROVIDER'
    );
});


test('TC_AI_ANL_026 | Reject invalid provider implementation', async () => {

    for (const provider of [
        null,
        undefined,
        {},
        {
            analyzeEvidence: 'invalid'
        }
    ]) {

        const analyzer = createTestAnalyzer({

            providerFactory: () => provider
        });

        const result =
            await analyzer.analyzeFailures(
                'synthetic-results'
            );

        assertFailedResult(

            result,

            'INVALID_PROVIDER_RESULT'
        );
    }
});


test('TC_AI_ANL_027 | Handle provider rate limit without retry', async () => {

    let analysisCalls = 0;

    const analyzer = createTestAnalyzer({

        providerFactory: () => ({

            analyzeEvidence: async () => {

                analysisCalls++;

                throw new GeminiProviderError(

                    'RATE_LIMIT_EXCEEDED',

                    'Synthetic quota failure',

                    429
                );
            }
        })
    });

    const result =
        await analyzer.analyzeFailures(
            'synthetic-results'
        );

    assertFailedResult(

        result,

        'RATE_LIMIT_EXCEEDED'
    );

    assert.equal(analysisCalls, 1);
});


test('TC_AI_ANL_028 | Handle provider request timeout', async () => {

    const analyzer = createTestAnalyzer({

        providerFactory: () => ({

            analyzeEvidence: async () => {

                throw new GeminiProviderError(

                    'REQUEST_TIMEOUT',

                    'Synthetic timeout'
                );
            }
        })
    });

    const result =
        await analyzer.analyzeFailures(
            'synthetic-results'
        );

    assertFailedResult(

        result,

        'REQUEST_TIMEOUT'
    );
});


test('TC_AI_ANL_029 | Handle provider authentication failure', async () => {

    const analyzer = createTestAnalyzer({

        providerFactory: () => ({

            analyzeEvidence: async () => {

                throw new GeminiProviderError(

                    'AUTHENTICATION_FAILURE',

                    'Synthetic authentication error',

                    403
                );
            }
        })
    });

    const result =
        await analyzer.analyzeFailures(
            'synthetic-results'
        );

    assertFailedResult(

        result,

        'AUTHENTICATION_FAILURE'
    );
});


test('TC_AI_ANL_030 | Handle provider service unavailable failure', async () => {

    const analyzer = createTestAnalyzer({

        providerFactory: () => ({

            analyzeEvidence: async () => {

                throw new GeminiProviderError(

                    'SERVICE_UNAVAILABLE',

                    'Synthetic service failure',

                    503
                );
            }
        })
    });

    const result =
        await analyzer.analyzeFailures(
            'synthetic-results'
        );

    assertFailedResult(

        result,

        'SERVICE_UNAVAILABLE'
    );
});


// ========================================
// AI RESPONSE VALIDATION WORKFLOWS
// ========================================

test('TC_AI_ANL_031 | Reject malformed AI-generated JSON', async () => {

    const analyzer = createTestAnalyzer({

        providerFactory: () => ({

            analyzeEvidence: async () => ({

                ...createProviderResult(),

                responseText: '{"invalid":'
            })
        })
    });

    const result =
        await analyzer.analyzeFailures(
            'synthetic-results'
        );

    assertFailedResult(

        result,

        'INVALID_AI_RESPONSE'
    );
});


test('TC_AI_ANL_032 | Reject invented AI test case IDs', async () => {

    const response = createResponse();

    response.analyses[0].testCaseId =
        'TC_LOGIN_999';

    const analyzer = createTestAnalyzer({

        providerFactory: () => ({

            analyzeEvidence: async () =>
                createProviderResult(response)
        })
    });

    const result =
        await analyzer.analyzeFailures(
            'synthetic-results'
        );

    assertFailedResult(

        result,

        'INVALID_AI_RESPONSE'
    );
});


test('TC_AI_ANL_033 | Reject inconsistent AI summary', async () => {

    const response = createResponse();

    response.summary.totalAnalyzed = 99;

    const analyzer = createTestAnalyzer({

        providerFactory: () => ({

            analyzeEvidence: async () =>
                createProviderResult(response)
        })
    });

    const result =
        await analyzer.analyzeFailures(
            'synthetic-results'
        );

    assertFailedResult(

        result,

        'INVALID_AI_RESPONSE'
    );
});


test('TC_AI_ANL_034 | Preserve evidence summary after AI failure', async () => {

    const evidence = createEvidence();

    const analyzer = createTestAnalyzer({

        evidenceBuilder: () => evidence,

        providerFactory: () => ({

            analyzeEvidence: async () => {

                throw new GeminiProviderError(

                    'REQUEST_TIMEOUT',

                    'Synthetic timeout'
                );
            }
        })
    });

    const result =
        await analyzer.analyzeFailures(
            'synthetic-results'
        );

    assertFailedResult(

        result,

        'REQUEST_TIMEOUT'
    );

    assert.deepEqual(

        result.evidenceSummary,

        evidence.summary
    );
});


// ========================================
// SECURITY AND ERROR NORMALIZATION
// ========================================

test('TC_AI_ANL_035 | Exclude sensitive provider error messages', async () => {

    const secret = 'synthetic-private-secret';

    const analyzer = createTestAnalyzer({

        providerFactory: () => ({

            analyzeEvidence: async () => {

                throw new GeminiProviderError(

                    'COMMUNICATION_FAILURE',

                    `Sensitive error: ${secret}`
                );
            }
        })
    });

    const result =
        await analyzer.analyzeFailures(
            'synthetic-results'
        );

    assertFailedResult(

        result,

        'COMMUNICATION_FAILURE'
    );

    assert.ok(

        !JSON.stringify(result).includes(secret)
    );
});


test('TC_AI_ANL_036 | Normalize unknown provider error codes', () => {

    const result = normalizeAnalysisError(

        new GeminiProviderError(

            'UNAPPROVED_ERROR',

            'Synthetic sensitive message'
        )
    );

    assert.equal(

        result.code,

        'PROVIDER_FAILURE'
    );

    assert.ok(

        !result.message.includes(
            'Synthetic sensitive message'
        )
    );
});


test('TC_AI_ANL_037 | Normalize unexpected internal errors', async () => {

    const analyzer = createTestAnalyzer({

        providerFactory: () => {

            throw new Error(
                'Synthetic internal secret'
            );
        }
    });

    const result =
        await analyzer.analyzeFailures(
            'synthetic-results'
        );

    assertFailedResult(

        result,

        'ANALYSIS_FAILURE'
    );

    assert.ok(

        !JSON.stringify(result).includes(
            'Synthetic internal secret'
        )
    );
});


test('TC_AI_ANL_038 | Exclude raw provider response and credentials', async () => {

    const analyzer = createTestAnalyzer({

        providerFactory: () => ({

            analyzeEvidence: async () => ({

                ...createProviderResult(),

                apiKey: 'synthetic-private-key',

                rawResponse: 'synthetic-raw-response'
            })
        })
    });

    const result =
        await analyzer.analyzeFailures(
            'synthetic-results'
        );

    assert.equal(result.status, 'COMPLETED');

    const serialized = JSON.stringify(result);

    assert.ok(

        !serialized.includes(
            'synthetic-private-key'
        )
    );

    assert.ok(

        !serialized.includes(
            'synthetic-raw-response'
        )
    );

    assert.equal(

        Object.hasOwn(result, 'responseText'),

        false
    );
});


test('TC_AI_ANL_039 | Preserve original evidence object', async () => {

    const evidence = createEvidence();

    const original = structuredClone(evidence);

    const analyzer = createTestAnalyzer({

        evidenceBuilder: () => evidence
    });

    const result =
        await analyzer.analyzeFailures(
            'synthetic-results'
        );

    assert.equal(result.status, 'COMPLETED');

    assert.deepEqual(evidence, original);
});


// ========================================
// COMPLETE MOCK PROVIDER INTEGRATION
// ========================================

test('TC_AI_ANL_040 | Execute analyzer with real provider and mocked HTTP', async () => {

    let requestCount = 0;

    let capturedBody;

    const evidence = createEvidence();

    const expectedResponse = createResponse();

    const analyzer = createFailureAnalyzer({

        env: createEnv(),

        evidenceBuilder: () => evidence,

        providerFactory: ({ env }) =>

            createGeminiProvider({

                env,

                fetchImpl: async (url, options) => {

                    requestCount++;

                    capturedBody = JSON.parse(
                        options.body
                    );

                    return new Response(

                        JSON.stringify({

                            candidates: [

                                {
                                    finishReason: 'STOP',

                                    content: {

                                        parts: [

                                            {
                                                text: JSON.stringify(
                                                    expectedResponse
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
            })
    });

    const result =
        await analyzer.analyzeFailures(
            'synthetic-results'
        );

    assert.equal(requestCount, 1);

    assert.equal(result.status, 'COMPLETED');

    assert.deepEqual(

        result.analysis,

        expectedResponse
    );

    assert.deepEqual(

        JSON.parse(
            capturedBody.contents[0].parts[0].text
        ),

        evidence
    );

    assert.ok(

        capturedBody.systemInstruction.parts[0].text
            .includes('EVIDENCE RULES:')
    );
});
