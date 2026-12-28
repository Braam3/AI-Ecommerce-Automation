'use strict';

// ==========================================
// AI Locator Evidence Schema
// ==========================================
//
// Purpose:
// Validate restricted locator evidence before
// preparing an external AI request.
//
// Security:
// Reject unexpected fields, invalid enums,
// duplicate candidate IDs, malformed arrays
// and inconsistent evidence.
//
// No external dependencies or API calls.
// ==========================================


// ==========================================
// Component Configuration
// ==========================================

const SCHEMA_VERSION = '1.0.0';

const MAX_CANDIDATES = 30;

const MAX_PAYLOAD_BYTES = 16 * 1024;


// ==========================================
// Approved Framework Test Scope
// ==========================================

const TEST_MODULES = Object.freeze({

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

});

const APPROVED_TEST_IDS = new Map();

for (const [module, count] of Object.entries(TEST_MODULES)) {

    for (let index = 1; index <= count; index++) {

        const testCaseId =
            `TC_${module}_${String(index).padStart(3, '0')}`;

        APPROVED_TEST_IDS.set(
            testCaseId,
            module
        );

    }

}


// ==========================================
// Approved Execution Statuses
// ==========================================

const APPROVED_STATUSES = new Set([

    'failed',
    'timedOut'

]);


// ==========================================
// Approved Locator Failure Types
// ==========================================

const APPROVED_FAILURE_TYPES = new Set([

    'INVALID_SELECTOR',
    'STRICT_MODE_VIOLATION',
    'ELEMENT_DETACHED',
    'ELEMENT_OBSTRUCTED',
    'ELEMENT_NOT_VISIBLE',
    'ELEMENT_NOT_ENABLED',
    'ELEMENT_NOT_STABLE',
    'ELEMENT_NOT_FOUND',
    'LOCATOR_TIMEOUT'

]);


// ==========================================
// Approved Confidence Levels
// ==========================================

const APPROVED_CONFIDENCE = new Set([

    'LOW',
    'MEDIUM',
    'HIGH'

]);


// ==========================================
// Approved Element Categories
// ==========================================

const APPROVED_ELEMENT_CATEGORIES = new Set([

    'button',
    'input',
    'select',
    'textarea',
    'a',
    'div',
    'span',
    'label',
    'other'

]);


// ==========================================
// Approved Locator Strategies
// ==========================================

const APPROVED_STRATEGIES = new Set([

    'DATA_TEST_ID',
    'DATA_QA',
    'CSS_ID',
    'CSS_NAME',
    'ARIA_LABEL',
    'PLACEHOLDER',
    'ROLE',
    'CSS_TYPE'

]);


// ==========================================
// Expected Payload Fields
// ==========================================

const PAYLOAD_FIELDS = Object.freeze([

    'schemaVersion',
    'testCaseId',
    'module',
    'status',
    'failureType',
    'confidence',
    'originalLocatorAvailable',
    'candidateCount',
    'candidates'

]);


// ==========================================
// Expected Candidate Fields
// ==========================================

const CANDIDATE_FIELDS = Object.freeze([

    'candidateId',
    'elementCategory',
    'visible',
    'enabled',
    'availableStrategies',
    'exactMatchStrategies'

]);


// ==========================================
// Standardized Validation Error
// ==========================================
//
// Never include rejected raw values in
// validation error messages.
// ==========================================

function reject(reason) {

    throw new Error(
        `Invalid AI locator payload: ${reason}`
    );

}


// ==========================================
// Validate Exact Object Fields
// ==========================================
//
// Reject:
// - Non-plain objects
// - Missing fields
// - Additional fields
// - Symbol properties
// - Accessor properties
// - Non-enumerable properties
// ==========================================

function validateExactKeys(value, expectedKeys) {

    if (
        value === null ||
        typeof value !== 'object' ||
        Array.isArray(value) ||
        Object.getPrototypeOf(value) !== Object.prototype
    ) {

        reject('Expected a plain object.');

    }

    const actualKeys = Reflect.ownKeys(value);

    if (
        actualKeys.length !== expectedKeys.length ||

        !expectedKeys.every(
            key => Object.hasOwn(value, key)
        )
    ) {

        reject('Unexpected or missing object fields.');

    }

    for (const key of expectedKeys) {

        const descriptor =
            Object.getOwnPropertyDescriptor(
                value,
                key
            );

        if (
            !descriptor ||
            !descriptor.enumerable ||
            !Object.hasOwn(descriptor, 'value')
        ) {

            reject('Invalid object property.');

        }

    }

}


// ==========================================
// Validate Dense Arrays
// ==========================================
//
// Prevent sparse arrays, accessor entries
// and additional array properties.
// ==========================================

function validateArray(value, maxLength) {

    if (
        !Array.isArray(value) ||
        Object.getPrototypeOf(value) !== Array.prototype ||
        value.length > maxLength
    ) {

        reject('Invalid array.');

    }

    if (
        Reflect.ownKeys(value).length !==
        value.length + 1
    ) {

        reject('Unexpected array properties.');

    }

    for (
        let index = 0;
        index < value.length;
        index++
    ) {

        const descriptor =
            Object.getOwnPropertyDescriptor(
                value,
                String(index)
            );

        if (
            !descriptor ||
            !descriptor.enumerable ||
            !Object.hasOwn(descriptor, 'value')
        ) {

            reject('Invalid array entry.');

        }

    }

}


