
// Import Node.js built-in test runner
const { test } = require('node:test');

// Import strict assertion module
const assert = require('node:assert/strict');

// Import sensitive data masking utility
const { maskSensitiveData } = require('../utils/sensitiveDataMasker');


// TC_UNIT_SM_001 - Email masking
test('TC_UNIT_SM_001 | Verify email masking', () => {

    const input = 'Email: test@example.com';

    const expected = 'Email: [REDACTED_EMAIL]';

    assert.equal(maskSensitiveData(input), expected);

});


// TC_UNIT_SM_002 - Multiple emails
test('TC_UNIT_SM_002 | Verify multiple email masking', () => {

    const input = 'From: first@example.com To: second@example.com';

    const expected = 'From: [REDACTED_EMAIL] To: [REDACTED_EMAIL]';

    assert.equal(maskSensitiveData(input), expected);

});


// TC_UNIT_SM_003 - Password masking
test('TC_UNIT_SM_003 | Verify password masking', () => {

    const input = 'Password: Demo@123';

    const expected = 'Password: [REDACTED]';

    assert.equal(maskSensitiveData(input), expected);

});


// TC_UNIT_SM_004 - Double-quoted password
test('TC_UNIT_SM_004 | Verify double-quoted password masking', () => {

    const input = 'password="Demo Password 123"';

    const expected = 'password=[REDACTED]';

    assert.equal(maskSensitiveData(input), expected);

});


// TC_UNIT_SM_005 - Single-quoted password
test('TC_UNIT_SM_005 | Verify single-quoted password masking', () => {

    const input = "password='Demo Password 123'";

    const expected = 'password=[REDACTED]';

    assert.equal(maskSensitiveData(input), expected);

});


// TC_UNIT_SM_006 - Card number
test('TC_UNIT_SM_006 | Verify card number masking', () => {

    const input = 'Card: 4111111111111111';

    const expected = 'Card: [REDACTED_CARD]';

    assert.equal(maskSensitiveData(input), expected);

});


// TC_UNIT_SM_007 - Space-separated card
test('TC_UNIT_SM_007 | Verify space-separated card masking', () => {

    const input = 'Card: 4111 1111 1111 1111';

    const expected = 'Card: [REDACTED_CARD]';

    assert.equal(maskSensitiveData(input), expected);

});


// TC_UNIT_SM_008 - Hyphen-separated card
test('TC_UNIT_SM_008 | Verify hyphen-separated card masking', () => {

    const input = 'Card: 4111-1111-1111-1111';

    const expected = 'Card: [REDACTED_CARD]';

    assert.equal(maskSensitiveData(input), expected);

});


// TC_UNIT_SM_009 - CVV masking
test('TC_UNIT_SM_009 | Verify CVV masking', () => {

    const input = 'CVV: 123';

    const expected = 'CVV: [REDACTED]';

    assert.equal(maskSensitiveData(input), expected);

});


// TC_UNIT_SM_010 - CVC masking
test('TC_UNIT_SM_010 | Verify CVC masking', () => {

    const input = 'CVC: 456';

    const expected = 'CVC: [REDACTED]';

    assert.equal(maskSensitiveData(input), expected);

});


// TC_UNIT_SM_011 - API key masking
test('TC_UNIT_SM_011 | Verify API key masking', () => {

    const input = 'API_KEY=demo123xyz';

    const expected = 'API_KEY=[REDACTED]';

    assert.equal(maskSensitiveData(input), expected);

});


// TC_UNIT_SM_012 - Access token masking
test('TC_UNIT_SM_012 | Verify access token masking', () => {

    const input = 'access_token=demoAccess123';

    const expected = 'access_token=[REDACTED]';

    assert.equal(maskSensitiveData(input), expected);

});


// TC_UNIT_SM_013 - Bearer token masking
test('TC_UNIT_SM_013 | Verify Bearer token masking', () => {

    const input = 'Bearer demo.token.123';

    const expected = 'Bearer [REDACTED]';

    assert.equal(maskSensitiveData(input), expected);

});


// TC_UNIT_SM_014 - Basic authorization masking
test('TC_UNIT_SM_014 | Verify Basic authorization masking', () => {

    const input = 'Basic ZGVtbzpkZW1v';

    const expected = 'Basic [REDACTED]';

    assert.equal(maskSensitiveData(input), expected);

});


// TC_UNIT_SM_015 - Multiple sensitive values
test('TC_UNIT_SM_015 | Verify multiple sensitive values masking', () => {

    const input =
        'Email: test@example.com ' +
        'Password: Demo@123 ' +
        'CVV: 123';

    const expected =
        'Email: [REDACTED_EMAIL] ' +
        'Password: [REDACTED] ' +
        'CVV: [REDACTED]';

    assert.equal(maskSensitiveData(input), expected);

});


// TC_UNIT_SM_016 - Preserve normal logs
test('TC_UNIT_SM_016 | Verify normal log preservation', () => {

    const input = '[NAVIGATION] HTTP 200 | 2194ms';

    assert.equal(maskSensitiveData(input), input);

});


// TC_UNIT_SM_017 - Preserve failure classification
test('TC_UNIT_SM_017 | Verify failure classification preservation', () => {

    const input =
        'Failure classification: ENVIRONMENT_FAILURE';

    assert.equal(maskSensitiveData(input), input);

});


// TC_UNIT_SM_018 - JSON-formatted credentials
test('TC_UNIT_SM_018 | Verify JSON credential masking', () => {

    const input = JSON.stringify({
        password: 'Demo@123',
        api_key: 'demoSecret123'
    });

    const actual = maskSensitiveData(input);

    // Verify original sensitive values are removed
    assert.equal(actual.includes('Demo@123'), false);

    assert.equal(actual.includes('demoSecret123'), false);

    // Verify masking marker is present
    assert.ok(actual.includes('[REDACTED]'));

});
