
'use strict';

// ==========================================
// Locator Failure Detector Unit Tests
// ==========================================

const { test } = require('node:test');

const assert = require('node:assert/strict');

const {

    DETECTOR_VERSION,

    LOCATOR_FAILURE_TYPES,

    collectErrorMessages,

    detectLocatorFailure

} = require('../ai/services/locatorFailureDetector');


// ==========================================
// Reusable Test Helpers
// ==========================================

function detectMessage(message, overrides = {}) {

    return detectLocatorFailure({

        errors: [{ message }],

        ...overrides

    });

}


function assertLocatorFailure(
    result,
    expectedType,
    expectedConfidence = 'HIGH'
) {

    assert.equal(result.detectorVersion, DETECTOR_VERSION);

    assert.equal(result.isLocatorFailure, true);

    assert.equal(result.failureType, expectedType);

    assert.equal(result.confidence, expectedConfidence);

    assert.equal(result.requiresLocatorReview, true);

}


function assertNonLocatorFailure(result, expectedReason) {

    assert.equal(result.detectorVersion, DETECTOR_VERSION);

    assert.equal(result.isLocatorFailure, false);

    assert.equal(result.failureType, 'UNKNOWN');

    assert.equal(result.confidence, 'LOW');

    assert.equal(result.reason, expectedReason);

    assert.equal(result.requiresLocatorReview, false);

}


// ==========================================
// Component Contract Validation
// ==========================================

test('TC_AI_LFD_001 | Verify detector version and categories', () => {

    assert.equal(DETECTOR_VERSION, '1.0.0');

    assert.equal(
        Object.keys(LOCATOR_FAILURE_TYPES).length,
        10
    );

    assert.equal(
        Object.isFrozen(LOCATOR_FAILURE_TYPES),
        true
    );

});


test('TC_AI_LFD_002 | Verify exact detection response structure', () => {

    const result = detectMessage(
        'locator.click: strict mode violation'
    );

    assert.deepEqual(result, {

        detectorVersion: '1.0.0',

        isLocatorFailure: true,

        failureType: 'STRICT_MODE_VIOLATION',

        confidence: 'HIGH',

        reason: 'SPECIFIC_LOCATOR_SIGNAL',

        requiresLocatorReview: true

    });

});


// ==========================================
// Specific Locator Failure Detection
// ==========================================

test('TC_AI_LFD_003 | Verify invalid selector detection', () => {

    const result = detectMessage(
        'locator.click: Error while parsing selector'
    );

    assertLocatorFailure(result, 'INVALID_SELECTOR');

});


test('TC_AI_LFD_004 | Verify strict mode violation detection', () => {

    const result = detectMessage(
        'locator.click: strict mode violation'
    );

    assertLocatorFailure(result, 'STRICT_MODE_VIOLATION');

});


test('TC_AI_LFD_005 | Verify detached element detection', () => {

    const result = detectMessage(
        'locator.click: element was detached from the DOM'
    );

    assertLocatorFailure(result, 'ELEMENT_DETACHED');

});


test('TC_AI_LFD_006 | Verify obstructed element detection', () => {

    const result = detectMessage(
        'locator.click: another element intercepts pointer events'
    );

    assertLocatorFailure(result, 'ELEMENT_OBSTRUCTED');

});


test('TC_AI_LFD_007 | Verify invisible element detection', () => {

    const result = detectMessage(
        'locator.click: element is not visible'
    );

    assertLocatorFailure(result, 'ELEMENT_NOT_VISIBLE');

});


test('TC_AI_LFD_008 | Verify disabled element detection', () => {

    const result = detectMessage(
        'locator.click: element is not enabled'
    );

    assertLocatorFailure(result, 'ELEMENT_NOT_ENABLED');

});


test('TC_AI_LFD_009 | Verify unstable element detection', () => {

    const result = detectMessage(
        'locator.click: element is not stable'
    );

    assertLocatorFailure(result, 'ELEMENT_NOT_STABLE');

});


test('TC_AI_LFD_010 | Verify missing element detection', () => {

    const result = detectMessage(
        'Locator: getByRole(button)\nError: element(s) not found'
    );

    assertLocatorFailure(result, 'ELEMENT_NOT_FOUND');

});


