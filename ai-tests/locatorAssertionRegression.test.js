
'use strict';

// ==========================================
// Locator Assertion Regression Tests
// BUG_AI_001 - False Locator Classification
// ==========================================

const test = require('node:test');
const assert = require('node:assert/strict');

const {
    DETECTOR_VERSION,
    detectLocatorFailure
} = require('../ai/services/locatorFailureDetector');


// ==========================================
// Reusable Diagnostic Builder
// ==========================================

function createAssertionMessage({

    matcher = 'toHaveText',

    locator = "locator('#status-message')",

    expected = '"Login"',

    received = '"Signup"',

    diagnostic = '',

    callLog = [
        '- waiting for locator',
        '- locator resolved to <p>Signup</p>'
    ]

} = {}) {

    return [

        `Error: expect(locator).${matcher}(expected) failed`,

        '',

        `Locator: ${locator}`,

        `Expected: ${expected}`,

        `Received: ${received}`,

        'Timeout: 1000ms',

        diagnostic,

        'Call log:',

        ...callLog

    ].join('\n');

}


// ==========================================
// Reusable Detection Helper
// ==========================================

function detectMessage(message, overrides = {}) {

    return detectLocatorFailure({

        errors: [{ message }],

        status: 'failed',

        expectedStatus: 'passed',

        primaryFailureType: 'ASSERTION_FAILURE',

        ...overrides

    });

}


// ==========================================
// Reusable Result Assertions
// ==========================================

function assertNonLocatorFailure(

    result,

    expectedReason = 'INSUFFICIENT_LOCATOR_EVIDENCE'

) {

    assert.equal(
        result.detectorVersion,
        DETECTOR_VERSION
    );

    assert.equal(result.isLocatorFailure, false);

    assert.equal(result.failureType, 'UNKNOWN');

    assert.equal(result.confidence, 'LOW');

    assert.equal(result.reason, expectedReason);

    assert.equal(result.requiresLocatorReview, false);

}


function assertLocatorFailure(

    result,

    expectedType,

    expectedConfidence = 'HIGH'

) {

    assert.equal(
        result.detectorVersion,
        DETECTOR_VERSION
    );

    assert.equal(result.isLocatorFailure, true);

    assert.equal(result.failureType, expectedType);

    assert.equal(result.confidence, expectedConfidence);

    assert.equal(result.requiresLocatorReview, true);

}


// ==========================================
// 1. Assertion Mismatch Protection
// ==========================================

test('TC_AI_LFD_039 | Exclude text assertion timeout', () => {

    const message = createAssertionMessage();

    assertNonLocatorFailure(
        detectMessage(message)
    );

});


test('TC_AI_LFD_040 | Exclude input value mismatch', () => {

    const message = createAssertionMessage({

        matcher: 'toHaveValue',

        locator: "locator('#username')",

        expected: '"expected-user"',

        received: '"actual-user"',

        callLog: [
            '- locator resolved to <input id="username">'
        ]

    });

    assertNonLocatorFailure(
        detectMessage(message)
    );

});


test('TC_AI_LFD_041 | Exclude attribute mismatch', () => {

    const message = createAssertionMessage({

        matcher: 'toHaveAttribute',

        locator: "locator('#submit')",

        expected: '"active"',

        received: '"inactive"'

    });

    assertNonLocatorFailure(
        detectMessage(message)
    );

});


test('TC_AI_LFD_042 | Exclude CSS property mismatch', () => {

    const message = createAssertionMessage({

        matcher: 'toHaveCSS',

        expected: '"rgb(0, 128, 0)"',

        received: '"rgb(255, 0, 0)"'

    });

    assertNonLocatorFailure(
        detectMessage(message)
    );

});


test('TC_AI_LFD_043 | Exclude negated visibility assertion', () => {

    const message = createAssertionMessage({

        matcher: 'not.toBeVisible',

        expected: 'not visible',

        received: 'visible'

    });

    assertNonLocatorFailure(
        detectMessage(message)
    );

});


test('TC_AI_LFD_044 | Exclude element count mismatch', () => {

    const message = createAssertionMessage({

        matcher: 'toHaveCount',

        locator: "locator('.product')",

        expected: '5',

        received: '4',

        callLog: [
            '- waiting for locator',
            '- locator resolved to 4 elements'
        ]

    });

    assertNonLocatorFailure(
        detectMessage(message)
    );

});


