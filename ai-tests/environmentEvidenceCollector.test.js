
/**
 * Environment Evidence Collector Unit Tests
 *
 * Validates structured HTTP evidence extraction,
 * file safety and sensitive information exclusion.
 *
 * All test data is synthetic.
 */

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const {
    readSafeJson,
    findEnvironmentAttachments,
    extractHttpStatuses,
    collectEnvironmentEvidence
} = require('../ai/collectors/environmentEvidenceCollector');


// Create an isolated temporary directory
function createTempDirectory(t) {
    const directory = fs.realpathSync(
        fs.mkdtempSync(
            path.join(os.tmpdir(), 'ai-env-test-')
        )
    );

    // Automatically remove synthetic test files
    t.after(() => {
        fs.rmSync(directory, {
            recursive: true,
            force: true
        });
    });

    return directory;
}


// Write synthetic JSON data
function writeJson(directory, fileName, data) {
    fs.writeFileSync(
        path.join(directory, fileName),
        JSON.stringify(data),
        'utf8'
    );
}


// Create synthetic environment error
function createEnvironmentError(status = 503) {
    return {
        message: 'Synthetic server error',
        status,
        url: 'https://example.com/login',
        method: 'POST',
        resourceType: 'document',
        requestType: 'navigation',
        timestamp: '2026-12-23T00:00:00.000Z'
    };
}


// Create synthetic Allure attachment
function createAttachment(
    source = 'sample-attachment.json'
) {
    return {
        name: 'Environment Errors',
        type: 'application/json',
        source
    };
}


// Create synthetic Allure result
function createResult(
    testCaseId = 'TC_LOGIN_001',
    status = 'failed',
    attachments = [createAttachment()]
) {
    return {
        name: `${testCaseId} | Sample test`,
        status,

        attachments: [],

        steps: [
            {
                name: 'Environment monitoring',
                attachments
            }
        ]
    };
}


// TC_AI_ENV_001
test('TC_AI_ENV_001 | Read valid JSON', t => {
    const directory = createTempDirectory(t);

    const data = [
        createEnvironmentError()
    ];

    writeJson(
        directory,
        'sample-attachment.json',
        data
    );

    assert.deepEqual(
        readSafeJson(
            directory,
            'sample-attachment.json'
        ),
        data
    );
});


// TC_AI_ENV_002
test('TC_AI_ENV_002 | Reject path traversal', t => {
    const directory = createTempDirectory(t);

    const unsafeNames = [
        '../private.json',
        '..\\private.json',
        '/private.json',
        'C:\\private.json',
        'folder/private.json'
    ];

    for (const fileName of unsafeNames) {
        assert.throws(
            () => readSafeJson(directory, fileName),
            /Unsafe JSON file name/
        );
    }
});


// TC_AI_ENV_003
test('TC_AI_ENV_003 | Reject missing file', t => {
    const directory = createTempDirectory(t);

    assert.throws(
        () => readSafeJson(
            directory,
            'missing-attachment.json'
        ),
        { code: 'ENOENT' }
    );
});


// TC_AI_ENV_004
test('TC_AI_ENV_004 | Reject oversized file', t => {
    const directory = createTempDirectory(t);

    fs.writeFileSync(
        path.join(directory, 'large-attachment.json'),
        Buffer.alloc(1024 * 1024 + 1)
    );

    assert.throws(
        () => readSafeJson(
            directory,
            'large-attachment.json'
        ),
        /Evidence file exceeds size limit/
    );
});


// TC_AI_ENV_005
test('TC_AI_ENV_005 | Reject malformed JSON', t => {
    const directory = createTempDirectory(t);

    fs.writeFileSync(
        path.join(directory, 'invalid-attachment.json'),
        '{ invalid JSON'
    );

    assert.throws(
        () => readSafeJson(
            directory,
            'invalid-attachment.json'
        ),
        /Invalid evidence JSON/
    );
});


// TC_AI_ENV_006
test('TC_AI_ENV_006 | Find nested attachments', () => {
    const attachment = createAttachment();

    const result = {
        attachments: [
            { name: 'Screenshot' }
        ],

        steps: [
            {
                steps: [
                    {
                        attachments: [attachment]
                    }
                ]
            }
        ]
    };

    assert.deepEqual(
        findEnvironmentAttachments(result),
        [attachment]
    );
});


// TC_AI_ENV_007
test('TC_AI_ENV_007 | Handle missing attachments', () => {
    assert.deepEqual(
        findEnvironmentAttachments({}),
        []
    );

    assert.deepEqual(
        findEnvironmentAttachments(null),
        []
    );
});


// TC_AI_ENV_008
test('TC_AI_ENV_008 | Extract HTTP statuses', () => {
    const result = extractHttpStatuses([
        createEnvironmentError(503),
        createEnvironmentError(500),
        createEnvironmentError(502)
    ]);

    assert.deepEqual(result, {
        errorCount: 3,
        httpStatuses: [500, 502, 503]
    });
});


// TC_AI_ENV_009
test('TC_AI_ENV_009 | Deduplicate HTTP statuses', () => {
    const result = extractHttpStatuses([
        createEnvironmentError(503),
        createEnvironmentError(503),
        createEnvironmentError(500)
    ]);

    assert.deepEqual(result, {
        errorCount: 3,
        httpStatuses: [500, 503]
    });
});


// TC_AI_ENV_010
test('TC_AI_ENV_010 | Reject invalid HTTP statuses', () => {
    const invalidStatuses = [
        200,
        404,
        600,
        '503',
        null,
        503.5,
        NaN
    ];

    for (const status of invalidStatuses) {
        assert.throws(
            () => extractHttpStatuses([
                createEnvironmentError(status)
            ]),
            /Invalid environment HTTP status/
        );
    }
});


