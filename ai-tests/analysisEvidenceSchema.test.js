
/**
 * AI Analysis Evidence Schema Unit Tests
 *
 * Validates the final outbound evidence payload
 * before future transmission to an AI provider.
 *
 * All test data is synthetic.
 * No external API calls or browser execution.
 */

const { test } = require('node:test');
const assert = require('node:assert/strict');

const {
    validateAnalysisEvidence,
    serializeAnalysisEvidence
} = require('../ai/schemas/analysisEvidenceSchema');


// Create a valid synthetic failure record
function createFailure() {
    return {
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
            'Screenshot',
            'Video',
            'Trace',
            'Execution Log',
            'Environment Errors'
        ],

        environmentEvidence: {
            evidenceAvailable: true,

            errorCount: 1,

            httpStatuses: [503]
        }
    };
}


// Create a valid synthetic analysis payload
function createPayload() {
    return {
        schemaVersion: '1.1.0',

        generatedAt: '2026-12-23T00:00:00.000Z',

        summary: {
            collectedFailures: 1,

            failed: 1,

            broken: 0,

            withEnvironmentEvidence: 1,

            totalEnvironmentErrors: 1
        },

        failures: [
            createFailure()
        ]
    };
}


// TC_AI_SCH_001
test('TC_AI_SCH_001 | Accept valid payload', () => {
    assert.equal(
        validateAnalysisEvidence(createPayload()),
        true
    );
});


// TC_AI_SCH_002
test('TC_AI_SCH_002 | Accept zero failures', () => {
    const payload = createPayload();

    payload.failures = [];

    payload.summary = {
        collectedFailures: 0,
        failed: 0,
        broken: 0,
        withEnvironmentEvidence: 0,
        totalEnvironmentErrors: 0
    };

    assert.equal(
        validateAnalysisEvidence(payload),
        true
    );
});


// TC_AI_SCH_003
test('TC_AI_SCH_003 | Reject invalid payload objects', () => {
    const invalidPayloads = [
        null,
        undefined,
        [],
        'invalid',
        123,
        new Date(),
        Object.create(null)
    ];

    for (const payload of invalidPayloads) {
        assert.throws(
            () => validateAnalysisEvidence(payload),
            /Expected a plain object/
        );
    }
});


// TC_AI_SCH_004
test('TC_AI_SCH_004 | Reject unexpected root fields', () => {
    const payload = createPayload();

    payload.apiKey = 'dummy-api-key';

    assert.throws(
        () => validateAnalysisEvidence(payload),
        /Unexpected or missing object fields/
    );
});


// TC_AI_SCH_005
test('TC_AI_SCH_005 | Reject missing required fields', () => {
    const payload = createPayload();

    delete payload.summary;

    assert.throws(
        () => validateAnalysisEvidence(payload),
        /Unexpected or missing object fields/
    );
});


// TC_AI_SCH_006
test('TC_AI_SCH_006 | Reject unsupported schema version', () => {
    const payload = createPayload();

    payload.schemaVersion = '2.0.0';

    assert.throws(
        () => validateAnalysisEvidence(payload),
        /Unsupported schema version/
    );
});


// TC_AI_SCH_007
test('TC_AI_SCH_007 | Reject invalid timestamp', () => {
    const invalidTimestamps = [
        null,
        123456,
        'invalid-date',
        '2026-02-30T00:00:00.000Z',
        '2026-12-23',
        '2026-12-23T00:00:00Z'
    ];

    for (const generatedAt of invalidTimestamps) {
        const payload = createPayload();

        payload.generatedAt = generatedAt;

        assert.throws(
            () => validateAnalysisEvidence(payload),
            /Invalid generation timestamp/
        );
    }
});


// TC_AI_SCH_008
test('TC_AI_SCH_008 | Reject unapproved test IDs', () => {
    const invalidIds = [
        'UNKNOWN_TC',
        'TC_LOGIN_999',
        'TC_UNKNOWN_001',
        'TC_LOGIN_006',
        null
    ];

    for (const testCaseId of invalidIds) {
        const payload = createPayload();

        payload.failures[0].testCaseId = testCaseId;

        assert.throws(
            () => validateAnalysisEvidence(payload),
            /Unapproved test case ID/
        );
    }
});


// TC_AI_SCH_009
test('TC_AI_SCH_009 | Reject incorrect module mapping', () => {
    const payload = createPayload();

    payload.failures[0].module = 'CHK';

    assert.throws(
        () => validateAnalysisEvidence(payload),
        /Invalid test module mapping/
    );
});


