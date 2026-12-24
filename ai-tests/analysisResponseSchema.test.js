
/**
 * AI Analysis Response Schema Unit Tests
 *
 * Validates AI-generated response structure,
 * test case IDs, summary consistency,
 * field boundaries and invalid input handling.
 *
 * All responses and evidence are synthetic.
 * No actual API requests are performed.
 */

const { test } = require('node:test');
const assert = require('node:assert/strict');

const {
    AnalysisResponseValidationError,
    validateAnalysisResponse,
    parseAnalysisResponse
} = require('../ai/schemas/analysisResponseSchema');

const {
    FAILURE_CATEGORIES
} = require('../ai/prompts/failureAnalysisPrompt');


// ========================================
// REUSABLE SYNTHETIC TEST DATA
// ========================================

function createFailure(
    testCaseId = 'TC_LOGIN_001'
) {

    return {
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
    };
}


// Create valid outbound evidence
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

        failures: ids.map(
            id => createFailure(id)
        )
    };
}


// Create valid synthetic AI analysis
function createAnalysis(
    testCaseId = 'TC_LOGIN_001'
) {

    return {
        testCaseId,

        category: 'ENVIRONMENT',

        confidence: 'MEDIUM',

        observations: [
            'Structured environment evidence contains HTTP 503.'
        ],

        probableCause:
            'Temporary service unavailability may have contributed to the failure.',

        recommendedActions: [
            'Review application service health.',
            'Inspect relevant execution evidence.'
        ],

        investigationPriority: 'HIGH',

        limitations: [
            'The exact backend root cause is not confirmed.'
        ]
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
        schemaVersion: '1.0.0',

        promptVersion: '1.0.0',

        summary: {

            totalAnalyzed: ids.length,

            categoryCounts,

            overallAssessment:
                'Review the supplied failure evidence.'
        },

        analyses: ids.map(
            id => createAnalysis(id)
        )
    };
}


// Verify controlled validation errors
function isValidationError(error) {

    return (
        error instanceof AnalysisResponseValidationError &&
        error.code === 'INVALID_AI_RESPONSE'
    );
}


// Reusable invalid response assertion
function assertInvalidResponse(
    response,
    evidence = createEvidence()
) {

    assert.throws(

        () => validateAnalysisResponse(
            response,
            evidence
        ),

        isValidationError
    );
}


// ========================================
// POSITIVE VALIDATION TESTS
// ========================================

test('TC_AI_RSP_001 | Accept valid AI response', () => {

    assert.equal(

        validateAnalysisResponse(
            createResponse(),
            createEvidence()
        ),

        true
    );
});


test('TC_AI_RSP_002 | Accept multiple analysis entries', () => {

    const ids = [
        'TC_LOGIN_001',
        'TC_LOGIN_002',
        'TC_LOGIN_003'
    ];

    assert.equal(

        validateAnalysisResponse(
            createResponse(ids),
            createEvidence(ids)
        ),

        true
    );
});


test('TC_AI_RSP_003 | Accept zero failure response', () => {

    assert.equal(

        validateAnalysisResponse(
            createResponse([]),
            createEvidence([])
        ),

        true
    );
});


test('TC_AI_RSP_004 | Accept different analysis ordering', () => {

    const ids = [
        'TC_LOGIN_001',
        'TC_LOGIN_002'
    ];

    const response = createResponse(ids);

    response.analyses.reverse();

    assert.equal(

        validateAnalysisResponse(
            response,
            createEvidence(ids)
        ),

        true
    );
});


test('TC_AI_RSP_005 | Accept mixed failure categories', () => {

    const ids = [
        'TC_LOGIN_001',
        'TC_LOGIN_002'
    ];

    const response = createResponse(ids);

    response.analyses[1].category = 'UNKNOWN';

    response.summary.categoryCounts.ENVIRONMENT = 1;

    response.summary.categoryCounts.UNKNOWN = 1;

    assert.equal(

        validateAnalysisResponse(
            response,
            createEvidence(ids)
        ),

        true
    );
});


// ========================================
// ROOT STRUCTURE AND VERSION TESTS
// ========================================

test('TC_AI_RSP_006 | Reject invalid response objects', () => {

    for (const value of [
        null,
        undefined,
        [],
        '',
        123,
        true
    ]) {

        assertInvalidResponse(value);
    }
});