// ==========================================
// Timeout and Locator Context Validation
// ==========================================

test('TC_AI_LFD_011 | Verify generic locator timeout detection', () => {

    const result = detectMessage(
        'locator.click: Timeout 30000ms exceeded'
    );

    assertLocatorFailure(
        result,
        'LOCATOR_TIMEOUT',
        'MEDIUM'
    );

    assert.equal(
        result.reason,
        'LOCATOR_TIMEOUT_SIGNAL'
    );

});


test('TC_AI_LFD_012 | Verify getByRole locator context', () => {

    const result = detectMessage(
        'Timeout exceeded while waiting for getByRole(button)'
    );

    assertLocatorFailure(
        result,
        'LOCATOR_TIMEOUT',
        'MEDIUM'
    );

});


test('TC_AI_LFD_013 | Verify ordinary test timeout is not a locator failure', () => {

    const result = detectMessage(
        'Test timeout of 60000ms exceeded'
    );

    assertNonLocatorFailure(
        result,
        'NO_LOCATOR_CONTEXT'
    );

});


test('TC_AI_LFD_014 | Verify locator context alone is insufficient', () => {

    const result = detectMessage(
        'locator.click: unexpected operation error'
    );

    assertNonLocatorFailure(
        result,
        'INSUFFICIENT_LOCATOR_EVIDENCE'
    );

});


test('TC_AI_LFD_015 | Verify locator assertion without failure signal is excluded', () => {

    const result = detectMessage(
        'expect(locator).toHaveText: expected Login, received Signup'
    );

    assertNonLocatorFailure(
        result,
        'INSUFFICIENT_LOCATOR_EVIDENCE'
    );

});


// ==========================================
// Primary Failure Exclusion Validation
// ==========================================

const excludedFailureTypes = [

    'CONFIGURATION_FAILURE',

    'ENVIRONMENT_FAILURE',

    'ADVERTISEMENT_FAILURE',

    'NAVIGATION_TIMEOUT',

    'NAVIGATION_FAILURE',

    'EXECUTION_INTERRUPTED'

];


excludedFailureTypes.forEach((failureType, index) => {

    const testId = String(index + 16).padStart(3, '0');

    test(
        `TC_AI_LFD_${testId} | Verify ${failureType} exclusion`,
        () => {

            const result = detectMessage(

                'locator.click: Timeout exceeded',

                {
                    primaryFailureType: failureType
                }

            );

            assertNonLocatorFailure(
                result,
                'EXCLUDED_PRIMARY_FAILURE'
            );

        }
    );

});


// ==========================================
// Execution Status Validation
// ==========================================

test('TC_AI_LFD_022 | Verify successful execution is ignored', () => {

    const result = detectMessage(

        'locator.click: strict mode violation',

        { status: 'passed' }

    );

    assertNonLocatorFailure(
        result,
        'NO_UNEXPECTED_FAILURE'
    );

});


test('TC_AI_LFD_023 | Verify expected failure is ignored', () => {

    const result = detectMessage(

        'locator.click: strict mode violation',

        {
            status: 'failed',
            expectedStatus: 'failed'
        }

    );

    assertNonLocatorFailure(
        result,
        'NO_UNEXPECTED_FAILURE'
    );

});


test('TC_AI_LFD_024 | Verify skipped execution is ignored', () => {

    const result = detectMessage(

        'locator.click: Timeout exceeded',

        { status: 'skipped' }

    );

    assertNonLocatorFailure(
        result,
        'NO_UNEXPECTED_FAILURE'
    );

});


test('TC_AI_LFD_025 | Verify interrupted execution is ignored', () => {

    const result = detectMessage(

        'locator.click: Timeout exceeded',

        { status: 'interrupted' }

    );

    assertNonLocatorFailure(
        result,
        'NO_UNEXPECTED_FAILURE'
    );

});


test('TC_AI_LFD_026 | Verify timed-out execution with locator evidence', () => {

    const result = detectMessage(

        'locator.click: Timeout exceeded',

        { status: 'timedOut' }

    );

    assertLocatorFailure(
        result,
        'LOCATOR_TIMEOUT',
        'MEDIUM'
    );

});