// TC_AI_SCH_010
test('TC_AI_SCH_010 | Reject invalid failure status', () => {
    const invalidStatuses = [
        'passed',
        'skipped',
        'unknown',
        null
    ];

    for (const status of invalidStatuses) {
        const payload = createPayload();

        payload.failures[0].status = status;

        assert.throws(
            () => validateAnalysisEvidence(payload),
            /Invalid failure status/
        );
    }
});


// TC_AI_SCH_011
test('TC_AI_SCH_011 | Reject invalid duration', () => {
    const invalidDurations = [
        -1,
        86400001,
        1.5,
        '1500',
        NaN,
        Infinity
    ];

    for (const durationMs of invalidDurations) {
        const payload = createPayload();

        payload.failures[0].durationMs = durationMs;

        assert.throws(
            () => validateAnalysisEvidence(payload),
            /Invalid execution duration/
        );
    }
});


// TC_AI_SCH_012
test('TC_AI_SCH_012 | Reject invalid classifications', () => {
    const payload = createPayload();

    payload.failures[0]
        .failureSignals.classifications = [
            'UNKNOWN_FAILURE'
        ];

    assert.throws(
        () => validateAnalysisEvidence(payload),
        /Invalid or duplicate enum value/
    );
});


// TC_AI_SCH_013
test('TC_AI_SCH_013 | Reject invalid HTTP hints', () => {
    const invalidHints = [
        [404],
        [600],
        ['503'],
        [503, 503],
        [503, 500],
        [503.5]
    ];

    for (const httpStatusHints of invalidHints) {
        const payload = createPayload();

        payload.failures[0]
            .failureSignals.httpStatusHints =
                httpStatusHints;

        assert.throws(
            () => validateAnalysisEvidence(payload),
            /Invalid HTTP status collection/
        );
    }
});


// TC_AI_SCH_014
test('TC_AI_SCH_014 | Reject invalid signal flags', () => {
    const payload = createPayload();

    payload.failures[0]
        .failureSignals.timeoutMentioned = 'false';

    assert.throws(
        () => validateAnalysisEvidence(payload),
        /Invalid failure signal flags/
    );
});


// TC_AI_SCH_015
test('TC_AI_SCH_015 | Reject unapproved attachment names', () => {
    const payload = createPayload();

    payload.failures[0].availableEvidence.push(
        'Private Credentials'
    );

    assert.throws(
        () => validateAnalysisEvidence(payload),
        /Invalid or duplicate enum value/
    );
});


// TC_AI_SCH_016
test('TC_AI_SCH_016 | Reject duplicate enum values', () => {
    const payload = createPayload();

    payload.failures[0].availableEvidence.push(
        'Screenshot'
    );

    assert.throws(
        () => validateAnalysisEvidence(payload),
        /Invalid or duplicate enum value/
    );
});


// TC_AI_SCH_017
test('TC_AI_SCH_017 | Reject invalid environment evidence', () => {
    const invalidEvidence = [
        {
            evidenceAvailable: 'true',
            errorCount: 1,
            httpStatuses: [503]
        },

        {
            evidenceAvailable: true,
            errorCount: 0,
            httpStatuses: [503]
        },

        {
            evidenceAvailable: true,
            errorCount: 1001,
            httpStatuses: [503]
        },

        {
            evidenceAvailable: true,
            errorCount: 1,
            httpStatuses: []
        },

        {
            evidenceAvailable: true,
            errorCount: 1,
            httpStatuses: [500, 503]
        },

        {
            evidenceAvailable: false,
            errorCount: 1,
            httpStatuses: [503]
        }
    ];

    for (const environmentEvidence of invalidEvidence) {
        const payload = createPayload();

        payload.failures[0].environmentEvidence =
            environmentEvidence;

        assert.throws(
            () => validateAnalysisEvidence(payload),
            /Invalid AI analysis payload/
        );
    }
});


// TC_AI_SCH_018
test('TC_AI_SCH_018 | Reject inconsistent attachment evidence', () => {
    const payload = createPayload();

    payload.failures[0].availableEvidence =
        payload.failures[0].availableEvidence.filter(
            name => name !== 'Environment Errors'
        );

    assert.throws(
        () => validateAnalysisEvidence(payload),
        /Inconsistent environment attachment evidence/
    );
});


// TC_AI_SCH_019
test('TC_AI_SCH_019 | Reject inconsistent summary', () => {
    const summaryFields = [
        'collectedFailures',
        'failed',
        'broken',
        'withEnvironmentEvidence',
        'totalEnvironmentErrors'
    ];

    for (const field of summaryFields) {
        const payload = createPayload();

        payload.summary[field] += 1;

        assert.throws(
            () => validateAnalysisEvidence(payload),
            /Inconsistent payload summary/
        );
    }
});


