
/**
 * AI Evidence Service Unit and Integration Tests
 *
 * Validates evidence merging, structured environment
 * evidence, data restrictions and summary calculation.
 *
 * All test data is synthetic.
 * No browser execution or external API calls.
 */

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const {
    validateEnvironmentEvidence,
    mergeEvidence,
    buildAnalysisEvidence
} = require('../ai/services/evidenceService');


// Create synthetic general failure evidence
function createFailure(
    testCaseId = 'TC_LOGIN_001',
    status = 'failed'
) {
    return {
        testCaseId,

        testName: `${testCaseId} | Synthetic test`,

        status,

        durationMs: 1500,

        metadata: {
            epic: 'E-Commerce',
            feature: 'Authentication',
            story: 'Login',
            severity: 'normal'
        },

        failure: {
            message: '[ENVIRONMENT_FAILURE]',
            trace: 'Synthetic stack trace'
        },

        attachments: [
            {
                name: 'Environment Errors',
                type: 'application/json'
            }
        ]
    };
}


// Create synthetic structured environment evidence
function createEnvironment(
    testCaseId = 'TC_LOGIN_001'
) {
    return {
        testCaseId,
        evidenceAvailable: true,
        errorCount: 1,
        httpStatuses: [503]
    };
}


// Create general collector output
function createCollectedEvidence(
    failures = [createFailure()]
) {
    return {
        schemaVersion: '1.0.0',
        failures
    };
}


// Create environment collector output
function createEnvironmentOutput(
    failures = [createEnvironment()]
) {
    return {
        schemaVersion: '1.0.0',
        failures
    };
}


// TC_AI_SVC_001
test('TC_AI_SVC_001 | Validate available environment evidence', () => {
    const result = validateEnvironmentEvidence(
        createEnvironment()
    );

    assert.deepEqual(result, {
        evidenceAvailable: true,
        errorCount: 1,
        httpStatuses: [503]
    });
});


// TC_AI_SVC_002
test('TC_AI_SVC_002 | Validate unavailable evidence', () => {
    const result = validateEnvironmentEvidence({
        evidenceAvailable: false,
        errorCount: null,
        httpStatuses: []
    });

    assert.deepEqual(result, {
        evidenceAvailable: false,
        errorCount: null,
        httpStatuses: []
    });
});


// TC_AI_SVC_003
test('TC_AI_SVC_003 | Reject invalid evidence objects', () => {
    const invalidEvidence = [
        null,
        [],
        {},
        'invalid',

        {
            evidenceAvailable: 'true',
            errorCount: 1,
            httpStatuses: [503]
        },

        {
            evidenceAvailable: true,
            errorCount: 1,
            httpStatuses: '503'
        }
    ];

    for (const evidence of invalidEvidence) {
        assert.throws(
            () => validateEnvironmentEvidence(evidence),
            /Invalid environment evidence/
        );
    }
});


// TC_AI_SVC_004
test('TC_AI_SVC_004 | Reject inconsistent unavailable evidence', () => {
    const invalidEvidence = [
        {
            evidenceAvailable: false,
            errorCount: 0,
            httpStatuses: []
        },

        {
            evidenceAvailable: false,
            errorCount: null,
            httpStatuses: [503]
        }
    ];

    for (const evidence of invalidEvidence) {
        assert.throws(
            () => validateEnvironmentEvidence(evidence),
            /Inconsistent unavailable environment evidence/
        );
    }
});


// TC_AI_SVC_005
test('TC_AI_SVC_005 | Reject invalid error counts', () => {
    const invalidCounts = [
        0,
        -1,
        1001,
        1.5,
        NaN,
        Infinity,
        '1',
        null
    ];

    for (const errorCount of invalidCounts) {
        assert.throws(
            () => validateEnvironmentEvidence({
                ...createEnvironment(),
                errorCount
            }),
            /Invalid environment error count/
        );
    }
});


// TC_AI_SVC_006
test('TC_AI_SVC_006 | Reject invalid HTTP collections', () => {
    const invalidCollections = [
        [],

        [500, 503],

        Array.from(
            { length: 101 },
            () => 503
        )
    ];

    for (const httpStatuses of invalidCollections) {
        assert.throws(
            () => validateEnvironmentEvidence({
                ...createEnvironment(),
                httpStatuses
            }),
            /Invalid environment HTTP status collection/
        );
    }
});


