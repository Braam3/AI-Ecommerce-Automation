
/**
 * AI Evidence Sanitizer Unit Tests
 *
 * Validates restricted evidence generation,
 * sensitive data exclusion and input validation.
 *
 * All credentials used below are synthetic.
 */

const { test } = require('node:test');
const assert = require('node:assert/strict');

const {
    extractFailureSignals,
    sanitizeAttachments,
    sanitizeFailureEvidence,
    sanitizeCollectedEvidence
} = require('../ai/collectors/evidenceSanitizer');


// Generate synthetic failure evidence
function createEvidence(
    testCaseId = 'TC_LOGIN_001',
    status = 'failed'
) {
    return {
        testCaseId,
        testName: `${testCaseId} | Sample test`,
        status,
        durationMs: 1500,

        metadata: {
            epic: 'E-Commerce',
            feature: 'Authentication',
            story: 'Login',
            severity: 'normal'
        },

        failure: {
            message: '[ENVIRONMENT_FAILURE] HTTP 503',
            trace: 'Synthetic stack trace'
        },

        attachments: [
            {
                name: 'Screenshot',
                type: 'image/png'
            },
            {
                name: 'Execution Log',
                type: 'application/x-ndjson'
            }
        ]
    };
}


// TC_AI_SAN_001
test('TC_AI_SAN_001 | Sanitize valid evidence', () => {
    const result = sanitizeFailureEvidence(
        createEvidence()
    );

    assert.equal(result.testCaseId, 'TC_LOGIN_001');
    assert.equal(result.module, 'LOGIN');
    assert.equal(result.status, 'failed');
    assert.equal(result.durationMs, 1500);

    assert.deepEqual(
        Object.keys(result).sort(),
        [
            'testCaseId',
            'module',
            'status',
            'durationMs',
            'failureSignals',
            'availableEvidence'
        ].sort()
    );
});


// TC_AI_SAN_002
test('TC_AI_SAN_002 | Exclude sensitive credentials', () => {
    const evidence = createEvidence();

    const sensitiveValues = [
        'synthetic@example.com',
        'DummyPassword987',
        'synthetic-secret-token',
        '4111111111111111',
        'DummyApiKey123'
    ];

    evidence.failure.message = `
        Email: ${sensitiveValues[0]}
        Password: ${sensitiveValues[1]}
        Token: ${sensitiveValues[2]}
        Card: ${sensitiveValues[3]}
        API Key: ${sensitiveValues[4]}
        HTTP 503
    `;

    evidence.testName = sensitiveValues[0];
    evidence.metadata.feature = sensitiveValues[1];
    evidence.extraSecret = sensitiveValues[4];

    evidence.attachments.push({
        name: sensitiveValues[2],
        type: sensitiveValues[3]
    });

    const result = sanitizeFailureEvidence(evidence);
    const serialized = JSON.stringify(result);

    for (const value of sensitiveValues) {
        assert.equal(
            serialized.includes(value),
            false
        );
    }

    assert.deepEqual(
        result.failureSignals.httpStatusHints,
        [503]
    );
});


// TC_AI_SAN_003
test('TC_AI_SAN_003 | Exclude raw trace and URL', () => {
    const evidence = createEvidence();

    evidence.failure.trace =
        'D:/private/project/login.spec.js:45';

    evidence.failure.message =
        'https://example.com/login?token=dummy-token';

    const result = sanitizeFailureEvidence(evidence);
    const serialized = JSON.stringify(result);

    assert.equal(
        serialized.includes('D:/private'),
        false
    );

    assert.equal(
        serialized.includes('https://'),
        false
    );

    assert.equal(
        serialized.includes('dummy-token'),
        false
    );

    assert.equal(
        Object.hasOwn(result, 'failure'),
        false
    );
});


// TC_AI_SAN_004
test('TC_AI_SAN_004 | Reject unknown test ID', () => {
    assert.throws(
        () => sanitizeFailureEvidence(
            createEvidence('TC_UNKNOWN_999')
        ),
        /Unapproved test case ID/
    );

    assert.throws(
        () => sanitizeFailureEvidence(
            createEvidence('TC_LOGIN_999')
        ),
        /Unapproved test case ID/
    );
});


// TC_AI_SAN_005
test('TC_AI_SAN_005 | Reject invalid status', () => {
    assert.throws(
        () => sanitizeFailureEvidence(
            createEvidence('TC_LOGIN_001', 'passed')
        ),
        /Invalid failure status/
    );
});


// TC_AI_SAN_006
test('TC_AI_SAN_006 | Extract HTTP status hints', () => {
    const result = extractFailureSignals({
        message: 'HTTP 503 HTTP 500 HTTP 503 HTTP 404',
        trace: 'HTTP status: 502'
    });

    assert.deepEqual(
        result.httpStatusHints,
        [500, 502, 503]
    );
});


