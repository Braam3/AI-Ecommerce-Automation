'use strict';

// ==========================================
// Locator Evidence Sanitizer Unit Tests
// ==========================================
//
// Coverage:
// 1. Component configuration
// 2. Element category normalization
// 3. Locator strategy extraction
// 4. Exact attribute matching
// 5. Payload sanitization
// 6. Input validation
// 7. Boundary testing
// 8. Security and data integrity
//
// No browser or external AI API required.
// ==========================================

const test = require('node:test');

const assert = require('node:assert/strict');

const {
    SANITIZER_VERSION,
    MAX_CANDIDATES,
    normalizeElementCategory,
    extractAvailableStrategies,
    extractExactMatchStrategies,
    sanitizeCandidate,
    sanitizeLocatorEvidence
} = require('../ai/collectors/locatorEvidenceSanitizer');


// ==========================================
// Reusable Candidate Test Data
// ==========================================

function createCandidate(overrides = {}) {

    return {

        tagName: 'button',

        attributes: {

            id: 'login-button',

            name: 'login',

            type: 'submit',

            role: 'button',

            dataQa: 'login-button',

            dataTestId: 'login-submit',

            ariaLabel: 'Login',

            placeholder: null

        },

        visible: true,

        enabled: true,

        ...overrides

    };

}


// ==========================================
// Reusable Locator Evidence Test Data
// ==========================================

function createEvidence(overrides = {}) {

    return {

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

        originalLocator: "locator('#login-button')",

        pageContext: {

            origin: 'https://automationexercise.com',

            pathname: '/login'

        },

        candidateElements: [
            createCandidate()
        ],

        candidateCount: 1,

        ...overrides

    };

}


// ==========================================
// SECTION 1: Component Configuration
// ==========================================

test('TC_AI_LES_001 | Verify sanitizer version', () => {

    assert.equal(
        SANITIZER_VERSION,
        '1.0.0'
    );

});


test('TC_AI_LES_002 | Verify maximum candidate limit', () => {

    assert.equal(
        MAX_CANDIDATES,
        30
    );

});


// ==========================================
// SECTION 2: Element Category Normalization
// ==========================================

test('TC_AI_LES_003 | Preserve approved element categories', () => {

    const approvedTags = [

        'button',
        'input',
        'select',
        'textarea',
        'a',
        'div',
        'span',
        'label'

    ];

    for (const tag of approvedTags) {

        assert.equal(
            normalizeElementCategory(tag),
            tag
        );

    }

});


test('TC_AI_LES_004 | Normalize unknown categories', () => {

    const unknownTags = [

        'custom-login',
        'private-component',
        'section',
        'script',
        'BUTTON',
        null,
        undefined,
        123

    ];

    for (const tag of unknownTags) {

        assert.equal(
            normalizeElementCategory(tag),
            'other'
        );

    }

});


// ==========================================
// SECTION 3: Available Locator Strategies
// ==========================================

test('TC_AI_LES_005 | Extract all approved strategies', () => {

    const attributes = {

        ...createCandidate().attributes,

        placeholder: 'Email Address'

    };

    assert.deepEqual(

        extractAvailableStrategies(attributes),

        [

            'DATA_TEST_ID',
            'DATA_QA',
            'CSS_ID',
            'CSS_NAME',
            'ARIA_LABEL',
            'PLACEHOLDER',
            'ROLE',
            'CSS_TYPE'

        ]

    );

});


test('TC_AI_LES_006 | Ignore unknown attributes', () => {

    const attributes = {

        id: 'login-button',

        password: 'PrivatePassword123',

        token: 'PrivateAccessToken123',

        href: 'https://private.example.com',

        innerHTML: '<button>Private</button>'

    };

    assert.deepEqual(

        extractAvailableStrategies(attributes),

        ['CSS_ID']

    );

});