test('TC_AI_RSP_007 | Reject unexpected root fields', () => {

    const response = createResponse();

    response.extraField = 'Unexpected data';

    assertInvalidResponse(response);
});


test('TC_AI_RSP_008 | Reject missing required fields', () => {

    for (const field of [
        'schemaVersion',
        'promptVersion',
        'summary',
        'analyses'
    ]) {

        const response = createResponse();

        delete response[field];

        assertInvalidResponse(response);
    }
});


test('TC_AI_RSP_009 | Reject unsupported schema version', () => {

    const response = createResponse();

    response.schemaVersion = '2.0.0';

    assertInvalidResponse(response);
});


test('TC_AI_RSP_010 | Reject unexpected prompt version', () => {

    const response = createResponse();

    response.promptVersion = '2.0.0';

    assertInvalidResponse(response);
});


test('TC_AI_RSP_011 | Reject invalid original evidence', () => {

    const evidence = createEvidence();

    evidence.schemaVersion = 'invalid';

    assertInvalidResponse(
        createResponse(),
        evidence
    );
});


// ========================================
// TEST CASE ID VALIDATION
// ========================================

test('TC_AI_RSP_012 | Reject imaginary test case IDs', () => {

    const response = createResponse();

    response.analyses[0].testCaseId =
        'TC_UNKNOWN_999';

    assertInvalidResponse(response);
});


test('TC_AI_RSP_013 | Reject IDs absent from supplied evidence', () => {

    const response = createResponse();

    response.analyses[0].testCaseId =
        'TC_LOGIN_002';

    assertInvalidResponse(response);
});


test('TC_AI_RSP_014 | Reject duplicate analysis IDs', () => {

    const ids = [
        'TC_LOGIN_001',
        'TC_LOGIN_002'
    ];

    const response = createResponse(ids);

    response.analyses[1].testCaseId =
        'TC_LOGIN_001';

    assertInvalidResponse(
        response,
        createEvidence(ids)
    );
});


test('TC_AI_RSP_015 | Reject missing analysis entries', () => {

    const ids = [
        'TC_LOGIN_001',
        'TC_LOGIN_002'
    ];

    assertInvalidResponse(
        createResponse(['TC_LOGIN_001']),
        createEvidence(ids)
    );
});


test('TC_AI_RSP_016 | Reject additional analysis entries', () => {

    const response = createResponse([
        'TC_LOGIN_001',
        'TC_LOGIN_002'
    ]);

    assertInvalidResponse(response);
});


// ========================================
// ANALYSIS FIELD VALIDATION
// ========================================

test('TC_AI_RSP_017 | Reject invalid failure category', () => {

    const response = createResponse();

    response.analyses[0].category =
        'INVALID_CATEGORY';

    assertInvalidResponse(response);
});


test('TC_AI_RSP_018 | Reject invalid confidence levels', () => {

    for (const value of [
        'CERTAIN',
        'high',
        100,
        null
    ]) {

        const response = createResponse();

        response.analyses[0].confidence = value;

        assertInvalidResponse(response);
    }
});


test('TC_AI_RSP_019 | Reject invalid investigation priority', () => {

    const response = createResponse();

    response.analyses[0].investigationPriority =
        'CRITICAL';

    assertInvalidResponse(response);
});


test('TC_AI_RSP_020 | Reject missing analysis fields', () => {

    const fields = Object.keys(
        createAnalysis()
    );

    for (const field of fields) {

        const response = createResponse();

        delete response.analyses[0][field];

        assertInvalidResponse(response);
    }
});


test('TC_AI_RSP_021 | Reject unexpected analysis fields', () => {

    const response = createResponse();

    response.analyses[0].extraField =
        'Unexpected field';

    assertInvalidResponse(response);
});


test('TC_AI_RSP_022 | Reject invalid text values', () => {

    for (const value of [
        '',
        '   ',
        null,
        undefined,
        123,
        {},
        []
    ]) {

        const response = createResponse();

        response.analyses[0].probableCause = value;

        assertInvalidResponse(response);
    }
});


// ========================================
// BOUNDARY VALIDATION TESTS
// ========================================

