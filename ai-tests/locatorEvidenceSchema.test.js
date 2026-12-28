'use strict';

// ==========================================
// Locator Evidence Schema Unit Tests
// ==========================================
//
// Coverage:
// - Schema configuration
// - Valid payload validation
// - Test case inventory
// - Candidate validation
// - Boundary validation
// - Security validation
// - Sanitizer and schema integration
// - JSON serialization
//
// No browser or external AI API required.
// ==========================================

const test = require('node:test');

const assert = require('node:assert/strict');

const {
    SCHEMA_VERSION,
    MAX_CANDIDATES,
    MAX_PAYLOAD_BYTES,
    validateLocatorEvidence,
    serializeLocatorEvidence
} = require('../ai/schemas/locatorEvidenceSchema');

const {
    sanitizeLocatorEvidence
} = require('../ai/collectors/locatorEvidenceSanitizer');


// ==========================================
// Reusable Test Data
// ==========================================

const APPROVED_STRATEGIES = [

    'DATA_TEST_ID',
    'DATA_QA',
    'CSS_ID',
    'CSS_NAME',
    'ARIA_LABEL',
    'PLACEHOLDER',
    'ROLE',
    'CSS_TYPE'

];


function createCandidate(index = 0, overrides = {}) {

    return {

        candidateId:
            `CAND_${String(index + 1).padStart(3, '0')}`,

        elementCategory: 'button',

        visible: true,

        enabled: true,

        availableStrategies: [
            'DATA_QA',
            'CSS_ID'
        ],

        exactMatchStrategies: [
            'CSS_ID'
        ],

        ...overrides

    };

}


function createPayload(overrides = {}) {

    return {

        schemaVersion: '1.0.0',

        testCaseId: 'TC_LOGIN_001',

        module: 'LOGIN',

        status: 'failed',

        failureType: 'ELEMENT_NOT_FOUND',

        confidence: 'HIGH',

        originalLocatorAvailable: true,

        candidateCount: 1,

        candidates: [
            createCandidate()
        ],

        ...overrides

    };

}


// ==========================================
// Reusable Rejection Assertion
// ==========================================

function assertRejected(payload, expectedError) {

    assert.throws(

        () => validateLocatorEvidence(payload),

        expectedError

    );

}


// ==========================================
// SECTION 1: Schema Configuration
// ==========================================

test('TC_AI_LESC_001 | Verify schema version', () => {

    assert.equal(SCHEMA_VERSION, '1.0.0');

});


test('TC_AI_LESC_002 | Verify maximum candidate limit', () => {

    assert.equal(MAX_CANDIDATES, 30);

});


test('TC_AI_LESC_003 | Verify maximum payload size', () => {

    assert.equal(MAX_PAYLOAD_BYTES, 16384);

});


// ==========================================
// SECTION 2: Positive Payload Validation
// ==========================================

test('TC_AI_LESC_004 | Accept valid locator evidence', () => {

    assert.equal(

        validateLocatorEvidence(createPayload()),

        true

    );

});


test('TC_AI_LESC_005 | Accept timed-out failure status', () => {

    assert.equal(

        validateLocatorEvidence(

            createPayload({
                status: 'timedOut'
            })

        ),

        true

    );

});


test('TC_AI_LESC_006 | Accept approved confidence levels', () => {

    for (const confidence of ['LOW', 'MEDIUM', 'HIGH']) {

        assert.equal(

            validateLocatorEvidence(

                createPayload({ confidence })

            ),

            true

        );

    }

});


test('TC_AI_LESC_007 | Accept approved failure categories', () => {

    const failureTypes = [

        'INVALID_SELECTOR',
        'STRICT_MODE_VIOLATION',
        'ELEMENT_DETACHED',
        'ELEMENT_OBSTRUCTED',
        'ELEMENT_NOT_VISIBLE',
        'ELEMENT_NOT_ENABLED',
        'ELEMENT_NOT_STABLE',
        'ELEMENT_NOT_FOUND',
        'LOCATOR_TIMEOUT'

    ];

    for (const failureType of failureTypes) {

        assert.equal(

            validateLocatorEvidence(

                createPayload({ failureType })

            ),

            true

        );

    }

});