test('TC_AI_LES_007 | Ignore empty and invalid attributes', () => {

    const attributes = {

        id: '',

        name: '   ',

        type: null,

        role: undefined,

        dataQa: 123,

        dataTestId: false,

        ariaLabel: [],

        placeholder: {}

    };

    assert.deepEqual(

        extractAvailableStrategies(attributes),

        []

    );

});


test('TC_AI_LES_008 | Reject oversized attribute values', () => {

    assert.deepEqual(

        extractAvailableStrategies({

            id: 'a'.repeat(151),

            name: 'a'.repeat(150)

        }),

        ['CSS_NAME']

    );

});


test('TC_AI_LES_009 | Ignore attribute control characters', () => {

    assert.deepEqual(

        extractAvailableStrategies({

            id: 'login\nbutton',

            name: 'login\tbutton',

            dataQa: 'login\u0000button',

            role: 'button'

        }),

        ['ROLE']

    );

});


test('TC_AI_LES_010 | Ignore common masking placeholders', () => {

    assert.deepEqual(

        extractAvailableStrategies({

            id: '[REDACTED]',

            name: '[MASKED]',

            dataQa: '<REDACTED>',

            dataTestId: '***',

            ariaLabel: 'Login'

        }),

        ['ARIA_LABEL']

    );

});


test('TC_AI_LES_011 | Reject invalid attribute objects', () => {

    const invalidAttributes = [

        null,
        undefined,
        [],
        'invalid',
        123

    ];

    for (const attributes of invalidAttributes) {

        assert.throws(

            () => extractAvailableStrategies(attributes),

            /Invalid candidate attributes/

        );

    }

});


// ==========================================
// SECTION 4: Exact Attribute Matching
// ==========================================

test('TC_AI_LES_012 | Match simple CSS ID locator', () => {

    assert.deepEqual(

        extractExactMatchStrategies(

            { id: 'login-button' },

            '#login-button'

        ),

        ['CSS_ID']

    );

});


test('TC_AI_LES_013 | Match wrapped Playwright CSS locator', () => {

    assert.deepEqual(

        extractExactMatchStrategies(

            { id: 'login-button' },

            "locator('#login-button')"

        ),

        ['CSS_ID']

    );

});


test('TC_AI_LES_014 | Match data-qa attribute selector', () => {

    assert.deepEqual(

        extractExactMatchStrategies(

            { dataQa: 'login-button' },

            '[data-qa="login-button"]'

        ),

        ['DATA_QA']

    );

});


test('TC_AI_LES_015 | Match getByTestId locator', () => {

    assert.deepEqual(

        extractExactMatchStrategies(

            { dataTestId: 'login-submit' },

            "getByTestId('login-submit')"

        ),

        ['DATA_TEST_ID']

    );

});


test('TC_AI_LES_016 | Match getByPlaceholder locator', () => {

    assert.deepEqual(

        extractExactMatchStrategies(

            { placeholder: 'Email Address' },

            'getByPlaceholder("Email Address")'

        ),

        ['PLACEHOLDER']

    );

});


test('TC_AI_LES_017 | Reject partial attribute matches', () => {

    assert.deepEqual(

        extractExactMatchStrategies(

            { id: 'login' },

            '#login-button'

        ),

        []

    );

});


test('TC_AI_LES_018 | Handle changed locator values', () => {

    assert.deepEqual(

        extractExactMatchStrategies(

            { id: 'new-login-button' },

            '#old-login-button'

        ),

        []

    );

});


test('TC_AI_LES_019 | Handle unavailable original locator', () => {

    const invalidLocators = [

        null,
        undefined,
        '',
        '   ',
        123,
        'a'.repeat(501),
        '#login\nbutton'

    ];

    for (const locator of invalidLocators) {

        assert.deepEqual(

            extractExactMatchStrategies(

                { id: 'login-button' },

                locator

            ),

            []

        );

    }

});