test('TC_AI_RSP_023 | Accept maximum text boundaries', () => {

    const response = createResponse();

    response.analyses[0].observations = [
        'x'.repeat(299)
    ];

    response.analyses[0].recommendedActions = [
        'x'.repeat(299)
    ];

    response.analyses[0].limitations = [
        'x'.repeat(299)
    ];

    response.analyses[0].probableCause =
        'x'.repeat(499);

    response.summary.overallAssessment =
        'x'.repeat(999);

    assert.equal(

        validateAnalysisResponse(
            response,
            createEvidence()
        ),

        true
    );
});


test('TC_AI_RSP_024 | Reject oversized text fields', () => {

    const fields = [
        'observations',
        'recommendedActions',
        'limitations'
    ];

    for (const field of fields) {

        const response = createResponse();

        response.analyses[0][field] = [
            'x'.repeat(300)
        ];

        assertInvalidResponse(response);
    }

    const causeResponse = createResponse();

    causeResponse.analyses[0].probableCause =
        'x'.repeat(500);

    assertInvalidResponse(causeResponse);

    const summaryResponse = createResponse();

    summaryResponse.summary.overallAssessment =
        'x'.repeat(1000);

    assertInvalidResponse(summaryResponse);
});


test('TC_AI_RSP_025 | Accept maximum text array boundaries', () => {

    const response = createResponse();

    response.analyses[0].observations =
        Array.from(
            { length: 5 },
            (_, index) => `Observation ${index}`
        );

    response.analyses[0].recommendedActions =
        Array.from(
            { length: 5 },
            (_, index) => `Action ${index}`
        );

    response.analyses[0].limitations =
        Array.from(
            { length: 3 },
            (_, index) => `Limitation ${index}`
        );

    assert.equal(

        validateAnalysisResponse(
            response,
            createEvidence()
        ),

        true
    );
});


test('TC_AI_RSP_026 | Reject invalid text array sizes', () => {

    const boundaries = [
        ['observations', 6],
        ['recommendedActions', 6],
        ['limitations', 4]
    ];

    for (const [field, count] of boundaries) {

        const emptyResponse = createResponse();

        emptyResponse.analyses[0][field] = [];

        assertInvalidResponse(emptyResponse);

        const oversizedResponse = createResponse();

        oversizedResponse.analyses[0][field] =
            Array.from(
                { length: count },
                (_, index) => `Entry ${index}`
            );

        assertInvalidResponse(oversizedResponse);
    }
});


test('TC_AI_RSP_027 | Reject duplicate text entries', () => {

    const response = createResponse();

    response.analyses[0].observations = [
        'Repeated observation',
        'Repeated observation'
    ];

    assertInvalidResponse(response);
});


test('TC_AI_RSP_028 | Reject more than 35 analysis entries', () => {

    const response = createResponse();

    response.analyses = Array.from(
        { length: 36 },
        () => createAnalysis()
    );

    assertInvalidResponse(response);
});


// ========================================
// SUMMARY CONSISTENCY TESTS
// ========================================

test('TC_AI_RSP_029 | Reject incorrect total analysis count', () => {

    const response = createResponse();

    response.summary.totalAnalyzed = 2;

    assertInvalidResponse(response);
});


test('TC_AI_RSP_030 | Reject incorrect category counts', () => {

    const response = createResponse();

    response.summary.categoryCounts.ENVIRONMENT = 0;

    response.summary.categoryCounts.UNKNOWN = 1;

    assertInvalidResponse(response);
});


test('TC_AI_RSP_031 | Reject invalid category count values', () => {

    for (const value of [
        -1,
        1.5,
        '1',
        null,
        Infinity
    ]) {

        const response = createResponse();

        response.summary.categoryCounts.ENVIRONMENT =
            value;

        assertInvalidResponse(response);
    }
});


test('TC_AI_RSP_032 | Reject missing or extra category fields', () => {

    const missingResponse = createResponse();

    delete missingResponse.summary.categoryCounts.UNKNOWN;

    assertInvalidResponse(missingResponse);

    const extraResponse = createResponse();

    extraResponse.summary.categoryCounts.OTHER = 0;

    assertInvalidResponse(extraResponse);
});


test('TC_AI_RSP_033 | Reject unexpected summary fields', () => {

    const response = createResponse();

    response.summary.extraField = 'Unexpected';

    assertInvalidResponse(response);
});