// TC_AI_ENV_011
test('TC_AI_ENV_011 | Reject invalid error collection', () => {
    const invalidCollections = [
        null,
        {},
        [],
        'invalid',

        Array.from(
            { length: 1001 },
            () => createEnvironmentError()
        )
    ];

    for (const collection of invalidCollections) {
        assert.throws(
            () => extractHttpStatuses(collection),
            /Invalid environment error collection/
        );
    }
});


// TC_AI_ENV_012
test('TC_AI_ENV_012 | Collect failed and broken results', t => {
    const directory = createTempDirectory(t);

    writeJson(
        directory,
        'sample-attachment.json',
        [createEnvironmentError(503)]
    );

    writeJson(
        directory,
        'login-result.json',
        createResult('TC_LOGIN_001', 'failed')
    );

    writeJson(
        directory,
        'checkout-result.json',
        createResult('TC_CHK_005', 'broken')
    );

    const result = collectEnvironmentEvidence(directory);

    assert.deepEqual(result.summary, {
        totalFailedResults: 2,
        withEnvironmentEvidence: 2,
        totalEnvironmentErrors: 2
    });

    assert.deepEqual(
        result.failures.map(
            failure => failure.testCaseId
        ),
        ['TC_CHK_005', 'TC_LOGIN_001']
    );
});


// TC_AI_ENV_013
test('TC_AI_ENV_013 | Ignore passed results', t => {
    const directory = createTempDirectory(t);

    writeJson(
        directory,
        'passed-result.json',
        createResult('TC_LOGIN_001', 'passed')
    );

    const result = collectEnvironmentEvidence(directory);

    assert.deepEqual(result.summary, {
        totalFailedResults: 0,
        withEnvironmentEvidence: 0,
        totalEnvironmentErrors: 0
    });

    assert.deepEqual(result.failures, []);
});


// TC_AI_ENV_014
test('TC_AI_ENV_014 | Handle unavailable evidence', t => {
    const directory = createTempDirectory(t);

    writeJson(
        directory,
        'login-result.json',
        createResult('TC_LOGIN_001', 'failed', [])
    );

    const result = collectEnvironmentEvidence(directory);

    assert.deepEqual(result.failures[0], {
        testCaseId: 'TC_LOGIN_001',
        evidenceAvailable: false,
        errorCount: null,
        httpStatuses: []
    });
});


// TC_AI_ENV_015
test('TC_AI_ENV_015 | Reject duplicate failed IDs', t => {
    const directory = createTempDirectory(t);

    writeJson(
        directory,
        'first-result.json',
        createResult('TC_LOGIN_001', 'failed', [])
    );

    writeJson(
        directory,
        'second-result.json',
        createResult('TC_LOGIN_001', 'failed', [])
    );

    assert.throws(
        () => collectEnvironmentEvidence(directory),
        /Duplicate failed test case ID/
    );
});


// TC_AI_ENV_016
test('TC_AI_ENV_016 | Reject invalid attachment source', t => {
    const directory = createTempDirectory(t);

    writeJson(
        directory,
        'login-result.json',
        createResult(
            'TC_LOGIN_001',
            'failed',
            [createAttachment('../private.json')]
        )
    );

    assert.throws(
        () => collectEnvironmentEvidence(directory),
        /Invalid environment attachment/
    );
});


// TC_AI_ENV_017
test('TC_AI_ENV_017 | Reject invalid attachment type', t => {
    const directory = createTempDirectory(t);

    const attachment = createAttachment();

    attachment.type = 'text/plain';

    writeJson(
        directory,
        'login-result.json',
        createResult(
            'TC_LOGIN_001',
            'failed',
            [attachment]
        )
    );

    assert.throws(
        () => collectEnvironmentEvidence(directory),
        /Invalid environment attachment/
    );
});


// TC_AI_ENV_018
test('TC_AI_ENV_018 | Prevent duplicate attachment counting', t => {
    const directory = createTempDirectory(t);

    writeJson(
        directory,
        'sample-attachment.json',
        [createEnvironmentError(503)]
    );

    writeJson(
        directory,
        'login-result.json',
        createResult(
            'TC_LOGIN_001',
            'failed',
            [
                createAttachment(),
                createAttachment()
            ]
        )
    );

    const result = collectEnvironmentEvidence(directory);

    assert.equal(
        result.failures[0].errorCount,
        1
    );

    assert.deepEqual(
        result.failures[0].httpStatuses,
        [503]
    );
});


// TC_AI_ENV_019
test('TC_AI_ENV_019 | Exclude sensitive information', t => {
    const directory = createTempDirectory(t);

    const error = createEnvironmentError();

    error.message = 'DummyPassword123';
    error.url = 'https://example.com/?token=dummy-secret';
    error.email = 'synthetic@example.com';

    writeJson(
        directory,
        'sample-attachment.json',
        [error]
    );

    writeJson(
        directory,
        'login-result.json',
        createResult()
    );

    const result = collectEnvironmentEvidence(directory);

    const serialized = JSON.stringify(result);

    const sensitiveValues = [
        'DummyPassword123',
        'dummy-secret',
        'synthetic@example.com',
        'https://',
        'sample-attachment.json'
    ];

    for (const value of sensitiveValues) {
        assert.equal(
            serialized.includes(value),
            false
        );
    }

    assert.deepEqual(result.failures[0], {
        testCaseId: 'TC_LOGIN_001',
        evidenceAvailable: true,
        errorCount: 1,
        httpStatuses: [503]
    });
});


// TC_AI_ENV_020
test('TC_AI_ENV_020 | Reject empty results directory', t => {
    const directory = createTempDirectory(t);

    assert.throws(
        () => collectEnvironmentEvidence(directory),
        /Invalid result file count/
    );
});
