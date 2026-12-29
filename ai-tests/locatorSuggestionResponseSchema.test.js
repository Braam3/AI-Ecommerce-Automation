'use strict';

// ==========================================
// AI Locator Suggestion Response Schema Tests
// ==========================================
// Purpose:
// Validate AI response structure, decisions,
// candidate authorization, strategy restrictions,
// parsing boundaries and security.
//
// No browser execution.
// No external AI API calls.
// ==========================================

const test = require('node:test');
const assert = require('node:assert/strict');

const {
    SCHEMA_VERSION,
    MAX_RESPONSE_BYTES,
    APPROVED_SUGGEST_REASONS,
    APPROVED_ABSTAIN_REASONS,
    validateLocatorSuggestionResponse,
    parseLocatorSuggestionResponse
} = require('../ai/schemas/locatorSuggestionResponseSchema');

const {
    buildSuggestionContext,
    buildLocatorSuggestionPrompt
} = require('../ai/prompts/locatorSuggestionPrompt');

const {
    sanitizeLocatorEvidence
} = require('../ai/collectors/locatorEvidenceSanitizer');

// ==========================================
// Reusable Candidate Factory
// ==========================================

function createCandidate(index = 0, overrides = {}) {

    return {
        candidateId:
            `CAND_${String(index + 1).padStart(3, '0')}`,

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
        ],

        ...overrides
    };

}

// ==========================================
// Reusable Payload Factory
// ==========================================

function createPayload(
    candidates = [createCandidate()],
    overrides = {}
) {

    return {
        schemaVersion: '1.0.0',

        testCaseId: 'TC_LOGIN_001',

        module: 'LOGIN',

        status: 'failed',

        failureType: 'LOCATOR_TIMEOUT',

        confidence: 'MEDIUM',

        originalLocatorAvailable: true,

        candidateCount: candidates.length,

        candidates,

        ...overrides
    };

}

// ==========================================
// Reusable SUGGEST Response Factory
// ==========================================

function createSuggestResponse(overrides = {}) {

    return {
        schemaVersion: '1.0.0',

        promptVersion: '1.0.0',

        testCaseId: 'TC_LOGIN_001',

        decision: 'SUGGEST',

        candidateId: 'CAND_001',

        strategy: 'DATA_QA',

        reason: 'PREFERRED_STABLE_STRATEGY',

        requiresBrowserValidation: true,

        requiresHumanApproval: true,

        ...overrides
    };

}

// ==========================================
// Reusable ABSTAIN Response Factory
// ==========================================

function createAbstainResponse(overrides = {}) {

    return {
        schemaVersion: '1.0.0',

        promptVersion: '1.0.0',

        testCaseId: 'TC_LOGIN_001',

        decision: 'ABSTAIN',

        candidateId: null,

        strategy: null,

        reason: 'INSUFFICIENT_EVIDENCE',

        requiresBrowserValidation: false,

        requiresHumanApproval: false,

        ...overrides
    };

}

// ==========================================
// Reusable Response Rejection Assertion
// ==========================================

function assertResponseRejected(
    response,
    payload = createPayload()
) {

    assert.throws(

        () => validateLocatorSuggestionResponse(
            response,
            payload
        ),

        /Invalid AI locator suggestion response/

    );

}

// ==========================================
// Reusable Parser Rejection Assertion
// ==========================================

function assertParserRejected(
    rawResponse,
    payload = createPayload()
) {

    assert.throws(

        () => parseLocatorSuggestionResponse(
            rawResponse,
            payload
        ),

        /Invalid AI locator suggestion response/

    );

}

// ==========================================
// SECTION 1: Configuration Validation
// ==========================================

test('TC_AI_LSRS_001 | Verify response schema version', () => {

    assert.equal(
        SCHEMA_VERSION,
        '1.0.0'
    );

});

test('TC_AI_LSRS_002 | Verify maximum response size', () => {

    assert.equal(
        MAX_RESPONSE_BYTES,
        8 * 1024
    );

});