test('TC_AI_LESC_008 | Accept all approved element categories', () => {

    const categories = [

        'button',
        'input',
        'select',
        'textarea',
        'a',
        'div',
        'span',
        'label',
        'other'

    ];

    for (const elementCategory of categories) {

        const payload = createPayload({

            candidates: [

                createCandidate(0, {
                    elementCategory
                })

            ]

        });

        assert.equal(

            validateLocatorEvidence(payload),

            true

        );

    }

});


test('TC_AI_LESC_009 | Accept all approved locator strategies', () => {

    const payload = createPayload({

        candidates: [

            createCandidate(0, {

                availableStrategies: [
                    ...APPROVED_STRATEGIES
                ],

                exactMatchStrategies: [
                    ...APPROVED_STRATEGIES
                ]

            })

        ]

    });

    assert.equal(

        validateLocatorEvidence(payload),

        true

    );

});


test('TC_AI_LESC_010 | Accept hidden and disabled candidates', () => {

    const payload = createPayload({

        candidates: [

            createCandidate(0, {

                visible: false,

                enabled: false

            })

        ]

    });

    assert.equal(

        validateLocatorEvidence(payload),

        true

    );

});


// ==========================================
// SECTION 3: Approved Test Case Inventory
// ==========================================

test('TC_AI_LESC_011 | Validate all 35 approved test case IDs', () => {

    const modules = {

        HOME: 1,
        REG: 2,
        LOGIN: 5,
        PROD: 5,
        CART: 5,
        CHK: 6,
        CONTACT: 4,
        SUB: 3,
        UTIL_AD: 2,
        UTIL_ENV: 1,
        UTIL_ACC: 1

    };

    let validatedCount = 0;

    for (const [module, count] of Object.entries(modules)) {

        for (let index = 1; index <= count; index++) {

            const testCaseId =
                `TC_${module}_${String(index).padStart(3, '0')}`;

            assert.equal(

                validateLocatorEvidence(

                    createPayload({

                        testCaseId,

                        module

                    })

                ),

                true

            );

            validatedCount++;

        }

    }

    assert.equal(validatedCount, 35);

});


test('TC_AI_LESC_012 | Reject unapproved test case IDs', () => {

    for (const testCaseId of [

        'UNKNOWN_TC',
        'TC_LOGIN_999',
        'TC_PRIVATE_001',
        'TC_LOGIN_001_PRIVATE',
        null,
        123

    ]) {

        assertRejected(

            createPayload({ testCaseId }),

            /Unapproved test case ID/

        );

    }

});


test('TC_AI_LESC_013 | Reject incorrect test module mapping', () => {

    assertRejected(

        createPayload({
            module: 'CART'
        }),

        /Invalid test module mapping/

    );

});


// ==========================================
// SECTION 4: Top-Level Payload Validation
// ==========================================

test('TC_AI_LESC_014 | Reject invalid payload objects', () => {

    for (const payload of [

        null,
        undefined,
        [],
        'invalid',
        123,
        new Date()

    ]) {

        assertRejected(

            payload,

            /Expected a plain object/

        );

    }

});


test('TC_AI_LESC_015 | Reject unsupported schema version', () => {

    assertRejected(

        createPayload({
            schemaVersion: '9.9.9'
        }),

        /Unsupported schema version/

    );

});


test('TC_AI_LESC_016 | Reject missing payload fields', () => {

    const payload = createPayload();

    delete payload.confidence;

    assertRejected(

        payload,

        /Unexpected or missing object fields/

    );

});


test('TC_AI_LESC_017 | Reject unexpected payload fields', () => {

    assertRejected(

        createPayload({

            rawError: 'DummyPrivateError'

        }),

        /Unexpected or missing object fields/

    );

});


test('TC_AI_LESC_018 | Reject unsupported execution statuses', () => {

    for (const status of [

        'passed',
        'skipped',
        'interrupted',
        'broken',
        null

    ]) {

        assertRejected(

            createPayload({ status }),

            /Unapproved enum value/

        );

    }

});