test('TC_AI_LFD_045 | Exclude generic assertion timeout', () => {

    const message = createAssertionMessage({

        matcher: 'toBeVisible',

        expected: 'visible',

        received: 'unknown',

        callLog: [
            '- waiting for locator'
        ]

    });

    assertNonLocatorFailure(
        detectMessage(message)
    );

});


// ==========================================
// 2. Preserve Explicit Locator Evidence
// ==========================================

test('TC_AI_LFD_046 | Detect explicit missing-element assertion', () => {

    const message = createAssertionMessage({

        matcher: 'toBeVisible',

        locator: "locator('#missing-element')",

        expected: 'visible',

        received: 'unavailable',

        diagnostic: 'Error: element(s) not found',

        callLog: [
            '- waiting for locator'
        ]

    });

    assertLocatorFailure(

        detectMessage(message),

        'ELEMENT_NOT_FOUND'

    );

});


test('TC_AI_LFD_047 | Detect strict mode assertion failure', () => {

    const message = createAssertionMessage({

        matcher: 'toBeVisible',

        locator: "locator('.duplicate-button')",

        diagnostic:
            'Error: strict mode violation: locator resolved to 2 elements',

        callLog: []

    });

    assertLocatorFailure(

        detectMessage(message),

        'STRICT_MODE_VIOLATION'

    );

});


test('TC_AI_LFD_048 | Detect invalid selector assertion failure', () => {

    const message = createAssertionMessage({

        matcher: 'toBeVisible',

        locator: "locator('[invalid')",

        diagnostic:
            'Error: invalid selector',

        callLog: []

    });

    assertLocatorFailure(

        detectMessage(message),

        'INVALID_SELECTOR'

    );

});


// ==========================================
// 3. Diagnostic Normalization
// ==========================================

test('TC_AI_LFD_049 | Normalize ANSI-formatted assertion diagnostics', () => {

    const message = createAssertionMessage()

        .replace(
            'expect(locator)',
            '\x1b[31mexpect(locator)\x1b[0m'
        )

        .replace(
            'Timeout:',
            '\x1b[33mTimeout:\x1b[0m'
        );

    assertNonLocatorFailure(
        detectMessage(message)
    );

});


test('TC_AI_LFD_050 | Exclude conflicting missing-element diagnostic', () => {

    const message = createAssertionMessage({

        diagnostic:
            'Error: element(s) not found',

        callLog: [
            '- waiting for locator',
            '- locator resolved to <p>Signup</p>'
        ]

    });

    assertNonLocatorFailure(
        detectMessage(message)
    );

});


test('TC_AI_LFD_051 | Ignore misleading assertion text values', () => {

    const message = createAssertionMessage({

        expected: '"Login"',

        received: '"strict mode violation"',

        callLog: [
            '- locator resolved to <p>invalid selector</p>'
        ]

    });

    assertNonLocatorFailure(
        detectMessage(message)
    );

});


// ==========================================
// 4. Detection Priority and Isolation
// ==========================================

test('TC_AI_LFD_052 | Preserve independent locator action failure', () => {

    const result = detectLocatorFailure({

        errors: [

            {
                message:
                    createAssertionMessage()
            },

            {
                message:
                    'locator.click: Timeout 1000ms exceeded'
            }

        ],

        status: 'failed',

        expectedStatus: 'passed'

    });

    assertLocatorFailure(

        result,

        'LOCATOR_TIMEOUT',

        'MEDIUM'

    );

});


test('TC_AI_LFD_053 | Preserve infrastructure failure priority', () => {

    const message = createAssertionMessage({

        diagnostic:
            'Error: element(s) not found',

        callLog: []

    });

    const result = detectMessage(message, {

        primaryFailureType: 'ENVIRONMENT_FAILURE'

    });

    assertNonLocatorFailure(

        result,

        'EXCLUDED_PRIMARY_FAILURE'

    );

});


// ==========================================
// 5. Sensitive Diagnostic Protection
// ==========================================

test('TC_AI_LFD_054 | Exclude raw sensitive assertion values', () => {

    // Synthetic data only.
    const dummySecret = 'DummyPrivateValue123';

    const message = createAssertionMessage({

        matcher: 'toHaveValue',

        locator: "locator('#password')",

        expected: '"expected-value"',

        received: `"${dummySecret}"`

    });

    const result = detectMessage(message);

    assertNonLocatorFailure(result);

    const serialized = JSON.stringify(result);

    assert.equal(

        serialized.includes(dummySecret),

        false

    );

});
