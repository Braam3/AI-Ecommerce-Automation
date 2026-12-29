'use strict';

// ==========================================
// Duplicate JSON Key Security Regression
// ==========================================
// Purpose:
// Verify duplicate-key rejection without
// breaking valid locator suggestion responses.
//
// No browser execution.
// No external AI API calls.
// No additional npm dependencies.
// ==========================================

const test = require('node:test');
const assert = require('node:assert/strict');

const {
    MAX_RESPONSE_BYTES,
    parseLocatorSuggestionResponse,
    validateLocatorSuggestionResponse
} = require('../ai/schemas/locatorSuggestionResponseSchema');

// ==========================================
// Reusable Evidence Factory
// ==========================================

function createPayload() {

    return {
        schemaVersion: '1.0.0',
        testCaseId: 'TC_LOGIN_001',
        module: 'LOGIN',
        status: 'failed',
        failureType: 'LOCATOR_TIMEOUT',
        confidence: 'MEDIUM',
        originalLocatorAvailable: true,
        candidateCount: 1,

        candidates: [
            {
                candidateId: 'CAND_001',
                elementCategory: 'button',
                visible: true,
                enabled: true,

                availableStrategies: [
                    'DATA_QA',
                    'CSS_ID',
                    'ARIA_LABEL'
                ],

                exactMatchStrategies: [
                    'CSS_ID'
                ]
            }
        ]
    };

}

// ==========================================
// Reusable Response Factories
// ==========================================

function createSuggestResponse() {

    return {
        schemaVersion: '1.0.0',
        promptVersion: '1.0.0',
        testCaseId: 'TC_LOGIN_001',
        decision: 'SUGGEST',
        candidateId: 'CAND_001',
        strategy: 'DATA_QA',
        reason: 'PREFERRED_STABLE_STRATEGY',
        requiresBrowserValidation: true,
        requiresHumanApproval: true
    };

}

function createAbstainResponse() {

    return {
        schemaVersion: '1.0.0',
        promptVersion: '1.0.0',
        testCaseId: 'TC_LOGIN_001',
        decision: 'ABSTAIN',
        candidateId: null,
        strategy: null,
        reason: 'INSUFFICIENT_EVIDENCE',
        requiresBrowserValidation: false,
        requiresHumanApproval: false
    };

}

// ==========================================
// Append Raw JSON Property
// ==========================================

// Preserve duplicate keys in raw JSON.
// JSON.stringify() alone cannot create
// duplicate properties from a normal object.

function appendRawProperty(
    response,
    rawProperty
) {

    const json = JSON.stringify(response);

    return json.slice(0, -1) +
        ',' +
        rawProperty +
        '}';

}

// ==========================================
// Reusable Duplicate Rejection Assertion
// ==========================================

function assertDuplicateRejected(rawResponse) {

    assert.throws(

        () => parseLocatorSuggestionResponse(
            rawResponse,
            createPayload()
        ),

        /Invalid AI locator suggestion response: Duplicate JSON key\./

    );

}

// ==========================================
// SECTION 1: Valid Response Regression
// ==========================================

test('TC_AI_LDK_001 | Accept valid suggestion JSON', () => {

    const response = createSuggestResponse();

    const result = parseLocatorSuggestionResponse(
        JSON.stringify(response),
        createPayload()
    );

    assert.deepEqual(result, response);

});

test('TC_AI_LDK_002 | Accept valid abstention JSON', () => {

    const response = createAbstainResponse();

    const result = parseLocatorSuggestionResponse(
        JSON.stringify(response),
        createPayload()
    );

    assert.deepEqual(result, response);

});

test('TC_AI_LDK_003 | Accept formatted JSON with whitespace', () => {

    const response = createSuggestResponse();

    const rawResponse =
        '\n\t' +
        JSON.stringify(response, null, 4) +
        '\r\n';

    assert.deepEqual(

        parseLocatorSuggestionResponse(
            rawResponse,
            createPayload()
        ),

        response

    );

});

test('TC_AI_LDK_004 | Accept unique Unicode-escaped key', () => {

    const response = createSuggestResponse();

    const rawResponse = JSON.stringify(response)
        .replace(
            '"decision"',
            '"\\u0064ecision"'
        );

    assert.deepEqual(

        parseLocatorSuggestionResponse(
            rawResponse,
            createPayload()
        ),

        response

    );

});