test('TC_AI_LESC_019 | Reject unsupported failure categories', () => {

    for (const failureType of [

        'ENVIRONMENT_FAILURE',
        'ASSERTION_FAILURE',
        'UNKNOWN',
        'PrivateFailureType'

    ]) {

        assertRejected(

            createPayload({ failureType }),

            /Unapproved enum value/

        );

    }

});


test('TC_AI_LESC_020 | Reject invalid confidence levels', () => {

    for (const confidence of [

        'CERTAIN',
        'high',
        100,
        null

    ]) {

        assertRejected(

            createPayload({ confidence }),

            /Unapproved enum value/

        );

    }

});


test('TC_AI_LESC_021 | Reject invalid original locator availability', () => {

    for (const originalLocatorAvailable of [

        'true',
        1,
        null,
        undefined

    ]) {

        assertRejected(

            createPayload({
                originalLocatorAvailable
            }),

            /Invalid original locator availability/

        );

    }

});


// ==========================================
// SECTION 5: Candidate Boundary Validation
// ==========================================

test('TC_AI_LESC_022 | Accept empty candidate collection', () => {

    assert.equal(

        validateLocatorEvidence(

            createPayload({

                candidateCount: 0,

                candidates: []

            })

        ),

        true

    );

});


test('TC_AI_LESC_023 | Accept maximum candidate boundary', () => {

    const candidates = Array.from(

        { length: 30 },

        (_, index) => createCandidate(index)

    );

    assert.equal(

        validateLocatorEvidence(

            createPayload({

                candidateCount: 30,

                candidates

            })

        ),

        true

    );

});


test('TC_AI_LESC_024 | Reject excessive candidate collection', () => {

    const candidates = Array.from(

        { length: 31 },

        (_, index) => createCandidate(index)

    );

    assertRejected(

        createPayload({

            candidateCount: 31,

            candidates

        }),

        /Invalid array/

    );

});


test('TC_AI_LESC_025 | Reject inconsistent candidate count', () => {

    assertRejected(

        createPayload({
            candidateCount: 2
        }),

        /Inconsistent candidate count/

    );

});


test('TC_AI_LESC_026 | Reject invalid candidate count values', () => {

    for (const candidateCount of [

        -1,
        1.5,
        '1',
        NaN,
        Infinity,
        null,
        31

    ]) {

        assertRejected(

            createPayload({ candidateCount }),

            /Inconsistent candidate count/

        );

    }

});


test('TC_AI_LESC_027 | Reject invalid candidate collections', () => {

    for (const candidates of [

        null,
        undefined,
        {},
        'invalid',
        123

    ]) {

        assertRejected(

            createPayload({ candidates }),

            /Invalid array/

        );

    }

});


test('TC_AI_LESC_028 | Reject sparse candidate arrays', () => {

    const candidates = new Array(2);

    candidates[0] = createCandidate();

    assertRejected(

        createPayload({

            candidateCount: 2,

            candidates

        }),

        /Unexpected array properties|Invalid array entry/

    );

});


// ==========================================
// SECTION 6: Individual Candidate Validation
// ==========================================

test('TC_AI_LESC_029 | Reject invalid candidate objects', () => {

    for (const candidate of [

        null,
        undefined,
        [],
        'invalid',
        123

    ]) {

        assertRejected(

            createPayload({

                candidates: [candidate]

            }),

            /Expected a plain object/

        );

    }

});


test('TC_AI_LESC_030 | Reject missing candidate fields', () => {

    const candidate = createCandidate();

    delete candidate.visible;

    assertRejected(

        createPayload({

            candidates: [candidate]

        }),

        /Unexpected or missing object fields/

    );

});


test('TC_AI_LESC_031 | Reject unexpected candidate fields', () => {

    const candidate = createCandidate(0, {

        rawLocator: '#private-login-button'

    });

    assertRejected(

        createPayload({

            candidates: [candidate]

        }),

        /Unexpected or missing object fields/

    );

});


test('TC_AI_LESC_032 | Reject invalid candidate ID sequence', () => {

    for (const candidateId of [

        'CAND_000',
        'CAND_002',
        'CAND_031',
        'PRIVATE_ID',
        null

    ]) {

        assertRejected(

            createPayload({

                candidates: [

                    createCandidate(0, {
                        candidateId
                    })

                ]

            }),

            /Invalid candidate ID sequence/

        );

    }

});