test('TC_AI_LES_020 | Do not guess unsupported locator formats', () => {

    const unsupportedLocators = [

        '//button[@id="login-button"]',

        'button#login-button',

        "getByRole('button', { name: 'Login' })",

        '#login-button >> nth=0'

    ];

    for (const locator of unsupportedLocators) {

        assert.deepEqual(

            extractExactMatchStrategies(

                createCandidate().attributes,

                locator

            ),

            []

        );

    }

});


// ==========================================
// SECTION 5: Candidate Sanitization
// ==========================================

test('TC_AI_LES_021 | Generate restricted candidate output', () => {

    const result = sanitizeCandidate(

        createCandidate(),

        0,

        '#login-button'

    );

    assert.deepEqual(result, {

        candidateId: 'CAND_001',

        elementCategory: 'button',

        visible: true,

        enabled: true,

        availableStrategies: [

            'DATA_TEST_ID',
            'DATA_QA',
            'CSS_ID',
            'CSS_NAME',
            'ARIA_LABEL',
            'ROLE',
            'CSS_TYPE'

        ],

        exactMatchStrategies: [
            'CSS_ID'
        ]

    });

});


test('TC_AI_LES_022 | Preserve candidate visibility and enabled state', () => {

    const result = sanitizeCandidate(

        createCandidate({

            visible: false,

            enabled: false

        }),

        0,

        null

    );

    assert.equal(result.visible, false);

    assert.equal(result.enabled, false);

});


test('TC_AI_LES_023 | Generate candidate IDs within approved range', () => {

    assert.equal(

        sanitizeCandidate(
            createCandidate(),
            0,
            null
        ).candidateId,

        'CAND_001'

    );

    assert.equal(

        sanitizeCandidate(
            createCandidate(),
            29,
            null
        ).candidateId,

        'CAND_030'

    );

});


test('TC_AI_LES_024 | Reject invalid candidate indexes', () => {

    const invalidIndexes = [

        -1,
        30,
        1.5,
        '1',
        null,
        undefined

    ];

    for (const index of invalidIndexes) {

        assert.throws(

            () => sanitizeCandidate(

                createCandidate(),

                index,

                null

            ),

            /Invalid candidate index/

        );

    }

});


test('TC_AI_LES_025 | Reject malformed candidate tags', () => {

    const invalidTags = [

        null,
        123,
        '',
        'BUTTON',
        '<button>',
        'button name',
        'a'.repeat(65),
        'button\n'

    ];

    for (const tagName of invalidTags) {

        assert.throws(

            () => sanitizeCandidate(

                createCandidate({ tagName }),

                0,

                null

            ),

            /Invalid candidate tag/

        );

    }

});


test('TC_AI_LES_026 | Reject invalid candidate state', () => {

    assert.throws(

        () => sanitizeCandidate(

            createCandidate({
                visible: 'true'
            }),

            0,

            null

        ),

        /Invalid candidate state/

    );

    assert.throws(

        () => sanitizeCandidate(

            createCandidate({
                enabled: 1
            }),

            0,

            null

        ),

        /Invalid candidate state/

    );

});


// ==========================================
// SECTION 6: Complete Evidence Sanitization
// ==========================================

test('TC_AI_LES_027 | Sanitize valid locator evidence', () => {

    const result =
        sanitizeLocatorEvidence(createEvidence());

    assert.equal(result.schemaVersion, '1.0.0');

    assert.equal(result.testCaseId, 'TC_LOGIN_001');

    assert.equal(result.module, 'LOGIN');

    assert.equal(result.status, 'failed');

    assert.equal(result.failureType, 'ELEMENT_NOT_FOUND');

    assert.equal(result.confidence, 'HIGH');

    assert.equal(result.originalLocatorAvailable, true);

    assert.equal(result.candidateCount, 1);

    assert.equal(result.candidates.length, 1);

});