// TC_AI_SVC_007
test('TC_AI_SVC_007 | Reject invalid HTTP statuses', () => {
    const invalidStatuses = [
        200,
        404,
        499,
        600,
        '503',
        503.5,
        null,
        NaN
    ];

    for (const status of invalidStatuses) {
        assert.throws(
            () => validateEnvironmentEvidence({
                ...createEnvironment(),
                httpStatuses: [status]
            }),
            /Invalid environment HTTP status/
        );
    }
});


// TC_AI_SVC_008
test('TC_AI_SVC_008 | Reject duplicate HTTP statuses', () => {
    assert.throws(
        () => validateEnvironmentEvidence({
            ...createEnvironment(),
            errorCount: 2,
            httpStatuses: [503, 503]
        }),
        /Duplicate environment HTTP status/
    );
});


// TC_AI_SVC_009
test('TC_AI_SVC_009 | Sort HTTP statuses', () => {
    const result = validateEnvironmentEvidence({
        ...createEnvironment(),
        errorCount: 3,
        httpStatuses: [503, 500, 502]
    });

    assert.deepEqual(
        result.httpStatuses,
        [500, 502, 503]
    );
});


// TC_AI_SVC_010
test('TC_AI_SVC_010 | Exclude unapproved fields', () => {
    const result = validateEnvironmentEvidence({
        ...createEnvironment(),

        url: 'https://example.com/private',

        password: 'DummyPassword123',

        token: 'dummy-secret-token',

        message: 'Synthetic sensitive message'
    });

    assert.deepEqual(result, {
        evidenceAvailable: true,
        errorCount: 1,
        httpStatuses: [503]
    });
});


// TC_AI_SVC_011
test('TC_AI_SVC_011 | Merge valid evidence', () => {
    const result = mergeEvidence(
        createCollectedEvidence(),
        createEnvironmentOutput()
    );

    assert.equal(result.schemaVersion, '1.1.0');

    assert.equal(
        result.failures.length,
        1
    );

    assert.equal(
        result.failures[0].testCaseId,
        'TC_LOGIN_001'
    );

    assert.equal(
        result.failures[0].module,
        'LOGIN'
    );

    assert.deepEqual(
        result.failures[0].environmentEvidence,
        {
            evidenceAvailable: true,
            errorCount: 1,
            httpStatuses: [503]
        }
    );
});


// TC_AI_SVC_012
test('TC_AI_SVC_012 | Preserve separate HTTP signals', () => {
    const result = mergeEvidence(
        createCollectedEvidence(),
        createEnvironmentOutput()
    );

    const failure = result.failures[0];

    assert.deepEqual(
        failure.failureSignals.httpStatusHints,
        []
    );

    assert.deepEqual(
        failure.environmentEvidence.httpStatuses,
        [503]
    );

    assert.deepEqual(
        failure.failureSignals.classifications,
        ['ENVIRONMENT_FAILURE']
    );
});


// TC_AI_SVC_013
test('TC_AI_SVC_013 | Calculate combined summary', () => {
    const collected = createCollectedEvidence([
        createFailure('TC_LOGIN_001', 'failed'),
        createFailure('TC_CHK_005', 'broken'),
        createFailure('TC_CHK_006', 'failed')
    ]);

    const environment = createEnvironmentOutput([
        createEnvironment('TC_LOGIN_001'),

        {
            ...createEnvironment('TC_CHK_005'),
            errorCount: 2,
            httpStatuses: [500, 503]
        },

        {
            testCaseId: 'TC_CHK_006',
            evidenceAvailable: false,
            errorCount: null,
            httpStatuses: []
        }
    ]);

    const result = mergeEvidence(
        collected,
        environment
    );

    assert.deepEqual(result.summary, {
        collectedFailures: 3,
        failed: 2,
        broken: 1,
        withEnvironmentEvidence: 2,
        totalEnvironmentErrors: 3
    });
});


// TC_AI_SVC_014
test('TC_AI_SVC_014 | Handle zero failures', () => {
    const result = mergeEvidence(
        createCollectedEvidence([]),
        createEnvironmentOutput([])
    );

    assert.deepEqual(result.summary, {
        collectedFailures: 0,
        failed: 0,
        broken: 0,
        withEnvironmentEvidence: 0,
        totalEnvironmentErrors: 0
    });

    assert.deepEqual(
        result.failures,
        []
    );
});