test('TC_AI_LESC_033 | Reject duplicate candidate IDs', () => {

    assertRejected(

        createPayload({

            candidateCount: 2,

            candidates: [

                createCandidate(0),

                createCandidate(0)

            ]

        }),

        /Invalid candidate ID sequence/

    );

});


test('TC_AI_LESC_034 | Reject unapproved element categories', () => {

    for (const elementCategory of [

        'custom-private-element',
        'script',
        'BUTTON',
        null

    ]) {

        assertRejected(

            createPayload({

                candidates: [

                    createCandidate(0, {
                        elementCategory
                    })

                ]

            }),

            /Unapproved enum value/

        );

    }

});


test('TC_AI_LESC_035 | Reject invalid candidate visibility', () => {

    assertRejected(

        createPayload({

            candidates: [

                createCandidate(0, {

                    visible: 'true'

                })

            ]

        }),

        /Invalid candidate state/

    );

});


test('TC_AI_LESC_036 | Reject invalid candidate enabled state', () => {

    assertRejected(

        createPayload({

            candidates: [

                createCandidate(0, {

                    enabled: 1

                })

            ]

        }),

        /Invalid candidate state/

    );

});


// ==========================================
// SECTION 7: Locator Strategy Validation
// ==========================================

test('TC_AI_LESC_037 | Accept empty strategy collections', () => {

    const payload = createPayload({

        candidates: [

            createCandidate(0, {

                availableStrategies: [],

                exactMatchStrategies: []

            })

        ]

    });

    assert.equal(

        validateLocatorEvidence(payload),

        true

    );

});


test('TC_AI_LESC_038 | Reject unapproved available strategies', () => {

    assertRejected(

        createPayload({

            candidates: [

                createCandidate(0, {

                    availableStrategies: [
                        'RAW_XPATH'
                    ]

                })

            ]

        }),

        /Unapproved enum value/

    );

});


test('TC_AI_LESC_039 | Reject unapproved exact match strategies', () => {

    assertRejected(

        createPayload({

            candidates: [

                createCandidate(0, {

                    exactMatchStrategies: [
                        'PRIVATE_SELECTOR'
                    ]

                })

            ]

        }),

        /Unapproved enum value/

    );

});


test('TC_AI_LESC_040 | Reject duplicate available strategies', () => {

    assertRejected(

        createPayload({

            candidates: [

                createCandidate(0, {

                    availableStrategies: [
                        'CSS_ID',
                        'CSS_ID'
                    ]

                })

            ]

        }),

        /Duplicate enum value/

    );

});


test('TC_AI_LESC_041 | Reject duplicate exact match strategies', () => {

    assertRejected(

        createPayload({

            candidates: [

                createCandidate(0, {

                    exactMatchStrategies: [
                        'CSS_ID',
                        'CSS_ID'
                    ]

                })

            ]

        }),

        /Duplicate enum value/

    );

});


test('TC_AI_LESC_042 | Reject inconsistent exact match strategies', () => {

    assertRejected(

        createPayload({

            candidates: [

                createCandidate(0, {

                    availableStrategies: [
                        'DATA_QA'
                    ],

                    exactMatchStrategies: [
                        'CSS_ID'
                    ]

                })

            ]

        }),

        /Inconsistent exact match strategy/

    );

});


test('TC_AI_LESC_043 | Reject exact matches without original locator', () => {

    assertRejected(

        createPayload({

            originalLocatorAvailable: false

        }),

        /Exact match requires original locator/

    );

});


test('TC_AI_LESC_044 | Accept missing original locator without exact matches', () => {

    const payload = createPayload({

        originalLocatorAvailable: false,

        candidates: [

            createCandidate(0, {

                exactMatchStrategies: []

            })

        ]

    });

    assert.equal(

        validateLocatorEvidence(payload),

        true

    );

});


test('TC_AI_LESC_045 | Reject malformed strategy arrays', () => {

    for (const availableStrategies of [

        null,
        undefined,
        'CSS_ID',
        {},
        new Array(2),
        Array(9).fill('CSS_ID')

    ]) {

        assertRejected(

            createPayload({

                candidates: [

                    createCandidate(0, {
                        availableStrategies
                    })

                ]

            }),

            /Invalid array|Unexpected array properties/

        );

    }

});