test('TC_AI_LSRS_003 | Verify approved suggestion reasons', () => {

    assert.deepEqual(
        APPROVED_SUGGEST_REASONS,
        [
            'PREFERRED_STABLE_STRATEGY',
            'ALTERNATIVE_STRATEGY_AVAILABLE'
        ]
    );

    assert.equal(
        Object.isFrozen(APPROVED_SUGGEST_REASONS),
        true
    );

});

test('TC_AI_LSRS_004 | Verify approved abstention reasons', () => {

    assert.deepEqual(
        APPROVED_ABSTAIN_REASONS,
        [
            'INSUFFICIENT_EVIDENCE',
            'TARGET_IDENTITY_UNCERTAIN',
            'MANUAL_INVESTIGATION_REQUIRED'
        ]
    );

    assert.equal(
        Object.isFrozen(APPROVED_ABSTAIN_REASONS),
        true
    );

});

// ==========================================
// SECTION 2: Valid Response Scenarios
// ==========================================

test('TC_AI_LSRS_005 | Accept valid suggestion response', () => {

    assert.equal(

        validateLocatorSuggestionResponse(
            createSuggestResponse(),
            createPayload()
        ),

        true

    );

});

test('TC_AI_LSRS_006 | Accept approved alternative strategy', () => {

    const response = createSuggestResponse({

        strategy: 'ARIA_LABEL',

        reason: 'ALTERNATIVE_STRATEGY_AVAILABLE'

    });

    assert.equal(

        validateLocatorSuggestionResponse(
            response,
            createPayload()
        ),

        true

    );

});

test('TC_AI_LSRS_007 | Accept valid abstention response', () => {

    assert.equal(

        validateLocatorSuggestionResponse(
            createAbstainResponse(),
            createPayload()
        ),

        true

    );

});

test('TC_AI_LSRS_008 | Accept all approved suggestion reasons', () => {

    for (const reason of APPROVED_SUGGEST_REASONS) {

        assert.equal(

            validateLocatorSuggestionResponse(

                createSuggestResponse({ reason }),

                createPayload()

            ),

            true

        );

    }

});

test('TC_AI_LSRS_009 | Accept all approved abstention reasons', () => {

    for (const reason of APPROVED_ABSTAIN_REASONS) {

        assert.equal(

            validateLocatorSuggestionResponse(

                createAbstainResponse({ reason }),

                createPayload()

            ),

            true

        );

    }

});

test('TC_AI_LSRS_010 | Accept locally selected non-first candidate', () => {

    const payload = createPayload([

        createCandidate(0, {
            exactMatchStrategies: []
        }),

        createCandidate(1)

    ]);

    const response = createSuggestResponse({

        candidateId: 'CAND_002'

    });

    assert.equal(

        validateLocatorSuggestionResponse(
            response,
            payload
        ),

        true

    );

});

// ==========================================
// SECTION 3: Response Structure Validation
// ==========================================

test('TC_AI_LSRS_011 | Reject invalid response objects', () => {

    const invalidResponses = [
        null,
        undefined,
        [],
        {},
        'invalid',
        100,
        true,
        new Date()
    ];

    for (const response of invalidResponses) {

        assertResponseRejected(response);

    }

});

test('TC_AI_LSRS_012 | Reject missing required response fields', () => {

    const fields = Object.keys(
        createSuggestResponse()
    );

    for (const field of fields) {

        const response =
            createSuggestResponse();

        delete response[field];

        assertResponseRejected(response);

    }

});

test('TC_AI_LSRS_013 | Reject unexpected response fields', () => {

    const response = createSuggestResponse({

        explanation:
            'Use another locator.'

    });

    assertResponseRejected(response);

});

test('TC_AI_LSRS_014 | Reject raw CSS and XPath fields', () => {

    const response = createSuggestResponse({

        cssSelector: '#private-button',

        xpath: '//button'

    });

    assertResponseRejected(response);

});

test('TC_AI_LSRS_015 | Reject executable code fields', () => {

    const response = createSuggestResponse({

        code: "page.locator('#login').click()"

    });

    assertResponseRejected(response);

});

test('TC_AI_LSRS_016 | Reject inherited response properties', () => {

    const response = Object.create(
        createSuggestResponse()
    );

    assertResponseRejected(response);

});

