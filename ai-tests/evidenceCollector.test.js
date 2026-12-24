
/**
 * AI Evidence Collector Unit Tests
 *
 * Validates evidence collection using synthetic
 * Allure results without browser or AI API calls.
 */

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const {
    extractTestCaseId,
    getLabel,
    collectAttachmentMetadata,
    calculateDuration,
    buildFailureEvidence,
    collectFailureEvidence
} = require('../ai/collectors/evidenceCollector');


// Create isolated temporary test directory
function createTempDirectory(t) {
    const directory = fs.mkdtempSync(
        path.join(os.tmpdir(), 'ai-collector-test-')
    );

    // Automatically clean up synthetic test data
    t.after(() => {
        fs.rmSync(directory, {
            recursive: true,
            force: true
        });
    });

    return directory;
}


// Generate synthetic Allure result
function createResult(testCaseId, status = 'failed') {
    return {
        name: `${testCaseId} | Sample test`,
        status,
        start: 1000,
        stop: 2500,

        labels: [
            { name: 'epic', value: 'E-Commerce' },
            { name: 'feature', value: 'Authentication' },
            { name: 'story', value: 'Login' },
            { name: 'severity', value: 'normal' }
        ],

        statusDetails: {
            message: 'Sample assertion failure',
            trace: 'Sample stack trace'
        },

        attachments: [
            {
                name: 'Screenshot',
                type: 'image/png',
                source: 'sample-attachment.png'
            }
        ]
    };
}


// Write synthetic result JSON
function writeResult(directory, fileName, result) {
    fs.writeFileSync(
        path.join(directory, fileName),
        JSON.stringify(result),
        'utf8'
    );
}


// TC_AI_COL_001
test('TC_AI_COL_001 | Extract valid test case ID', () => {
    assert.equal(
        extractTestCaseId('TC_LOGIN_001 | Verify login'),
        'TC_LOGIN_001'
    );
});


// TC_AI_COL_002
test('TC_AI_COL_002 | Handle invalid test case ID', () => {
    assert.equal(
        extractTestCaseId('Invalid test name'),
        'UNKNOWN_TC'
    );

    assert.equal(
        extractTestCaseId(null),
        'UNKNOWN_TC'
    );
});


// TC_AI_COL_003
test('TC_AI_COL_003 | Extract Allure metadata', () => {
    const result = createResult('TC_LOGIN_001');

    assert.equal(
        getLabel(result.labels, 'feature'),
        'Authentication'
    );
});


// TC_AI_COL_004
test('TC_AI_COL_004 | Handle missing metadata', () => {
    assert.equal(getLabel([], 'feature'), null);
    assert.equal(getLabel(undefined, 'feature'), null);
});


// TC_AI_COL_005
test('TC_AI_COL_005 | Extract nested attachments', () => {
    const result = {
        attachments: [
            {
                name: 'Screenshot',
                type: 'image/png',
                source: 'sample.png'
            }
        ],

        steps: [
            {
                attachments: [
                    {
                        name: 'Execution Log',
                        type: 'application/x-ndjson'
                    }
                ],

                steps: [
                    {
                        attachments: [
                            {
                                name: 'Environment Errors',
                                type: 'application/json'
                            }
                        ]
                    }
                ]
            }
        ]
    };

    assert.deepEqual(
        collectAttachmentMetadata(result),
        [
            {
                name: 'Screenshot',
                type: 'image/png'
            },
            {
                name: 'Execution Log',
                type: 'application/x-ndjson'
            },
            {
                name: 'Environment Errors',
                type: 'application/json'
            }
        ]
    );
});


// TC_AI_COL_006
test('TC_AI_COL_006 | Calculate valid duration', () => {
    assert.equal(
        calculateDuration({
            start: 1000,
            stop: 2500
        }),
        1500
    );
});


// TC_AI_COL_007
test('TC_AI_COL_007 | Handle invalid duration', () => {
    assert.equal(
        calculateDuration({
            start: 2500,
            stop: 1000
        }),
        null
    );

    assert.equal(calculateDuration({}), null);
});