// TC_AI_SVC_015
test('TC_AI_SVC_015 | Reject unexpected test IDs', () => {
    assert.throws(
        () => mergeEvidence(
            createCollectedEvidence(),

            createEnvironmentOutput([
                createEnvironment('TC_CHK_005')
            ])
        ),
        /Unexpected environment test case ID/
    );
});


// TC_AI_SVC_016
test('TC_AI_SVC_016 | Reject duplicate test IDs', () => {
    assert.throws(
        () => mergeEvidence(
            createCollectedEvidence(),

            createEnvironmentOutput([
                createEnvironment(),
                createEnvironment()
            ])
        ),
        /Duplicate environment test case ID/
    );
});


// TC_AI_SVC_017
test('TC_AI_SVC_017 | Reject missing matching results', () => {
    assert.throws(
        () => mergeEvidence(
            createCollectedEvidence(),
            createEnvironmentOutput([])
        ),
        /Missing matching environment result/
    );
});


// TC_AI_SVC_018
test('TC_AI_SVC_018 | Reject invalid collector output', () => {
    const invalidOutputs = [
        null,
        {},
        [],
        { failures: 'invalid' }
    ];

    for (const output of invalidOutputs) {
        assert.throws(
            () => mergeEvidence(
                createCollectedEvidence(),
                output
            ),
            /Invalid environment collector output/
        );
    }
});


// TC_AI_SVC_019
test('TC_AI_SVC_019 | Reject excessive failure count', () => {
    const environment = createEnvironmentOutput(
        Array.from(
            { length: 36 },
            () => createEnvironment()
        )
    );

    assert.throws(
        () => mergeEvidence(
            createCollectedEvidence(),
            environment
        ),
        /Environment failure count exceeds approved scope/
    );
});


// TC_AI_SVC_020
test('TC_AI_SVC_020 | Preserve original evidence', () => {
    const collected = createCollectedEvidence();

    const environment = createEnvironmentOutput();

    const originalCollected =
        structuredClone(collected);

    const originalEnvironment =
        structuredClone(environment);

    mergeEvidence(
        collected,
        environment
    );

    assert.deepEqual(
        collected,
        originalCollected
    );

    assert.deepEqual(
        environment,
        originalEnvironment
    );
});


// TC_AI_SVC_021
test('TC_AI_SVC_021 | Execute end-to-end evidence workflow', t => {
    const directory = fs.realpathSync(
        fs.mkdtempSync(
            path.join(os.tmpdir(), 'ai-service-test-')
        )
    );

    // Remove temporary synthetic files
    t.after(() => {
        fs.rmSync(directory, {
            recursive: true,
            force: true
        });
    });

    // Create synthetic Allure result
    const result = {
        name: 'TC_LOGIN_001 | Synthetic login test',

        status: 'failed',

        start: 1000,

        stop: 2500,

        labels: [],

        statusDetails: {
            message: '[ENVIRONMENT_FAILURE]',
            trace: 'DummyPassword123'
        },

        steps: [
            {
                attachments: [
                    {
                        name: 'Environment Errors',

                        type: 'application/json',

                        source: 'sample-attachment.json'
                    }
                ]
            }
        ]
    };

    fs.writeFileSync(
        path.join(directory, 'login-result.json'),
        JSON.stringify(result),
        'utf8'
    );

    // Create structured environment attachment
    fs.writeFileSync(
        path.join(
            directory,
            'sample-attachment.json'
        ),

        JSON.stringify([
            {
                status: 503,

                message: 'Synthetic server error',

                url: 'https://example.com/private',

                token: 'dummy-secret-token'
            }
        ]),

        'utf8'
    );

    // Execute all evidence components together
    const evidence =
        buildAnalysisEvidence(directory);

    assert.deepEqual(evidence.summary, {
        collectedFailures: 1,
        failed: 1,
        broken: 0,
        withEnvironmentEvidence: 1,
        totalEnvironmentErrors: 1
    });

    assert.equal(
        evidence.failures[0].durationMs,
        1500
    );

    assert.deepEqual(
        evidence.failures[0].environmentEvidence,
        {
            evidenceAvailable: true,
            errorCount: 1,
            httpStatuses: [503]
        }
    );

    // Verify sensitive data is excluded
    const serialized = JSON.stringify(evidence);

    const excludedValues = [
        'DummyPassword123',
        'dummy-secret-token',
        'https://example.com/private',
        'sample-attachment.json',
        'Synthetic server error'
    ];

    for (const value of excludedValues) {
        assert.equal(
            serialized.includes(value),
            false
        );
    }
});