test('TC_AI_LSRS_017 | Reject response getters without executing them', () => {

    const response =
        createSuggestResponse();

    let getterExecuted = false;

    Object.defineProperty(
        response,
        'strategy',
        {
            enumerable: true,

            get() {

                getterExecuted = true;

                return 'DATA_QA';

            }
        }
    );

    assertResponseRejected(response);

    assert.equal(
        getterExecuted,
        false
    );

});

test('TC_AI_LSRS_018 | Reject symbol and non-enumerable properties', () => {

    const symbolResponse =
        createSuggestResponse();

    symbolResponse[Symbol('hidden')] =
        'private-data';

    assertResponseRejected(
        symbolResponse
    );

    const hiddenResponse =
        createSuggestResponse();

    Object.defineProperty(
        hiddenResponse,
        'strategy',
        {
            value: 'DATA_QA',

            enumerable: false
        }
    );

    assertResponseRejected(
        hiddenResponse
    );

});

// ==========================================
// SECTION 4: Metadata Validation
// ==========================================

test('TC_AI_LSRS_019 | Reject unsupported schema version', () => {

    assertResponseRejected(

        createSuggestResponse({

            schemaVersion: '9.9.9'

        })

    );

});

test('TC_AI_LSRS_020 | Reject unsupported prompt version', () => {

    assertResponseRejected(

        createSuggestResponse({

            promptVersion: '9.9.9'

        })

    );

});

test('TC_AI_LSRS_021 | Reject mismatched test case ID', () => {

    assertResponseRejected(

        createSuggestResponse({

            testCaseId: 'TC_LOGIN_002'

        })

    );

});

test('TC_AI_LSRS_022 | Reject unapproved decision values', () => {

    const decisions = [
        'AUTO_FIX',
        'EXECUTE',
        'suggest',
        'UNKNOWN',
        null,
        true
    ];

    for (const decision of decisions) {

        assertResponseRejected(

            createSuggestResponse({
                decision
            })

        );

    }

});

test('TC_AI_LSRS_023 | Reject non-boolean approval flags', () => {

    const invalidValues = [
        'true',
        'false',
        1,
        0,
        null,
        {},
        []
    ];

    for (const value of invalidValues) {

        assertResponseRejected(

            createSuggestResponse({

                requiresBrowserValidation: value

            })

        );

        assertResponseRejected(

            createSuggestResponse({

                requiresHumanApproval: value

            })

        );

    }

});

// ==========================================
// SECTION 5: SUGGEST Decision Restrictions
// ==========================================

test('TC_AI_LSRS_024 | Reject invented candidate IDs', () => {

    const candidateIds = [
        'CAND_999',
        'CAND_000',
        'UNKNOWN',
        null,
        1
    ];

    for (const candidateId of candidateIds) {

        assertResponseRejected(

            createSuggestResponse({
                candidateId
            })

        );

    }

});

test('TC_AI_LSRS_025 | Reject unrelated existing candidate', () => {

    const payload = createPayload([

        createCandidate(0),

        createCandidate(1, {
            exactMatchStrategies: []
        })

    ]);

    assertResponseRejected(

        createSuggestResponse({

            candidateId: 'CAND_002'

        }),

        payload

    );

});

test('TC_AI_LSRS_026 | Reject unavailable locator strategy', () => {

    assertResponseRejected(

        createSuggestResponse({

            strategy: 'DATA_TEST_ID'

        })

    );

});

test('TC_AI_LSRS_027 | Reject original exact-match strategy', () => {

    assertResponseRejected(

        createSuggestResponse({

            strategy: 'CSS_ID'

        })

    );

});

test('TC_AI_LSRS_028 | Reject unsupported or executable strategies', () => {

    const strategies = [
        'ROLE',
        'CSS_TYPE',
        'EXECUTE_JAVASCRIPT',
        'XPATH',
        '#login-button',
        null,
        100,
        {}
    ];

    for (const strategy of strategies) {

        assertResponseRejected(

            createSuggestResponse({
                strategy
            })

        );

    }

});

