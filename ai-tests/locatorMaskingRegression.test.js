'use strict';

// ==========================================
// Locator Masking Regression Tests
// ==========================================
// Purpose:
// Verify compatibility between the centralized
// sensitive data masker and locator sanitizer.
//
// No browser or external AI API required.
// ==========================================

const test = require('node:test');
const assert = require('node:assert/strict');

const {
    maskSensitiveData
} = require('../utils/sensitiveDataMasker');

const {
    extractAvailableStrategies,
    extractExactMatchStrategies,
    sanitizeCandidate,
    sanitizeLocatorEvidence
} = require('../ai/collectors/locatorEvidenceSanitizer');

const {
    validateLocatorEvidence
} = require('../ai/schemas/locatorEvidenceSchema');

// ==========================================
// Reusable Candidate Test Data
// ==========================================

function createCandidate(attributes = {}) {
    return {
        tagName: 'button',
        attributes,
        visible: true,
        enabled: true
    };
}

// ==========================================
// Reusable Locator Evidence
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

        originalLocator: '#login-button',

        pageContext: {
            origin: 'https://automationexercise.com',
            pathname: '/login'
        },

        candidateElements: [
            createCandidate({
                id: 'login-button',
                dataQa: 'login-submit'
            })
        ],

        candidateCount: 1,

        ...overrides
    };
}

// ==========================================
// SECTION 1: Masking Placeholder Rejection
// ==========================================

test('TC_AI_LMR_001 | Reject email masking placeholder', () => {

    assert.deepEqual(
        extractAvailableStrategies({
            id: '[REDACTED_EMAIL]'
        }),
        []
    );

});

test('TC_AI_LMR_002 | Reject card masking placeholder', () => {

    assert.deepEqual(
        extractAvailableStrategies({
            name: '[REDACTED_CARD]'
        }),
        []
    );

});

test('TC_AI_LMR_003 | Reject embedded email placeholder', () => {

    assert.deepEqual(
        extractAvailableStrategies({
            dataQa: 'customer-[REDACTED_EMAIL]-button'
        }),
        []
    );

});

test('TC_AI_LMR_004 | Reject embedded card placeholder', () => {

    assert.deepEqual(
        extractAvailableStrategies({
            dataTestId: 'payment-[REDACTED_CARD]'
        }),
        []
    );

});

test('TC_AI_LMR_005 | Reject lowercase masking placeholders', () => {

    assert.deepEqual(
        extractAvailableStrategies({
            id: '[redacted_email]',
            name: '[redacted_card]'
        }),
        []
    );

});

test('TC_AI_LMR_006 | Reject mixed-case masking placeholders', () => {

    assert.deepEqual(
        extractAvailableStrategies({
            id: '[Redacted_Email]',
            dataQa: '[ReDaCtEd_CaRd]'
        }),
        []
    );

});

test('TC_AI_LMR_007 | Reject extended masking formats', () => {

    assert.deepEqual(
        extractAvailableStrategies({
            id: '[REDACTED_ACCESS_TOKEN]',
            name: '[MASKED_EMAIL]',
            dataQa: '<REDACTED_CARD>',
            placeholder: 'customer-***'
        }),
        []
    );

});

test('TC_AI_LMR_008 | Preserve legitimate attribute values', () => {

    assert.deepEqual(
        extractAvailableStrategies({
            id: 'login-button',
            name: 'login',
            dataQa: 'login-submit',
            ariaLabel: 'Login',
            placeholder: 'Email Address'
        }),
        [
            'DATA_QA',
            'CSS_ID',
            'CSS_NAME',
            'ARIA_LABEL',
            'PLACEHOLDER'
        ]
    );

});

test('TC_AI_LMR_009 | Exclude masked strategies while preserving valid strategies', () => {

    assert.deepEqual(
        extractAvailableStrategies({
            id: '[REDACTED_EMAIL]',
            name: 'login',
            dataQa: 'login-submit',
            dataTestId: '[REDACTED_CARD]',
            ariaLabel: 'Login'
        }),
        [
            'DATA_QA',
            'CSS_NAME',
            'ARIA_LABEL'
        ]
    );

});

// ==========================================
// SECTION 2: Original Locator Validation
// ==========================================

test('TC_AI_LMR_010 | Reject masked exact attribute matches', () => {

    assert.deepEqual(
        extractExactMatchStrategies(
            {
                id: '[REDACTED_EMAIL]'
            },
            '[id="[REDACTED_EMAIL]"]'
        ),
        []
    );

});