test('TC_AI_LDK_005 | Accept reordered response properties', () => {

    const response = createSuggestResponse();

    const reorderedResponse = Object.fromEntries(
        Object.entries(response).reverse()
    );

    assert.deepEqual(

        parseLocatorSuggestionResponse(
            JSON.stringify(reorderedResponse),
            createPayload()
        ),

        response

    );

});

// ==========================================
// SECTION 2: Duplicate Required Fields
// ==========================================

test('TC_AI_LDK_006 | Reject identical duplicate decision keys', () => {

    const rawResponse = appendRawProperty(
        createSuggestResponse(),
        '"decision":"SUGGEST"'
    );

    assertDuplicateRejected(rawResponse);

});

test('TC_AI_LDK_007 | Reject conflicting duplicate decision keys', () => {

    const rawResponse = appendRawProperty(
        createSuggestResponse(),
        '"decision":"ABSTAIN"'
    );

    assertDuplicateRejected(rawResponse);

});

test('TC_AI_LDK_008 | Reject duplicate candidate ID', () => {

    const rawResponse = appendRawProperty(
        createSuggestResponse(),
        '"candidateId":"CAND_999"'
    );

    assertDuplicateRejected(rawResponse);

});

test('TC_AI_LDK_009 | Reject duplicate locator strategy', () => {

    const rawResponse = appendRawProperty(
        createSuggestResponse(),
        '"strategy":"ARIA_LABEL"'
    );

    assertDuplicateRejected(rawResponse);

});

test('TC_AI_LDK_010 | Reject duplicate approval requirement flags', () => {

    const response = createSuggestResponse();

    assertDuplicateRejected(

        appendRawProperty(
            response,
            '"requiresBrowserValidation":false'
        )

    );

    assertDuplicateRejected(

        appendRawProperty(
            response,
            '"requiresHumanApproval":false'
        )

    );

});

test('TC_AI_LDK_011 | Reject duplicates for every required response field', () => {

    const response = createSuggestResponse();

    for (const [key, value] of Object.entries(response)) {

        const rawProperty =
            JSON.stringify(key) +
            ':' +
            JSON.stringify(value);

        assertDuplicateRejected(

            appendRawProperty(
                response,
                rawProperty
            )

        );

    }

});

test('TC_AI_LDK_012 | Reject duplicate keys even when final parsed response is valid', () => {

    const response = createSuggestResponse();

    const rawResponse =

        '{"decision":"AUTO_FIX",' +

        JSON.stringify(response).slice(1);

    // Standard JSON.parse silently retains
    // the final occurrence of the key.

    const normallyParsed = JSON.parse(rawResponse);

    assert.deepEqual(
        normallyParsed,
        response
    );

    assert.equal(

        validateLocatorSuggestionResponse(
            normallyParsed,
            createPayload()
        ),

        true

    );

    // Our raw response parser must reject it.

    assertDuplicateRejected(rawResponse);

});

// ==========================================
// SECTION 3: Escaped Key Security
// ==========================================

test('TC_AI_LDK_013 | Reject Unicode-escaped duplicate decision key', () => {

    const rawResponse = appendRawProperty(
        createSuggestResponse(),
        '"\\u0064ecision":"SUGGEST"'
    );

    assertDuplicateRejected(rawResponse);

});

test('TC_AI_LDK_014 | Reject fully escaped duplicate strategy key', () => {

    const escapedKey =

        '\\u0073' +
        '\\u0074' +
        '\\u0072' +
        '\\u0061' +
        '\\u0074' +
        '\\u0065' +
        '\\u0067' +
        '\\u0079';

    const rawResponse = appendRawProperty(

        createSuggestResponse(),

        '"' + escapedKey + '":"DATA_QA"'

    );

    assertDuplicateRejected(rawResponse);

});

test('TC_AI_LDK_015 | Reject duplicate keys with surrounding whitespace', () => {

    const rawResponse = appendRawProperty(

        createSuggestResponse(),

        '\n\t"decision" \r\n : "SUGGEST"'

    );

    assertDuplicateRejected(rawResponse);

});

test('TC_AI_LDK_016 | Reject duplicate unknown keys containing escaped quotes', () => {

    const escapedKey =
        JSON.stringify('private"key');

    const rawResponse = appendRawProperty(

        createSuggestResponse(),

        escapedKey + ':1,' +
        escapedKey + ':2'

    );

    assertDuplicateRejected(rawResponse);

});