test('TC_AI_LSRS_029 | Reject incompatible suggestion reasons', () => {

    const reasons = [
        'INSUFFICIENT_EVIDENCE',
        'TARGET_IDENTITY_UNCERTAIN',
        'MANUAL_INVESTIGATION_REQUIRED',
        'AUTO_FIX_REQUIRED',
        null
    ];

    for (const reason of reasons) {

        assertResponseRejected(

            createSuggestResponse({
                reason
            })

        );

    }

});

test('TC_AI_LSRS_030 | Prevent bypassing browser validation', () => {

    assertResponseRejected(

        createSuggestResponse({

            requiresBrowserValidation: false

        })

    );

});

test('TC_AI_LSRS_031 | Prevent bypassing human approval', () => {

    assertResponseRejected(

        createSuggestResponse({

            requiresHumanApproval: false

        })

    );

});

// ==========================================
// SECTION 6: ABSTAIN Decision Restrictions
// ==========================================

test('TC_AI_LSRS_032 | Reject abstention containing candidate ID', () => {

    assertResponseRejected(

        createAbstainResponse({

            candidateId: 'CAND_001'

        })

    );

});

test('TC_AI_LSRS_033 | Reject abstention containing locator strategy', () => {

    assertResponseRejected(

        createAbstainResponse({

            strategy: 'DATA_QA'

        })

    );

});

test('TC_AI_LSRS_034 | Reject incompatible abstention reasons', () => {

    const reasons = [
        'PREFERRED_STABLE_STRATEGY',
        'ALTERNATIVE_STRATEGY_AVAILABLE',
        'UNKNOWN',
        null
    ];

    for (const reason of reasons) {

        assertResponseRejected(

            createAbstainResponse({
                reason
            })

        );

    }

});

test('TC_AI_LSRS_035 | Reject inconsistent abstention approval flags', () => {

    assertResponseRejected(

        createAbstainResponse({

            requiresBrowserValidation: true

        })

    );

    assertResponseRejected(

        createAbstainResponse({

            requiresHumanApproval: true

        })

    );

});

// ==========================================
// SECTION 7: Local Authorization Enforcement
// ==========================================

test('TC_AI_LSRS_036 | Reject suggestion when local scorer abstains', () => {

    const payload = createPayload([

        createCandidate(0, {

            exactMatchStrategies: []

        })

    ]);

    assert.throws(

        () => validateLocatorSuggestionResponse(

            createSuggestResponse(),

            payload

        ),

        /Local candidate review is not permitted/

    );

});

test('TC_AI_LSRS_037 | Reject suggestion for ambiguous target evidence', () => {

    const payload = createPayload([

        createCandidate(0),

        createCandidate(1)

    ]);

    assert.throws(

        () => validateLocatorSuggestionResponse(

            createSuggestResponse(),

            payload

        ),

        /Local candidate review is not permitted/

    );

});

test('TC_AI_LSRS_038 | Reject AI response for actionability failures', () => {

    const failureTypes = [
        'ELEMENT_DETACHED',
        'ELEMENT_OBSTRUCTED',
        'ELEMENT_NOT_VISIBLE',
        'ELEMENT_NOT_ENABLED',
        'ELEMENT_NOT_STABLE'
    ];

    for (const failureType of failureTypes) {

        const payload = createPayload(

            [createCandidate()],

            { failureType }

        );

        assert.throws(

            () => validateLocatorSuggestionResponse(

                createSuggestResponse(),

                payload

            ),

            /Local candidate review is not permitted/

        );

    }

});

test('TC_AI_LSRS_039 | Reject externally supplied scoring authorization', () => {

    const payload = createPayload(

        [createCandidate()],

        {

            scoringResult: {

                status: 'REVIEW_REQUIRED',

                reviewCandidateId: 'CAND_001'

            }

        }

    );

    assert.throws(

        () => validateLocatorSuggestionResponse(

            createSuggestResponse(),

            payload

        ),

        /Invalid AI locator payload/

    );

});

// ==========================================
// SECTION 8: JSON Parsing and Size Boundaries
// ==========================================

test('TC_AI_LSRS_040 | Parse valid suggestion JSON response', () => {

    const expected =
        createSuggestResponse();

    const result =
        parseLocatorSuggestionResponse(

            JSON.stringify(expected),

            createPayload()

        );

    assert.deepEqual(
        result,
        expected
    );

});