// ==========================================
// Validate Approved Enum
// ==========================================

function validateEnum(value, approvedValues) {

    if (
        typeof value !== 'string' ||
        !approvedValues.has(value)
    ) {

        reject('Unapproved enum value.');

    }

}


// ==========================================
// Validate Unique Enum Array
// ==========================================

function validateEnumArray(value, approvedValues) {

    validateArray(
        value,
        approvedValues.size
    );

    const seen = new Set();

    for (const entry of value) {

        validateEnum(
            entry,
            approvedValues
        );

        if (seen.has(entry)) {

            reject('Duplicate enum value.');

        }

        seen.add(entry);

    }

}


// ==========================================
// Validate Candidate ID
// ==========================================
//
// Candidate IDs must follow the exact
// sequence generated by the sanitizer.
//
// CAND_001, CAND_002 ... CAND_030
// ==========================================

function validateCandidateId(candidateId, index) {

    const expectedId =
        `CAND_${String(index + 1).padStart(3, '0')}`;

    if (candidateId !== expectedId) {

        reject('Invalid candidate ID sequence.');

    }

}


// ==========================================
// Validate Individual Candidate
// ==========================================

function validateCandidate(
    candidate,
    index,
    originalLocatorAvailable
) {

    validateExactKeys(
        candidate,
        CANDIDATE_FIELDS
    );

    // Verify generated candidate identity.

    validateCandidateId(
        candidate.candidateId,
        index
    );

    // Reject arbitrary element category values.

    validateEnum(
        candidate.elementCategory,
        APPROVED_ELEMENT_CATEGORIES
    );

    // Candidate state must be boolean.

    if (
        typeof candidate.visible !== 'boolean' ||
        typeof candidate.enabled !== 'boolean'
    ) {

        reject('Invalid candidate state.');

    }

    // Validate available locator strategies.

    validateEnumArray(

        candidate.availableStrategies,

        APPROVED_STRATEGIES

    );

    // Validate exact match strategies.

    validateEnumArray(

        candidate.exactMatchStrategies,

        APPROVED_STRATEGIES

    );

    // An exact match cannot exist without
    // the corresponding available strategy.

    for (
        const strategy
        of candidate.exactMatchStrategies
    ) {

        if (
            !candidate.availableStrategies.includes(
                strategy
            )
        ) {

            reject('Inconsistent exact match strategy.');

        }

    }

    // Exact matching requires an original locator.

    if (
        !originalLocatorAvailable &&
        candidate.exactMatchStrategies.length > 0
    ) {

        reject('Exact match requires original locator.');

    }

}


// ==========================================
// Validate Complete Locator Evidence
// ==========================================

function validateLocatorEvidence(payload) {

    // Validate top-level object structure.

    validateExactKeys(
        payload,
        PAYLOAD_FIELDS
    );

    // Validate schema compatibility.

    if (payload.schemaVersion !== SCHEMA_VERSION) {

        reject('Unsupported schema version.');

    }

    // Validate approved application test ID.

    if (
        typeof payload.testCaseId !== 'string' ||

        !APPROVED_TEST_IDS.has(
            payload.testCaseId
        )
    ) {

        reject('Unapproved test case ID.');

    }

    // Validate test case and module mapping.

    if (
        payload.module !==
        APPROVED_TEST_IDS.get(payload.testCaseId)
    ) {

        reject('Invalid test module mapping.');

    }

    // Validate failure metadata.

    validateEnum(
        payload.status,
        APPROVED_STATUSES
    );

    validateEnum(
        payload.failureType,
        APPROVED_FAILURE_TYPES
    );

    validateEnum(
        payload.confidence,
        APPROVED_CONFIDENCE
    );

    // Validate original locator availability.

    if (
        typeof payload.originalLocatorAvailable
        !== 'boolean'
    ) {

        reject('Invalid original locator availability.');

    }

    // Validate candidate collection.

    validateArray(
        payload.candidates,
        MAX_CANDIDATES
    );

    // Validate candidate count.

    if (
        !Number.isSafeInteger(payload.candidateCount) ||
        payload.candidateCount < 0 ||
        payload.candidateCount > MAX_CANDIDATES ||

        payload.candidateCount !==
        payload.candidates.length
    ) {

        reject('Inconsistent candidate count.');

    }

    // Validate every candidate.

    for (
        let index = 0;
        index < payload.candidates.length;
        index++
    ) {

        validateCandidate(

            payload.candidates[index],

            index,

            payload.originalLocatorAvailable

        );

    }

    // Verify serialized payload size.

    const payloadBytes = Buffer.byteLength(

        JSON.stringify(payload),

        'utf8'

    );

    if (payloadBytes > MAX_PAYLOAD_BYTES) {

        reject('Payload exceeds maximum size.');

    }

    return true;

}


// ==========================================
// Validate and Serialize Locator Evidence
// ==========================================
//
// Future AI service must use this function
// before preparing outbound locator data.
//
// Serialization does not transmit anything.
// ==========================================

function serializeLocatorEvidence(payload) {

    validateLocatorEvidence(payload);

    return JSON.stringify(payload);

}


// ==========================================
// Export Reusable Schema Components
// ==========================================

module.exports = {

    SCHEMA_VERSION,

    MAX_CANDIDATES,

    MAX_PAYLOAD_BYTES,

    validateLocatorEvidence,

    serializeLocatorEvidence

};