// ==========================================
// SECTION 8: Security Validation
// ==========================================

test('TC_AI_LESC_046 | Reject inherited payload properties', () => {

    const payload = Object.assign(

        Object.create({
            secret: 'PrivateInheritedValue'
        }),

        createPayload()

    );

    assertRejected(

        payload,

        /Expected a plain object/

    );

});


test('TC_AI_LESC_047 | Reject symbol-based payload properties', () => {

    const payload = createPayload();

    payload[Symbol('private')] =
        'PrivateSymbolValue';

    assertRejected(

        payload,

        /Unexpected or missing object fields/

    );

});


test('TC_AI_LESC_048 | Reject non-enumerable payload properties', () => {

    const payload = createPayload();

    Object.defineProperty(payload, 'confidence', {

        value: 'HIGH',

        enumerable: false

    });

    assertRejected(

        payload,

        /Invalid object property/

    );

});


test('TC_AI_LESC_049 | Reject payload getters without invoking them', () => {

    let getterCalled = false;

    const payload = createPayload();

    Object.defineProperty(payload, 'confidence', {

        enumerable: true,

        get() {

            getterCalled = true;

            return 'PrivateValue';

        }

    });

    assertRejected(

        payload,

        /Invalid object property/

    );

    assert.equal(getterCalled, false);

});


test('TC_AI_LESC_050 | Reject candidate getters without invoking them', () => {

    let getterCalled = false;

    const candidate = createCandidate();

    Object.defineProperty(candidate, 'visible', {

        enumerable: true,

        get() {

            getterCalled = true;

            return true;

        }

    });

    assertRejected(

        createPayload({

            candidates: [candidate]

        }),

        /Invalid object property/

    );

    assert.equal(getterCalled, false);

});


test('TC_AI_LESC_051 | Reject accessor-based array entries', () => {

    let getterCalled = false;

    const candidates = [];

    Object.defineProperty(candidates, '0', {

        enumerable: true,

        get() {

            getterCalled = true;

            return createCandidate();

        }

    });

    assertRejected(

        createPayload({ candidates }),

        /Invalid array entry/

    );

    assert.equal(getterCalled, false);

});


test('TC_AI_LESC_052 | Reject additional array properties', () => {

    const candidates = [
        createCandidate()
    ];

    candidates.secret =
        'PrivateArrayValue';

    assertRejected(

        createPayload({ candidates }),

        /Unexpected array properties/

    );

});


test('TC_AI_LESC_053 | Reject unauthorized serialization hooks', () => {

    let hookCalled = false;

    const payload = createPayload();

    payload.toJSON = function () {

        hookCalled = true;

        return {
            secret: 'PrivateSerializationValue'
        };

    };

    assert.throws(

        () => serializeLocatorEvidence(payload),

        /Unexpected or missing object fields/

    );

    assert.equal(hookCalled, false);

});


test('TC_AI_LESC_054 | Reject prototype pollution properties', () => {

    const payload = createPayload();

    Object.defineProperty(payload, '__proto__', {

        value: {
            polluted: true
        },

        enumerable: true

    });

    assertRejected(

        payload,

        /Unexpected or missing object fields/

    );

    assert.equal(

        Object.prototype.polluted,

        undefined

    );

});


test('TC_AI_LESC_055 | Prevent sensitive values in validation errors', () => {

    const privateValue =
        'DummyPrivateAccessToken123';

    const payload = createPayload({

        confidence: privateValue

    });

    assert.throws(

        () => validateLocatorEvidence(payload),

        error => {

            assert.match(

                error.message,

                /Unapproved enum value/

            );

            assert.equal(

                error.message.includes(privateValue),

                false

            );

            return true;

        }

    );

});


// ==========================================
// SECTION 9: Serialization and Data Integrity
// ==========================================

test('TC_AI_LESC_056 | Serialize valid payload into JSON', () => {

    const payload = createPayload();

    const serialized =
        serializeLocatorEvidence(payload);

    assert.equal(typeof serialized, 'string');

    assert.deepEqual(

        JSON.parse(serialized),

        payload

    );

});