// TC_AI_SCH_020
test('TC_AI_SCH_020 | Reject duplicate test IDs', () => {
    const payload = createPayload();

    payload.failures.push(
        createFailure()
    );

    assert.throws(
        () => validateAnalysisEvidence(payload),
        /Duplicate failed test case ID/
    );
});


// TC_AI_SCH_021
test('TC_AI_SCH_021 | Reject excessive failure count', () => {
    const payload = createPayload();

    payload.failures = Array.from(
        { length: 36 },
        () => createFailure()
    );

    assert.throws(
        () => validateAnalysisEvidence(payload),
        /Invalid array/
    );
});


// TC_AI_SCH_022
test('TC_AI_SCH_022 | Reject nested sensitive fields', () => {
    const targets = [
        payload => payload.failures[0],

        payload => payload.failures[0].failureSignals,

        payload => payload.failures[0].environmentEvidence,

        payload => payload.summary
    ];

    for (const getTarget of targets) {
        const payload = createPayload();

        getTarget(payload).password =
            'DummyPassword123';

        assert.throws(
            () => validateAnalysisEvidence(payload),
            /Unexpected or missing object fields/
        );
    }
});


// TC_AI_SCH_023
test('TC_AI_SCH_023 | Reject unsafe object properties', () => {
    const payload = createPayload();

    let getterCalled = false;

    Object.defineProperty(
        payload,
        'schemaVersion',
        {
            enumerable: true,

            get() {
                getterCalled = true;

                return '1.1.0';
            }
        }
    );

    assert.throws(
        () => validateAnalysisEvidence(payload),
        /Invalid object property/
    );

    assert.equal(
        getterCalled,
        false
    );

    const symbolPayload = createPayload();

    symbolPayload[Symbol('hidden')] =
        'dummy-secret';

    assert.throws(
        () => validateAnalysisEvidence(symbolPayload),
        /Unexpected or missing object fields/
    );
});


// TC_AI_SCH_024
test('TC_AI_SCH_024 | Reject invalid array structures', () => {
    const sparsePayload = createPayload();

    sparsePayload.failures = new Array(1);

    assert.throws(
        () => validateAnalysisEvidence(sparsePayload),
        /Unexpected array properties/
    );

    const extraPropertyPayload = createPayload();

    extraPropertyPayload.failures.secret =
        'dummy-secret';

    assert.throws(
        () => validateAnalysisEvidence(extraPropertyPayload),
        /Unexpected array properties/
    );

    const accessorPayload = createPayload();

    Object.defineProperty(
        accessorPayload.failures,
        '0',
        {
            enumerable: true,

            get() {
                return createFailure();
            }
        }
    );

    assert.throws(
        () => validateAnalysisEvidence(accessorPayload),
        /Invalid array entry/
    );
});


// TC_AI_SCH_025
test('TC_AI_SCH_025 | Serialize valid payload', () => {
    const payload = createPayload();

    const serialized =
        serializeAnalysisEvidence(payload);

    assert.equal(
        typeof serialized,
        'string'
    );

    assert.deepEqual(
        JSON.parse(serialized),
        payload
    );

    assert.ok(
        Buffer.byteLength(serialized, 'utf8') <=
        64 * 1024
    );
});


// TC_AI_SCH_026
test('TC_AI_SCH_026 | Reject invalid payload serialization', () => {
    const payload = createPayload();

    payload.rawTrace = 'Synthetic sensitive trace';

    assert.throws(
        () => serializeAnalysisEvidence(payload),
        /Unexpected or missing object fields/
    );
});


// TC_AI_SCH_027
test('TC_AI_SCH_027 | Preserve original payload', () => {
    const payload = createPayload();

    const original = structuredClone(payload);

    validateAnalysisEvidence(payload);

    serializeAnalysisEvidence(payload);

    assert.deepEqual(
        payload,
        original
    );
});


// TC_AI_SCH_028
test('TC_AI_SCH_028 | Accept unavailable environment evidence', () => {
    const payload = createPayload();

    payload.failures[0].environmentEvidence = {
        evidenceAvailable: false,
        errorCount: null,
        httpStatuses: []
    };

    payload.failures[0].availableEvidence =
        payload.failures[0].availableEvidence.filter(
            name => name !== 'Environment Errors'
        );

    payload.failures[0].durationMs = null;

    payload.summary.withEnvironmentEvidence = 0;

    payload.summary.totalEnvironmentErrors = 0;

    assert.equal(
        validateAnalysisEvidence(payload),
        true
    );
});