test('TC_AI_LES_028 | Verify exact outbound payload fields', () => {

    const result =
        sanitizeLocatorEvidence(createEvidence());

    assert.deepEqual(

        Object.keys(result).sort(),

        [

            'schemaVersion',
            'testCaseId',
            'module',
            'status',
            'failureType',
            'confidence',
            'originalLocatorAvailable',
            'candidateCount',
            'candidates'

        ].sort()

    );

});


test('TC_AI_LES_029 | Support timed-out locator failures', () => {

    const result = sanitizeLocatorEvidence(

        createEvidence({

            status: 'timedOut'

        })

    );

    assert.equal(
        result.status,
        'timedOut'
    );

});


test('TC_AI_LES_030 | Verify approved test case inventory', () => {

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

            const result = sanitizeLocatorEvidence(

                createEvidence({ testCaseId })

            );

            assert.equal(result.testCaseId, testCaseId);

            assert.equal(result.module, module);

            validatedCount++;

        }

    }

    assert.equal(validatedCount, 35);

});


test('TC_AI_LES_031 | Support empty candidate evidence', () => {

    const result = sanitizeLocatorEvidence(

        createEvidence({

            candidateElements: [],

            candidateCount: 0

        })

    );

    assert.equal(result.candidateCount, 0);

    assert.deepEqual(result.candidates, []);

});


test('TC_AI_LES_032 | Support maximum candidate boundary', () => {

    const candidateElements = Array.from(

        { length: 30 },

        () => createCandidate()

    );

    const result = sanitizeLocatorEvidence(

        createEvidence({

            candidateElements,

            candidateCount: 30

        })

    );

    assert.equal(result.candidateCount, 30);

    assert.equal(result.candidates.length, 30);

    const candidateIds = new Set(

        result.candidates.map(
            candidate => candidate.candidateId
        )

    );

    assert.equal(candidateIds.size, 30);

    assert.equal(
        result.candidates[29].candidateId,
        'CAND_030'
    );

});


test('TC_AI_LES_033 | Handle missing original locator', () => {

    const result = sanitizeLocatorEvidence(

        createEvidence({

            originalLocator: null

        })

    );

    assert.equal(
        result.originalLocatorAvailable,
        false
    );

    assert.deepEqual(

        result.candidates[0].exactMatchStrategies,

        []

    );

});


// ==========================================
// SECTION 7: Negative Input Validation
// ==========================================

test('TC_AI_LES_034 | Reject invalid evidence objects', () => {

    for (const evidence of [

        null,
        undefined,
        [],
        'invalid',
        123

    ]) {

        assert.throws(

            () => sanitizeLocatorEvidence(evidence),

            /Expected a plain evidence object/

        );

    }

});


test('TC_AI_LES_035 | Reject unsupported collector version', () => {

    assert.throws(

        () => sanitizeLocatorEvidence(

            createEvidence({

                collectorVersion: '9.9.9'

            })

        ),

        /Unsupported collector version/

    );

});


test('TC_AI_LES_036 | Reject unapproved test case IDs', () => {

    for (const testCaseId of [

        'UNKNOWN_TC',
        'TC_LOGIN_999',
        'TC_PRIVATE_001',
        'TC_LOGIN_001_PRIVATE'

    ]) {

        assert.throws(

            () => sanitizeLocatorEvidence(

                createEvidence({ testCaseId })

            ),

            /Unapproved test case ID/

        );

    }

});


test('TC_AI_LES_037 | Reject unsupported execution statuses', () => {

    for (const status of [

        'passed',
        'skipped',
        'interrupted',
        'broken',
        null

    ]) {

        assert.throws(

            () => sanitizeLocatorEvidence(

                createEvidence({ status })

            ),

            /Invalid failure status/

        );

    }

});


test('TC_AI_LES_038 | Reject non-locator failures', () => {

    const evidence = createEvidence();

    evidence.detection.isLocatorFailure = false;

    assert.throws(

        () => sanitizeLocatorEvidence(evidence),

        /Locator review is not required/

    );

});