// TC_AI_SAN_007
test('TC_AI_SAN_007 | Extract approved classifications', () => {
    const result = extractFailureSignals({
        message: '[ENVIRONMENT_FAILURE]',
        trace: '[UNKNOWN_FAILURE]'
    });

    assert.deepEqual(
        result.classifications,
        ['ENVIRONMENT_FAILURE']
    );
});


// TC_AI_SAN_008
test('TC_AI_SAN_008 | Detect timeout and assertion signals', () => {
    const result = extractFailureSignals({
        message: 'Assertion failed after timeout',
        trace: ''
    });

    assert.equal(result.timeoutMentioned, true);
    assert.equal(result.assertionMentioned, true);
});


// TC_AI_SAN_009
test('TC_AI_SAN_009 | Filter approved attachments', () => {
    const result = sanitizeAttachments([
        { name: 'Screenshot' },
        { name: 'Execution Log' },
        { name: 'Private Credentials' },
        { name: 'Unknown Attachment' }
    ]);

    assert.deepEqual(
        result,
        ['Screenshot', 'Execution Log']
    );
});


// TC_AI_SAN_010
test('TC_AI_SAN_010 | Remove duplicate attachments', () => {
    const result = sanitizeAttachments([
        { name: 'Screenshot' },
        { name: 'screenshot' },
        { name: 'Screenshot' },
        { name: 'Video' }
    ]);

    assert.deepEqual(
        result,
        ['Screenshot', 'Video']
    );
});


// TC_AI_SAN_011
test('TC_AI_SAN_011 | Handle invalid duration', () => {
    const invalidDurations = [
        -100,
        Infinity,
        NaN,
        '1500',
        86400001,
        1.5
    ];

    for (const duration of invalidDurations) {
        const evidence = createEvidence();
        evidence.durationMs = duration;

        assert.equal(
            sanitizeFailureEvidence(evidence).durationMs,
            null
        );
    }
});


// TC_AI_SAN_012
test('TC_AI_SAN_012 | Handle missing optional evidence', () => {
    const result = sanitizeFailureEvidence({
        testCaseId: 'TC_LOGIN_001',
        status: 'failed'
    });

    assert.equal(result.durationMs, null);
    assert.deepEqual(result.availableEvidence, []);

    assert.deepEqual(result.failureSignals, {
        classifications: [],
        httpStatusHints: [],
        timeoutMentioned: false,
        assertionMentioned: false
    });
});


// TC_AI_SAN_013
test('TC_AI_SAN_013 | Sanitize multiple failures', () => {
    const result = sanitizeCollectedEvidence({
        failures: [
            createEvidence('TC_LOGIN_001', 'failed'),
            createEvidence('TC_CHK_005', 'broken')
        ]
    });

    assert.equal(result.schemaVersion, '1.0.0');

    assert.deepEqual(result.summary, {
        collectedFailures: 2,
        failed: 1,
        broken: 1
    });

    assert.equal(result.failures.length, 2);
    assert.equal(result.failures[1].module, 'CHK');
});


// TC_AI_SAN_014
test('TC_AI_SAN_014 | Handle zero failures', () => {
    const result = sanitizeCollectedEvidence({
        failures: []
    });

    assert.deepEqual(result.summary, {
        collectedFailures: 0,
        failed: 0,
        broken: 0
    });

    assert.deepEqual(result.failures, []);
});


// TC_AI_SAN_015
test('TC_AI_SAN_015 | Reject duplicate test IDs', () => {
    assert.throws(
        () => sanitizeCollectedEvidence({
            failures: [
                createEvidence('TC_LOGIN_001'),
                createEvidence('TC_LOGIN_001')
            ]
        }),
        /Duplicate failed test case ID/
    );
});


// TC_AI_SAN_016
test('TC_AI_SAN_016 | Reject invalid input', () => {
    assert.throws(
        () => sanitizeFailureEvidence(null),
        /Invalid failure evidence/
    );

    assert.throws(
        () => sanitizeFailureEvidence([]),
        /Invalid failure evidence/
    );

    assert.throws(
        () => sanitizeCollectedEvidence({}),
        /Invalid collected evidence/
    );
});


// TC_AI_SAN_017
test('TC_AI_SAN_017 | Reject excessive failure count', () => {
    const failures = Array.from(
        { length: 36 },
        () => createEvidence()
    );

    assert.throws(
        () => sanitizeCollectedEvidence({ failures }),
        /Failure count exceeds approved scope/
    );
});


// TC_AI_SAN_018
test('TC_AI_SAN_018 | Preserve original raw evidence', () => {
    const evidence = createEvidence();

    const original = structuredClone(evidence);

    sanitizeFailureEvidence(evidence);

    assert.deepEqual(evidence, original);
});