// TC_AI_COL_008
test('TC_AI_COL_008 | Build failure evidence', () => {
    const result = createResult('TC_LOGIN_001');
    const evidence = buildFailureEvidence(result);

    assert.equal(evidence.testCaseId, 'TC_LOGIN_001');
    assert.equal(evidence.status, 'failed');
    assert.equal(evidence.durationMs, 1500);

    assert.equal(
        evidence.metadata.feature,
        'Authentication'
    );

    assert.equal(
        evidence.failure.message,
        'Sample assertion failure'
    );

    assert.equal(
        evidence.failure.trace,
        'Sample stack trace'
    );

    assert.equal(evidence.attachments.length, 1);

    // Verify raw attachment source is excluded
    assert.equal(
        Object.hasOwn(evidence.attachments[0], 'source'),
        false
    );
});


// TC_AI_COL_009
test('TC_AI_COL_009 | Collect failed and broken results', (t) => {
    const directory = createTempDirectory(t);

    writeResult(
        directory,
        'first-result.json',
        createResult('TC_LOGIN_001', 'passed')
    );

    writeResult(
        directory,
        'second-result.json',
        createResult('TC_LOGIN_002', 'failed')
    );

    writeResult(
        directory,
        'third-result.json',
        createResult('TC_CHK_001', 'broken')
    );

    const evidence = collectFailureEvidence(directory);

    assert.equal(evidence.summary.totalResults, 3);
    assert.equal(evidence.summary.passed, 1);
    assert.equal(evidence.summary.failed, 1);
    assert.equal(evidence.summary.broken, 1);
    assert.equal(evidence.summary.collectedFailures, 2);

    assert.deepEqual(
        evidence.failures.map(f => f.testCaseId),
        ['TC_CHK_001', 'TC_LOGIN_002']
    );
});


// TC_AI_COL_010
test('TC_AI_COL_010 | Handle all passed results', (t) => {
    const directory = createTempDirectory(t);

    writeResult(
        directory,
        'sample-result.json',
        createResult('TC_LOGIN_001', 'passed')
    );

    const evidence = collectFailureEvidence(directory);

    assert.equal(evidence.summary.totalResults, 1);
    assert.equal(evidence.summary.passed, 1);
    assert.equal(evidence.summary.collectedFailures, 0);
    assert.deepEqual(evidence.failures, []);
});


// TC_AI_COL_011
test('TC_AI_COL_011 | Reject invalid directory', (t) => {
    const directory = createTempDirectory(t);

    assert.throws(
        () => collectFailureEvidence(
            path.join(directory, 'missing')
        ),
        /Allure results directory does not exist/
    );

    assert.throws(
        () => collectFailureEvidence(''),
        /valid Allure results directory/
    );
});


// TC_AI_COL_012
test('TC_AI_COL_012 | Reject empty results directory', (t) => {
    const directory = createTempDirectory(t);

    assert.throws(
        () => collectFailureEvidence(directory),
        /No Allure result JSON files found/
    );
});


// TC_AI_COL_013
test('TC_AI_COL_013 | Reject invalid JSON', (t) => {
    const directory = createTempDirectory(t);

    fs.writeFileSync(
        path.join(directory, 'invalid-result.json'),
        '{ invalid json',
        'utf8'
    );

    assert.throws(
        () => collectFailureEvidence(directory),
        /Invalid Allure result JSON/
    );
});


// TC_AI_COL_014
test('TC_AI_COL_014 | Reject invalid result structure', (t) => {
    const directory = createTempDirectory(t);

    writeResult(
        directory,
        'invalid-result.json',
        { status: 'failed' }
    );

    assert.throws(
        () => collectFailureEvidence(directory),
        /Invalid Allure result structure/
    );
});


// TC_AI_COL_015
test('TC_AI_COL_015 | Handle unknown result status', (t) => {
    const directory = createTempDirectory(t);

    writeResult(
        directory,
        'unknown-result.json',
        createResult('TC_LOGIN_001', 'unexpected-status')
    );

    const evidence = collectFailureEvidence(directory);

    assert.equal(evidence.summary.unknown, 1);
    assert.equal(evidence.summary.collectedFailures, 0);
});


// TC_AI_COL_016
test('TC_AI_COL_016 | Ignore non-result files', (t) => {
    const directory = createTempDirectory(t);

    writeResult(
        directory,
        'sample-result.json',
        createResult('TC_LOGIN_001', 'failed')
    );

    fs.writeFileSync(
        path.join(directory, 'sample-attachment.txt'),
        'Sample attachment content',
        'utf8'
    );

    fs.writeFileSync(
        path.join(directory, 'sample-container.json'),
        '{}',
        'utf8'
    );

    const evidence = collectFailureEvidence(directory);

    assert.equal(evidence.summary.totalResults, 1);
    assert.equal(evidence.summary.collectedFailures, 1);
});