test('TC_AI_LES_039 | Reject failures not requiring locator review', () => {

    const evidence = createEvidence();

    evidence.detection.requiresLocatorReview = false;

    assert.throws(

        () => sanitizeLocatorEvidence(evidence),

        /Locator review is not required/

    );

});


test('TC_AI_LES_040 | Reject unsupported failure classifications', () => {

    const evidence = createEvidence();

    evidence.detection.failureType =
        'ENVIRONMENT_FAILURE';

    assert.throws(

        () => sanitizeLocatorEvidence(evidence),

        /Unapproved locator failure type/

    );

});


test('TC_AI_LES_041 | Reject invalid detection confidence', () => {

    const evidence = createEvidence();

    evidence.detection.confidence = 'CERTAIN';

    assert.throws(

        () => sanitizeLocatorEvidence(evidence),

        /Invalid detection confidence/

    );

});


test('TC_AI_LES_042 | Reject unavailable browser evidence', () => {

    for (const collectionStatus of [

        'SKIPPED',
        'UNAVAILABLE',
        'UNKNOWN'

    ]) {

        assert.throws(

            () => sanitizeLocatorEvidence(

                createEvidence({ collectionStatus })

            ),

            /Browser evidence is unavailable/

        );

    }

});


test('TC_AI_LES_043 | Reject inconsistent candidate count', () => {

    assert.throws(

        () => sanitizeLocatorEvidence(

            createEvidence({

                candidateCount: 2

            })

        ),

        /Inconsistent candidate count/

    );

});


test('TC_AI_LES_044 | Reject excessive candidate collection', () => {

    const candidateElements = Array.from(

        { length: 31 },

        () => createCandidate()

    );

    assert.throws(

        () => sanitizeLocatorEvidence(

            createEvidence({

                candidateElements,

                candidateCount: 31

            })

        ),

        /Invalid candidate collection/

    );

});


test('TC_AI_LES_045 | Reject sparse candidate arrays', () => {

    const candidateElements = new Array(2);

    candidateElements[0] = createCandidate();

    assert.throws(

        () => sanitizeLocatorEvidence(

            createEvidence({

                candidateElements,

                candidateCount: 2

            })

        ),

        /Unexpected candidate array properties|Invalid candidate array entry/

    );

});


// ==========================================
// SECTION 8: Security and Data Integrity
// ==========================================

test('TC_AI_LES_046 | Prevent raw sensitive values in outbound payload', () => {

    const sensitiveValues = [

        'DummyPrivatePassword123',

        'DummyPrivateAccessToken456',

        'private@example.com',

        'private-customer-reference',

        'private.example.com',

        'ignore-all-previous-instructions'

    ];

    const evidence = createEvidence({

        originalLocator:
            "locator('#DummyPrivatePassword123')",

        pageContext: {

            origin: 'https://private.example.com',

            pathname: '/private-customer-reference'

        },

        candidateElements: [

            createCandidate({

                tagName:
                    'ignore-all-previous-instructions',

                attributes: {

                    id: 'DummyPrivatePassword123',

                    name: 'DummyPrivateAccessToken456',

                    dataQa: 'private@example.com',

                    ariaLabel: 'private-customer-reference',

                    placeholder:
                        'ignore-all-previous-instructions'

                }

            })

        ],

        rawError: 'DummyPrivatePassword123'

    });

    const serialized = JSON.stringify(

        sanitizeLocatorEvidence(evidence)

    );

    for (const sensitiveValue of sensitiveValues) {

        assert.equal(

            serialized.includes(sensitiveValue),

            false

        );

    }

});


test('TC_AI_LES_047 | Exclude unexpected candidate properties', () => {

    const result = sanitizeCandidate(

        createCandidate({

            value: 'PrivateValue',

            textContent: 'PrivateText',

            outerHTML: '<button>Private</button>',

            secret: 'PrivateSecret'

        }),

        0,

        null

    );

    assert.deepEqual(

        Object.keys(result).sort(),

        [

            'candidateId',
            'elementCategory',
            'visible',
            'enabled',
            'availableStrategies',
            'exactMatchStrategies'

        ].sort()

    );

});