test('TC_AI_LSRS_041 | Parse valid abstention JSON response', () => {

    const expected =
        createAbstainResponse();

    const result =
        parseLocatorSuggestionResponse(

            JSON.stringify(expected),

            createPayload()

        );

    assert.deepEqual(
        result,
        expected
    );

});

test('TC_AI_LSRS_042 | Reject empty and non-string raw responses', () => {

    const invalidResponses = [
        null,
        undefined,
        '',
        '   ',
        '\n\t',
        100,
        {},
        []
    ];

    for (const response of invalidResponses) {

        assertParserRejected(response);

    }

});

test('TC_AI_LSRS_043 | Reject malformed and Markdown-wrapped JSON', () => {

    const validJson = JSON.stringify(
        createSuggestResponse()
    );

    const invalidResponses = [
        '{',
        '{"decision":}',
        '```json\n' + validJson + '\n```',
        'Here is the result: ' + validJson,
        validJson + '\nAdditional explanation'
    ];

    for (const response of invalidResponses) {

        assertParserRejected(response);

    }

});

test('TC_AI_LSRS_044 | Reject parsed JSON with invalid root structure', () => {

    const invalidResponses = [
        'null',
        '[]',
        '{}',
        'true',
        '100',
        '"invalid"'
    ];

    for (const response of invalidResponses) {

        assertParserRejected(response);

    }

});

test('TC_AI_LSRS_045 | Accept exact maximum response byte boundary', () => {

    const response = JSON.stringify(
        createSuggestResponse()
    );

    const paddingLength =
        MAX_RESPONSE_BYTES -
        Buffer.byteLength(response, 'utf8');

    const boundedResponse =
        response + ' '.repeat(paddingLength);

    assert.equal(

        Buffer.byteLength(
            boundedResponse,
            'utf8'
        ),

        MAX_RESPONSE_BYTES

    );

    assert.deepEqual(

        parseLocatorSuggestionResponse(

            boundedResponse,

            createPayload()

        ),

        createSuggestResponse()

    );

});

test('TC_AI_LSRS_046 | Reject oversized raw responses before parsing', () => {

    const response = JSON.stringify(
        createSuggestResponse()
    );

    const paddingLength =
        MAX_RESPONSE_BYTES -
        Buffer.byteLength(response, 'utf8') +
        1;

    const oversizedResponse =
        response + ' '.repeat(paddingLength);

    assert.throws(

        () => parseLocatorSuggestionResponse(

            oversizedResponse,

            createPayload()

        ),

        /Response exceeds the approved size limit/

    );

    // Verify UTF-8 bytes rather than
    // JavaScript character count.

    const multibyteResponse =
        'é'.repeat(
            Math.floor(MAX_RESPONSE_BYTES / 2) + 1
        );

    assert.throws(

        () => parseLocatorSuggestionResponse(

            multibyteResponse,

            createPayload()

        ),

        /Response exceeds the approved size limit/

    );

});

// ==========================================
// SECTION 9: Security and Integrity
// ==========================================

test('TC_AI_LSRS_047 | Reject prototype pollution and custom serialization fields', () => {

    const response = JSON.stringify(
        createSuggestResponse()
    );

    const pollutedResponse =

        response.slice(0, -1) +

        ',"__proto__":{"polluted":true}}';

    assertParserRejected(
        pollutedResponse
    );

    assert.equal(
        Object.prototype.polluted,
        undefined
    );

    let serializationExecuted = false;

    const customResponse =
        createSuggestResponse({

            toJSON() {

                serializationExecuted = true;

                return {};

            }

        });

    assertResponseRejected(
        customResponse
    );

    assert.equal(
        serializationExecuted,
        false
    );

});

test('TC_AI_LSRS_048 | Prevent raw sensitive values in validation errors', () => {

    const privateValue =
        'DummyPrivateToken123456';

    const invalidResponse =
        createSuggestResponse({

            strategy: privateValue

        });

    assert.throws(

        () => validateLocatorSuggestionResponse(

            invalidResponse,

            createPayload()

        ),

        error => {

            assert.ok(

                error.message.includes(
                    'Invalid AI locator suggestion response'
                )

            );

            assert.equal(

                error.message.includes(
                    privateValue
                ),

                false

            );

            return true;

        }

    );

    assert.throws(

        () => parseLocatorSuggestionResponse(

            `invalid-json-${privateValue}`,

            createPayload()

        ),

        error => {

            assert.equal(

                error.message.includes(
                    privateValue
                ),

                false

            );

            return true;

        }

    );

});