test('TC_AI_LDK_017 | Reject duplicate keys containing escaped backslashes', () => {

    const escapedKey =
        JSON.stringify('private\\key');

    const rawResponse = appendRawProperty(

        createSuggestResponse(),

        escapedKey + ':1,' +
        escapedKey + ':2'

    );

    assertDuplicateRejected(rawResponse);

});

// ==========================================
// SECTION 4: Nested JSON Container Handling
// ==========================================

test('TC_AI_LDK_018 | Reject duplicate keys inside nested object', () => {

    const rawResponse = appendRawProperty(

        createSuggestResponse(),

        '"metadata":{"key":1,"key":2}'

    );

    assertDuplicateRejected(rawResponse);

});

test('TC_AI_LDK_019 | Reject duplicate keys inside array object', () => {

    const rawResponse = appendRawProperty(

        createSuggestResponse(),

        '"metadata":[{"key":1,"key":2}]'

    );

    assertDuplicateRejected(rawResponse);

});

test('TC_AI_LDK_020 | Distinguish identical keys in separate objects', () => {

    const rawResponse = appendRawProperty(

        createSuggestResponse(),

        '"metadata":[{"key":1},{"key":2}]'

    );

    // Repeated keys in separate objects
    // are not duplicate JSON keys.
    //
    // The response must still be rejected
    // because metadata is not approved.

    assert.throws(

        () => parseLocatorSuggestionResponse(
            rawResponse,
            createPayload()
        ),

        /Unexpected response field count/

    );

});

test('TC_AI_LDK_021 | Ignore JSON-like characters inside string values', () => {

    const rawProperty =

        '"metadata":' +

        JSON.stringify(
            '{"key":1,"key":2} [ ] { }'
        );

    const rawResponse = appendRawProperty(
        createSuggestResponse(),
        rawProperty
    );

    // Characters inside a JSON string must
    // not be interpreted as object boundaries.

    assert.throws(

        () => parseLocatorSuggestionResponse(
            rawResponse,
            createPayload()
        ),

        /Unexpected response field count/

    );

});

// ==========================================
// SECTION 5: Security and Size Boundaries
// ==========================================

test('TC_AI_LDK_022 | Reject malformed JSON before duplicate scanning', () => {

    const rawResponse =
        '{"decision":"SUGGEST","decision":}';

    assert.throws(

        () => parseLocatorSuggestionResponse(
            rawResponse,
            createPayload()
        ),

        /Malformed JSON response/

    );

});

test('TC_AI_LDK_023 | Reject oversized response before duplicate scanning', () => {

    const rawResponse = appendRawProperty(
        createSuggestResponse(),
        '"decision":"SUGGEST"'
    );

    const oversizedResponse =
        rawResponse +
        ' '.repeat(MAX_RESPONSE_BYTES);

    assert.throws(

        () => parseLocatorSuggestionResponse(
            oversizedResponse,
            createPayload()
        ),

        /Response exceeds the approved size limit/

    );

});

test('TC_AI_LDK_024 | Reject duplicate keys at exact maximum byte boundary', () => {

    const rawResponse = appendRawProperty(
        createSuggestResponse(),
        '"decision":"SUGGEST"'
    );

    const paddingLength =
        MAX_RESPONSE_BYTES -
        Buffer.byteLength(rawResponse, 'utf8');

    const boundedResponse =
        rawResponse +
        ' '.repeat(paddingLength);

    assert.equal(

        Buffer.byteLength(
            boundedResponse,
            'utf8'
        ),

        MAX_RESPONSE_BYTES

    );

    assertDuplicateRejected(boundedResponse);

});

test('TC_AI_LDK_025 | Prevent sensitive values leaking through duplicate-key errors', () => {

    const privateKey =
        'DummyPrivateKey123456';

    const privateValue =
        'DummyPrivateToken987654';

    const rawProperty =

        JSON.stringify(privateKey) +

        ':' +

        JSON.stringify(privateValue);

    const rawResponse = appendRawProperty(

        createSuggestResponse(),

        rawProperty + ',' + rawProperty

    );

    assert.throws(

        () => parseLocatorSuggestionResponse(
            rawResponse,
            createPayload()
        ),

        error => {

            assert.equal(

                error.message,

                'Invalid AI locator suggestion response: Duplicate JSON key.'

            );

            assert.equal(
                error.message.includes(privateKey),
                false
            );

            assert.equal(
                error.message.includes(privateValue),
                false
            );

            return true;

        }

    );

});