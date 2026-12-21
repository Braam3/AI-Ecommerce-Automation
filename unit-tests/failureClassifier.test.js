
// Import Node.js built-in test runner
const { test } = require('node:test');

// Import Node.js strict assertions
const assert = require('node:assert/strict');

// Import centralized failure classifier
const { classifyFailure } = require('../utils/failureClassifier');


// ==========================================
// TC_UNIT_FC_001
// Validate configuration failure
// ==========================================

test('TC_UNIT_FC_001 | Verify configuration failure classification', () => {

    const testInfo = {
        status: 'failed',
        errors: [
            {
                message: '[CONFIGURATION_FAILURE] Invalid AD_MODE'
            }
        ]
    };

    const actual = classifyFailure(testInfo);

    assert.equal(actual, 'CONFIGURATION_FAILURE');

});


// ==========================================
// TC_UNIT_FC_002
// Validate environment failure
// ==========================================

test('TC_UNIT_FC_002 | Verify environment failure classification', () => {

    const testInfo = {
        status: 'failed',
        errors: [
            {
                message: '[ENVIRONMENT_FAILURE] HTTP 503'
            }
        ]
    };

    const actual = classifyFailure(testInfo);

    assert.equal(actual, 'ENVIRONMENT_FAILURE');

});


// ==========================================
// TC_UNIT_FC_003
// Validate advertisement failure
// ==========================================

test('TC_UNIT_FC_003 | Verify advertisement failure classification', () => {

    const testInfo = {
        status: 'failed',
        errors: [
            {
                message: '[ADVERTISEMENT_FAILURE] No actionable Close button found'
            }
        ]
    };

    const actual = classifyFailure(testInfo);

    assert.equal(actual, 'ADVERTISEMENT_FAILURE');

});


// ==========================================
// TC_UNIT_FC_004
// Validate navigation timeout
// ==========================================

test('TC_UNIT_FC_004 | Verify navigation timeout classification', () => {

    const testInfo = {
        status: 'failed',
        errors: [
            {
                message: '[NAVIGATION_TIMEOUT] Page navigation timed out'
            }
        ]
    };

    const actual = classifyFailure(testInfo);

    assert.equal(actual, 'NAVIGATION_TIMEOUT');

});


// ==========================================
// TC_UNIT_FC_005
// Validate navigation failure
// ==========================================

test('TC_UNIT_FC_005 | Verify navigation failure classification', () => {

    const testInfo = {
        status: 'failed',
        errors: [
            {
                message: '[NAVIGATION_FAILURE] Page navigation failed'
            }
        ]
    };

    const actual = classifyFailure(testInfo);

    assert.equal(actual, 'NAVIGATION_FAILURE');

});


// ==========================================
// TC_UNIT_FC_006
// Validate overall test timeout
// ==========================================

test('TC_UNIT_FC_006 | Verify test timeout classification', () => {

    const testInfo = {
        status: 'timedOut',
        errors: [
            {
                message: 'Test timeout of 60000ms exceeded'
            }
        ]
    };

    const actual = classifyFailure(testInfo);

    assert.equal(actual, 'TEST_TIMEOUT');

});


// ==========================================
// TC_UNIT_FC_007
// Validate execution interruption
// ==========================================

test('TC_UNIT_FC_007 | Verify execution interruption classification', () => {

    const testInfo = {
        status: 'interrupted',
        errors: []
    };

    const actual = classifyFailure(testInfo);

    assert.equal(actual, 'EXECUTION_INTERRUPTED');

});


// ==========================================
// TC_UNIT_FC_008
// Validate assertion failure
// ==========================================

test('TC_UNIT_FC_008 | Verify assertion failure classification', () => {

    const testInfo = {
        status: 'failed',
        errors: [
            {
                message: 'Error: expect(locator).toBeVisible() failed'
            }
        ]
    };

    const actual = classifyFailure(testInfo);

    assert.equal(actual, 'ASSERTION_FAILURE');

});


// ==========================================
// TC_UNIT_FC_009
// Validate unknown failure
// ==========================================

test('TC_UNIT_FC_009 | Verify unclassified failure classification', () => {

    const testInfo = {
        status: 'failed',
        errors: [
            {
                message: 'Unexpected runtime error'
            }
        ]
    };

    const actual = classifyFailure(testInfo);

    assert.equal(actual, 'UNCLASSIFIED_FAILURE');

});