test('TC_AI_LSRS_049 | Preserve original response and evidence without mutation', () => {

    const response =
        createSuggestResponse();

    const payload =
        createPayload();

    const responseSnapshot =
        structuredClone(response);

    const payloadSnapshot =
        structuredClone(payload);

    Object.freeze(response);

    for (const candidate of payload.candidates) {

        Object.freeze(
            candidate.availableStrategies
        );

        Object.freeze(
            candidate.exactMatchStrategies
        );

        Object.freeze(candidate);

    }

    Object.freeze(payload.candidates);

    Object.freeze(payload);

    validateLocatorSuggestionResponse(
        response,
        payload
    );

    const parsedResponse =
        parseLocatorSuggestionResponse(

            JSON.stringify(response),

            payload

        );

    assert.deepEqual(
        response,
        responseSnapshot
    );

    assert.deepEqual(
        payload,
        payloadSnapshot
    );

    assert.deepEqual(
        parsedResponse,
        responseSnapshot
    );

    assert.notEqual(
        parsedResponse,
        response
    );

});

// ==========================================
// SECTION 10: Complete Offline Integration
// ==========================================

test('TC_AI_LSRS_050 | Validate complete offline locator suggestion workflow', () => {

    // Synthetic browser evidence.
    // No actual external API communication.

    const localEvidence = {

        collectorVersion: '1.0.0',

        testCaseId: 'TC_LOGIN_001',

        status: 'failed',

        detection: {

            isLocatorFailure: true,

            requiresLocatorReview: true,

            failureType: 'LOCATOR_TIMEOUT',

            confidence: 'MEDIUM'

        },

        collectionStatus: 'COLLECTED',

        originalLocator: '#private-login-button',

        candidateElements: [

            {

                tagName: 'button',

                attributes: {

                    id: 'private-login-button',

                    dataQa: 'private-login-submit',

                    ariaLabel: 'Private Login'

                },

                visible: true,

                enabled: true

            },

            {

                tagName: 'input',

                attributes: {

                    id: '[REDACTED_EMAIL]',

                    name: 'customer@example.com'

                },

                visible: true,

                enabled: true

            }

        ],

        candidateCount: 2

    };

    // Step 1: Sanitize local evidence.

    const payload =
        sanitizeLocatorEvidence(localEvidence);

    // Step 2: Build restricted AI context.

    const context =
        buildSuggestionContext(payload);

    // Step 3: Generate dedicated prompt.

    const prompt =
        buildLocatorSuggestionPrompt(payload);

    // Step 4: Simulate approved AI response.

    const mockResponse =
        createSuggestResponse({

            candidateId:
                context.candidateId,

            strategy:
                context.approvedStrategies[0].strategy

        });

    // Step 5: Parse and validate response.

    const result =
        parseLocatorSuggestionResponse(

            JSON.stringify(mockResponse),

            payload

        );

    // Step 6: Verify final advisory result.

    assert.equal(
        result.decision,
        'SUGGEST'
    );

    assert.equal(
        result.candidateId,
        'CAND_001'
    );

    assert.equal(
        result.strategy,
        'DATA_QA'
    );

    assert.equal(
        result.requiresBrowserValidation,
        true
    );

    assert.equal(
        result.requiresHumanApproval,
        true
    );

    assert.equal(
        Object.keys(result).length,
        9
    );

    // Step 7: Verify sensitive data exclusion.

    const serializedResult =
        JSON.stringify(result);

    const prohibitedValues = [
        'private-login-button',
        'private-login-submit',
        'Private Login',
        'customer@example.com',
        '[REDACTED_EMAIL]'
    ];

    for (const value of prohibitedValues) {

        assert.equal(
            prompt.includes(value),
            false
        );

        assert.equal(
            serializedResult.includes(value),
            false
        );

    }

});