test('TC_AI_LMR_011 | Treat masked email locator as unavailable', () => {

    const result = sanitizeLocatorEvidence(
        createEvidence({
            originalLocator:
                '[name="[REDACTED_EMAIL]"]'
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

test('TC_AI_LMR_012 | Treat masked card locator as unavailable', () => {

    const result = sanitizeLocatorEvidence(
        createEvidence({
            originalLocator:
                '[data-qa="[REDACTED_CARD]"]'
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

test('TC_AI_LMR_013 | Reject embedded masking in original locator', () => {

    const result = sanitizeLocatorEvidence(
        createEvidence({
            originalLocator:
                "getByTestId('customer-[REDACTED_EMAIL]')"
        })
    );

    assert.equal(
        result.originalLocatorAvailable,
        false
    );

});

test('TC_AI_LMR_014 | Reject all supported masked original locator formats', () => {

    const placeholders = [
        '[REDACTED]',
        '[REDACTED_EMAIL]',
        '[REDACTED_CARD]',
        '[MASKED]',
        '[MASKED_EMAIL]',
        '<REDACTED>',
        '***'
    ];

    for (const placeholder of placeholders) {

        const result = sanitizeLocatorEvidence(
            createEvidence({
                originalLocator:
                    `getByTestId('${placeholder}')`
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

    }

});

test('TC_AI_LMR_015 | Preserve valid original locator and exact match', () => {

    const result = sanitizeLocatorEvidence(
        createEvidence({
            originalLocator: '#login-button'
        })
    );

    assert.equal(
        result.originalLocatorAvailable,
        true
    );

    assert.deepEqual(
        result.candidates[0].exactMatchStrategies,
        ['CSS_ID']
    );

});

// ==========================================
// SECTION 3: Actual Masker Compatibility
// ==========================================

test('TC_AI_LMR_016 | Reject actual email masker output', () => {

    const maskedValue = maskSensitiveData(
        'customer@example.com'
    );

    assert.equal(
        maskedValue,
        '[REDACTED_EMAIL]'
    );

    assert.deepEqual(
        extractAvailableStrategies({
            id: maskedValue
        }),
        []
    );

});

test('TC_AI_LMR_017 | Reject actual card masker output', () => {

    // Synthetic payment test data only.

    const maskedValue = maskSensitiveData(
        '4111 1111 1111 1111'
    );

    assert.equal(
        maskedValue,
        '[REDACTED_CARD]'
    );

    assert.deepEqual(
        extractAvailableStrategies({
            dataQa: maskedValue
        }),
        []
    );

});

test('TC_AI_LMR_018 | Reject actual credential masker output', () => {

    const maskedValue = maskSensitiveData(
        'password=DummyPassword123'
    );

    assert.equal(
        maskedValue,
        'password=[REDACTED]'
    );

    assert.deepEqual(
        extractAvailableStrategies({
            name: maskedValue
        }),
        []
    );

});

// ==========================================
// SECTION 4: Payload Security and Integrity
// ==========================================

test('TC_AI_LMR_019 | Preserve candidate data without mutation', () => {

    const attributes = {
        id: '[REDACTED_EMAIL]',
        name: 'login',
        dataQa: 'login-submit'
    };

    const candidate = createCandidate(attributes);

    const originalSnapshot =
        structuredClone(candidate);

    Object.freeze(attributes);
    Object.freeze(candidate);

    const result = sanitizeCandidate(
        candidate,
        0,
        '#login-button'
    );

    assert.deepEqual(
        candidate,
        originalSnapshot
    );

    assert.deepEqual(
        result.availableStrategies,
        [
            'DATA_QA',
            'CSS_NAME'
        ]
    );

    assert.deepEqual(
        result.exactMatchStrategies,
        []
    );

});

test('TC_AI_LMR_020 | Validate sanitized payload containing actual masker output', () => {

    const privateEmail = 'customer@example.com';

    const maskedEmail =
        maskSensitiveData(privateEmail);

    const maskedCard =
        maskSensitiveData('4111 1111 1111 1111');

    const evidence = createEvidence({

        originalLocator:
            `getByTestId('${maskedEmail}')`,

        candidateElements: [
            createCandidate({
                id: maskedEmail,
                name: maskedCard,
                dataQa: 'login-submit',
                ariaLabel: 'Login'
            })
        ],

        candidateCount: 1

    });

    const payload =
        sanitizeLocatorEvidence(evidence);

    // Verify schema compatibility.

    assert.equal(
        validateLocatorEvidence(payload),
        true
    );

    assert.equal(
        payload.originalLocatorAvailable,
        false
    );

    assert.equal(
        payload.candidateCount,
        1
    );

    assert.deepEqual(
        payload.candidates[0].availableStrategies,
        [
            'DATA_QA',
            'ARIA_LABEL'
        ]
    );

    assert.deepEqual(
        payload.candidates[0].exactMatchStrategies,
        []
    );

    // Verify restricted outbound content.

    const serialized = JSON.stringify(payload);

    const prohibitedValues = [
        privateEmail,
        maskedEmail,
        maskedCard,
        '4111 1111 1111 1111',
        'login-submit',
        'getByTestId'
    ];

    for (const value of prohibitedValues) {

        assert.equal(
            serialized.includes(value),
            false
        );

    }

});