// ==========================================
// Error Collection and Boundary Validation
// ==========================================

test('TC_AI_LFD_027 | Verify missing error messages', () => {

    const result = detectLocatorFailure();

    assertNonLocatorFailure(
        result,
        'NO_ERROR_MESSAGES'
    );

});


test('TC_AI_LFD_028 | Verify invalid error collection', () => {

    assert.deepEqual(
        collectErrorMessages(null),
        []
    );

    assert.deepEqual(
        collectErrorMessages({ message: 'Error' }),
        []
    );

});


test('TC_AI_LFD_029 | Verify mixed error message collection', () => {

    const messages = collectErrorMessages([

        'First error',

        { message: 'Second error' },

        null,

        undefined,

        123,

        {},

        { message: 456 },

        ''

    ]);

    assert.deepEqual(messages, [

        'First error',

        'Second error'

    ]);

});


test('TC_AI_LFD_030 | Verify blank error messages are ignored', () => {

    const messages = collectErrorMessages([

        '',

        '   ',

        '\n',

        { message: '\t' }

    ]);

    assert.deepEqual(messages, []);

});


test('TC_AI_LFD_031 | Verify maximum error message length', () => {

    const messages = collectErrorMessages([

        'A'.repeat(25000),

        { message: 'B'.repeat(25000) }

    ]);

    assert.equal(messages[0].length, 20000);

    assert.equal(messages[1].length, 20000);

});


test('TC_AI_LFD_032 | Verify maximum inspected error count', () => {

    const errors = Array.from(

        { length: 25 },

        (_, index) => `Error ${index + 1}`

    );

    const messages = collectErrorMessages(errors);

    assert.equal(messages.length, 20);

    assert.equal(messages[19], 'Error 20');

});


test('TC_AI_LFD_033 | Verify input error collection remains unchanged', () => {

    const errors = Object.freeze([

        Object.freeze({

            message: 'locator.click: strict mode violation'

        })

    ]);

    const original = JSON.stringify(errors);

    detectLocatorFailure({ errors });

    assert.equal(
        JSON.stringify(errors),
        original
    );

});


// ==========================================
// Detection Priority and Isolation
// ==========================================

test('TC_AI_LFD_034 | Verify specific failure takes priority over timeout', () => {

    const result = detectMessage(

        'locator.click: Timeout exceeded\n' +

        'element is not visible'

    );

    assertLocatorFailure(
        result,
        'ELEMENT_NOT_VISIBLE'
    );

});


test('TC_AI_LFD_035 | Verify explicit environment marker exclusion', () => {

    const result = detectMessage(

        '[ENVIRONMENT_FAILURE] HTTP 503\n' +

        'locator.click: Timeout exceeded'

    );

    assertNonLocatorFailure(
        result,
        'EXCLUDED_FAILURE_MARKER'
    );

});


test('TC_AI_LFD_036 | Verify browser lifecycle failure exclusion', () => {

    const result = detectMessage(

        'locator.click: Target page, context or browser has been closed'

    );

    assertNonLocatorFailure(
        result,
        'BROWSER_LIFECYCLE_FAILURE'
    );

});


test('TC_AI_LFD_037 | Verify unrelated errors are not combined', () => {

    const result = detectLocatorFailure({

        errors: [

            { message: 'locator.click: operation failed' },

            { message: 'Unrelated request timeout exceeded' }

        ]

    });

    assertNonLocatorFailure(
        result,
        'INSUFFICIENT_LOCATOR_EVIDENCE'
    );

});


test('TC_AI_LFD_038 | Verify raw sensitive error data is not returned', () => {

    // Synthetic values only; no real credentials
    const syntheticSecret = 'DUMMY_PRIVATE_VALUE_123';

    const result = detectMessage(

        'locator.click: strict mode violation\n' +

        `password=${syntheticSecret}`

    );

    assertLocatorFailure(
        result,
        'STRICT_MODE_VIOLATION'
    );

    const serialized = JSON.stringify(result);

    assert.equal(
        serialized.includes(syntheticSecret),
        false
    );

    assert.equal(
        serialized.includes('password='),
        false
    );

});