test('TC_AI_LESC_057 | Reject invalid payload before serialization', () => {

    assert.throws(

        () => serializeLocatorEvidence(

            createPayload({

                secret: 'PrivateValue'

            })

        ),

        /Unexpected or missing object fields/

    );

});


test('TC_AI_LESC_058 | Keep maximum valid candidate payload within size limit', () => {

    const candidates = Array.from(

        { length: MAX_CANDIDATES },

        (_, index) => createCandidate(index, {

            availableStrategies: [
                ...APPROVED_STRATEGIES
            ],

            exactMatchStrategies: [
                ...APPROVED_STRATEGIES
            ]

        })

    );

    const payload = createPayload({

        candidateCount: MAX_CANDIDATES,

        candidates

    });

    const serialized =
        serializeLocatorEvidence(payload);

    const payloadBytes =
        Buffer.byteLength(serialized, 'utf8');

    assert.ok(payloadBytes > 0);

    assert.ok(payloadBytes <= MAX_PAYLOAD_BYTES);

});


test('TC_AI_LESC_059 | Preserve original payload without mutation', () => {

    const payload = createPayload();

    const originalSnapshot =
        structuredClone(payload);

    Object.freeze(

        payload.candidates[0].availableStrategies

    );

    Object.freeze(

        payload.candidates[0].exactMatchStrategies

    );

    Object.freeze(payload.candidates[0]);

    Object.freeze(payload.candidates);

    Object.freeze(payload);

    assert.equal(

        validateLocatorEvidence(payload),

        true

    );

    serializeLocatorEvidence(payload);

    assert.deepEqual(

        payload,

        originalSnapshot

    );

});


// ==========================================
// SECTION 10: Sanitizer and Schema Integration
// ==========================================

test('TC_AI_LESC_060 | Validate and serialize sanitized locator evidence', () => {

    // Simulate actual collector output.

    const localEvidence = {

        collectorVersion: '1.0.0',

        collectedAt: '2026-12-29T00:00:00.000Z',

        testCaseId: 'TC_LOGIN_001',

        status: 'failed',

        detection: {

            detectorVersion: '1.0.0',

            isLocatorFailure: true,

            failureType: 'ELEMENT_NOT_FOUND',

            confidence: 'HIGH',

            reason: 'SPECIFIC_LOCATOR_SIGNAL',

            requiresLocatorReview: true

        },

        collectionStatus: 'COLLECTED',

        reason: null,

        originalLocator:
            "locator('#old-login-button')",

        pageContext: {

            origin: 'https://automationexercise.com',

            pathname: '/login'

        },

        candidateElements: [

            {

                tagName: 'button',

                attributes: {

                    id: 'new-login-button',

                    dataQa: 'login-button',

                    ariaLabel: 'Login',

                    name: 'DummyPrivateAccessToken123',

                    placeholder: 'private@example.com'

                },

                visible: true,

                enabled: true

            }

        ],

        candidateCount: 1

    };

    // Step 1: Sanitize local evidence.

    const sanitized =
        sanitizeLocatorEvidence(localEvidence);

    // Step 2: Validate restricted payload.

    assert.equal(

        validateLocatorEvidence(sanitized),

        true

    );

    // Step 3: Serialize approved payload.

    const serialized =
        serializeLocatorEvidence(sanitized);

    const parsed = JSON.parse(serialized);

    // Step 4: Verify output structure.

    assert.equal(

        parsed.testCaseId,

        'TC_LOGIN_001'

    );

    assert.equal(parsed.candidateCount, 1);

    assert.equal(

        parsed.candidates[0].candidateId,

        'CAND_001'

    );

    // Step 5: Verify sensitive values are absent.

    const prohibitedValues = [

        'old-login-button',

        'new-login-button',

        'login-button',

        'DummyPrivateAccessToken123',

        'private@example.com',

        'automationexercise.com'

    ];

    for (const value of prohibitedValues) {

        assert.equal(

            serialized.includes(value),

            false

        );

    }

    // Step 6: Verify serialized payload integrity.

    assert.deepEqual(

        parsed,

        sanitized

    );

});