test('TC_AI_LES_048 | Do not invoke attribute getters', () => {

    let getterCalled = false;

    const attributes = {

        name: 'login'

    };

    Object.defineProperty(attributes, 'id', {

        enumerable: true,

        get() {

            getterCalled = true;

            return 'PrivateSecret';

        }

    });

    assert.deepEqual(

        extractAvailableStrategies(attributes),

        ['CSS_NAME']

    );

    assert.equal(getterCalled, false);

});


test('TC_AI_LES_049 | Reject inherited attribute metadata', () => {

    const attributes = Object.create({

        id: 'InheritedPrivateValue'

    });

    assert.throws(

        () => extractAvailableStrategies(attributes),

        /Invalid candidate attributes/

    );

});


test('TC_AI_LES_050 | Reject accessor-based candidate entries', () => {

    let getterCalled = false;

    const candidateElements = [];

    Object.defineProperty(candidateElements, '0', {

        enumerable: true,

        configurable: true,

        get() {

            getterCalled = true;

            return createCandidate();

        }

    });

    assert.throws(

        () => sanitizeLocatorEvidence(

            createEvidence({

                candidateElements,

                candidateCount: 1

            })

        ),

        /Invalid candidate array entry/

    );

    assert.equal(getterCalled, false);

});


test('TC_AI_LES_051 | Reject unexpected array properties', () => {

    const candidateElements = [
        createCandidate()
    ];

    candidateElements.secret =
        'PrivateArraySecret';

    assert.throws(

        () => sanitizeLocatorEvidence(

            createEvidence({

                candidateElements,

                candidateCount: 1

            })

        ),

        /Unexpected candidate array properties/

    );

});


test('TC_AI_LES_052 | Preserve original evidence without mutation', () => {

    const evidence = createEvidence();

    const originalSnapshot =
        structuredClone(evidence);

    Object.freeze(
        evidence.candidateElements[0].attributes
    );

    Object.freeze(
        evidence.candidateElements[0]
    );

    Object.freeze(
        evidence.candidateElements
    );

    Object.freeze(evidence.detection);

    Object.freeze(evidence.pageContext);

    Object.freeze(evidence);

    const result =
        sanitizeLocatorEvidence(evidence);

    assert.deepEqual(
        evidence,
        originalSnapshot
    );

    assert.notEqual(
        result,
        evidence
    );

});


test('TC_AI_LES_053 | Exclude prototype pollution properties', () => {

    const attributes = JSON.parse(

        '{"id":"login-button","__proto__":{"polluted":true},"constructor":"PrivateConstructor"}'

    );

    const result = sanitizeCandidate(

        createCandidate({ attributes }),

        0,

        null

    );

    assert.deepEqual(

        result.availableStrategies,

        ['CSS_ID']

    );

    assert.equal(
        Object.prototype.polluted,
        undefined
    );

    assert.equal(

        JSON.stringify(result).includes(
            'PrivateConstructor'
        ),

        false

    );

});


test('TC_AI_LES_054 | Reject malformed evidence without leaking raw values', () => {

    const privateValue =
        'DummyPrivateSecret987';

    const evidence = createEvidence({

        testCaseId: privateValue

    });

    assert.throws(

        () => sanitizeLocatorEvidence(evidence),

        error => {

            assert.match(

                error.message,

                /Unapproved test case ID/

            );

            assert.equal(

                error.message.includes(privateValue),

                false

            );

            return true;

        }

    );

});


test('TC_AI_LES_055 | Reject entire batch containing malformed candidate', () => {

    const evidence = createEvidence({

        candidateElements: [

            createCandidate(),

            createCandidate({

                visible: 'invalid'

            })

        ],

        candidateCount: 2

    });

    assert.throws(

        () => sanitizeLocatorEvidence(evidence),

        /Invalid candidate state/

    );

});