// ========================================
// SECURITY-RELATED STRUCTURE TESTS
// ========================================

test('TC_AI_RSP_034 | Reject control characters', () => {

    for (const character of [
        '\u0000',
        '\n',
        '\r',
        '\t',
        '\u007F'
    ]) {

        const response = createResponse();

        response.analyses[0].probableCause =
            `Invalid${character}text`;

        assertInvalidResponse(response);
    }
});


test('TC_AI_RSP_035 | Reject unexpected sensitive fields', () => {

    const response = createResponse();

    response.analyses[0].password =
        'synthetic-password';

    assert.throws(

        () => validateAnalysisResponse(
            response,
            createEvidence()
        ),

        error => {

            assert.ok(isValidationError(error));

            assert.ok(
                !error.message.includes(
                    'synthetic-password'
                )
            );

            return true;
        }
    );
});


test('TC_AI_RSP_036 | Reject accessor properties', () => {

    const response = createResponse();

    let getterExecuted = false;

    Object.defineProperty(
        response.analyses[0],
        'probableCause',
        {
            enumerable: true,

            get() {

                getterExecuted = true;

                return 'Unexpected getter';
            }
        }
    );

    assertInvalidResponse(response);

    assert.equal(getterExecuted, false);
});


test('TC_AI_RSP_037 | Reject symbol properties', () => {

    const response = createResponse();

    response[Symbol('unexpected')] = true;

    assertInvalidResponse(response);
});


test('TC_AI_RSP_038 | Reject sparse or modified arrays', () => {

    const sparseResponse = createResponse();

    sparseResponse.analyses[0].observations =
        new Array(1);

    assertInvalidResponse(sparseResponse);

    const modifiedResponse = createResponse();

    modifiedResponse.analyses[0].observations.extra =
        'Unexpected property';

    assertInvalidResponse(modifiedResponse);
});


// ========================================
// JSON PARSING TESTS
// ========================================

test('TC_AI_RSP_039 | Parse valid AI JSON response', () => {

    const response = createResponse();

    const parsed = parseAnalysisResponse(

        JSON.stringify(response),

        createEvidence()
    );

    assert.deepEqual(parsed, response);
});


test('TC_AI_RSP_040 | Reject malformed JSON response', () => {

    assert.throws(

        () => parseAnalysisResponse(
            '{"invalid":',
            createEvidence()
        ),

        isValidationError
    );
});


test('TC_AI_RSP_041 | Reject Markdown wrapped JSON', () => {

    const responseText =
        '```json\n' +
        JSON.stringify(createResponse()) +
        '\n```';

    assert.throws(

        () => parseAnalysisResponse(
            responseText,
            createEvidence()
        ),

        isValidationError
    );
});


test('TC_AI_RSP_042 | Reject empty or invalid response text', () => {

    for (const value of [
        '',
        '   ',
        null,
        undefined,
        123,
        {}
    ]) {

        assert.throws(

            () => parseAnalysisResponse(
                value,
                createEvidence()
            ),

            isValidationError
        );
    }
});


test('TC_AI_RSP_043 | Reject oversized raw JSON response', () => {

    const responseText = 'x'.repeat(
        256 * 1024 + 1
    );

    assert.throws(

        () => parseAnalysisResponse(
            responseText,
            createEvidence()
        ),

        error => {

            assert.ok(isValidationError(error));

            assert.ok(
                error.message.includes('size limit')
            );

            return true;
        }
    );
});


test('TC_AI_RSP_044 | Reject additional text outside JSON', () => {

    const responseText =
        'Here is the analysis: ' +
        JSON.stringify(createResponse());

    assert.throws(

        () => parseAnalysisResponse(
            responseText,
            createEvidence()
        ),

        isValidationError
    );
});


test('TC_AI_RSP_045 | Preserve original response and evidence', () => {

    const response = createResponse();

    const evidence = createEvidence();

    const originalResponse = structuredClone(
        response
    );

    const originalEvidence = structuredClone(
        evidence
    );

    validateAnalysisResponse(
        response,
        evidence
    );

    assert.deepEqual(
        response,
        originalResponse
    );

    assert.deepEqual(
        evidence,
        originalEvidence
    );
});
