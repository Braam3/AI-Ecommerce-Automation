'use strict';

// ==========================================
// AI Locator Evidence Sanitizer
// ==========================================
// Purpose:
// Convert local locator evidence into a
// restricted AI-compatible payload.
//
// Security:
// Never forward raw locators, attribute values,
// page URLs, DOM content or error messages.
//
// Masked values must not be considered usable
// locator attributes.
//
// No external dependencies or API calls.
// ==========================================

const SANITIZER_VERSION = '1.0.0';

const MAX_CANDIDATES = 30;
const MAX_ATTRIBUTE_LENGTH = 150;
const MAX_LOCATOR_LENGTH = 500;

// ==========================================
// Masking Placeholder Configuration
// ==========================================

// Supports existing centralized masker output
// and common masking placeholder formats.

const MASKING_PLACEHOLDER_PATTERN =
    /\[REDACTED(?:_[A-Z0-9]+)*\]|\[MASKED(?:_[A-Z0-9]+)*\]|<REDACTED(?:_[A-Z0-9]+)*>|\*{3,}/i;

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

// Generate approved test IDs.

const APPROVED_TEST_IDS = new Map();

for (const [module, count] of Object.entries(TEST_MODULES)) {
    for (let index = 1; index <= count; index++) {
        const testCaseId =
            `TC_${module}_${String(index).padStart(3, '0')}`;

        APPROVED_TEST_IDS.set(testCaseId, module);
    }
}

// ==========================================
// Approved Locator Failure Types
// ==========================================

const APPROVED_FAILURE_TYPES = Object.freeze([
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
// Approved Detection Confidence
// ==========================================

const APPROVED_CONFIDENCE = Object.freeze([
    'LOW',
    'MEDIUM',
    'HIGH'
]);

// ==========================================
// Approved Element Categories
// ==========================================

const APPROVED_TAG_NAMES = Object.freeze([
    'button',
    'input',
    'select',
    'textarea',
    'a',
    'div',
    'span',
    'label'
]);

// ==========================================
// Approved Locator Strategies
// ==========================================

// Only predefined strategy names are included
// in the outbound payload.
// Actual attribute values remain local.

const LOCATOR_STRATEGIES = Object.freeze({
    dataTestId: 'DATA_TEST_ID',
    dataQa: 'DATA_QA',
    id: 'CSS_ID',
    name: 'CSS_NAME',
    ariaLabel: 'ARIA_LABEL',
    placeholder: 'PLACEHOLDER',
    role: 'ROLE',
    type: 'CSS_TYPE'
});

// ==========================================
// Standardized Security Rejection
// ==========================================

function reject(reason) {
    throw new Error(
        `Invalid locator evidence: ${reason}`
    );
}

// ==========================================
// Validate Plain Objects
// ==========================================

function isPlainObject(value) {
    if (
        value === null ||
        typeof value !== 'object' ||
        Array.isArray(value)
    ) {
        return false;
    }

    const prototype = Object.getPrototypeOf(value);

    return (
        prototype === Object.prototype ||
        prototype === null
    );
}

// ==========================================
// Read Own Data Properties Only
// ==========================================

// Prevent inherited properties and getters
// from being treated as approved evidence.

function readOwnDataProperty(object, property) {
    if (!isPlainObject(object)) {
        return undefined;
    }

    const descriptor =
        Object.getOwnPropertyDescriptor(
            object,
            property
        );

    if (
        !descriptor ||
        !Object.hasOwn(descriptor, 'value')
    ) {
        return undefined;
    }

    return descriptor.value;
}

// ==========================================
// Validate Candidate Array
// ==========================================

function validateCandidateArray(candidates) {
    if (
        !Array.isArray(candidates) ||
        Object.getPrototypeOf(candidates) !== Array.prototype ||
        candidates.length > MAX_CANDIDATES
    ) {
        reject('Invalid candidate collection.');
    }

    // Reject additional array properties.

    if (
        Reflect.ownKeys(candidates).length !==
        candidates.length + 1
    ) {
        reject('Unexpected candidate array properties.');
    }

    // Reject sparse arrays and accessor entries.

    for (
        let index = 0;
        index < candidates.length;
        index++
    ) {
        const descriptor =
            Object.getOwnPropertyDescriptor(
                candidates,
                String(index)
            );

        if (
            !descriptor ||
            !descriptor.enumerable ||
            !Object.hasOwn(descriptor, 'value')
        ) {
            reject('Invalid candidate array entry.');
        }
    }
}

// ==========================================
// Normalize Element Category
// ==========================================

// Unknown or custom HTML tag names must not
// become arbitrary outbound strings.

function normalizeElementCategory(tagName) {
    if (APPROVED_TAG_NAMES.includes(tagName)) {
        return tagName;
    }

    return 'other';
}

// ==========================================
// Detect Masking Placeholders
// ==========================================

// Examples:
// [REDACTED]
// [REDACTED_EMAIL]
// [REDACTED_CARD]
// [MASKED]
// <REDACTED>
// ***
//
// Also detects placeholders embedded inside
// larger attribute values or locator strings.

function containsMaskingPlaceholder(value) {
    return (
        typeof value === 'string' &&
        MASKING_PLACEHOLDER_PATTERN.test(value)
    );
}

// ==========================================
// Validate Local Attribute Values
// ==========================================

function isUsableAttribute(value) {
    if (
        typeof value !== 'string' ||
        value.length === 0 ||
        value.length > MAX_ATTRIBUTE_LENGTH ||
        value.trim().length === 0
    ) {
        return false;
    }

    // Reject control characters.

    if (/[\x00-\x1F\x7F-\x9F]/.test(value)) {
        return false;
    }

    // Reject masked or partially masked values.

    if (containsMaskingPlaceholder(value)) {
        return false;
    }

    return true;
}

// ==========================================
// Extract Available Locator Strategies
// ==========================================

// Example:
//
// Local attribute:
// dataQa = "login-button"
//
// Outbound strategy:
// DATA_QA
//
// The actual value is never returned.

function extractAvailableStrategies(attributes) {
    if (!isPlainObject(attributes)) {
        reject('Invalid candidate attributes.');
    }

    const strategies = [];

    for (
        const [attributeName, strategy]
        of Object.entries(LOCATOR_STRATEGIES)
    ) {
        const value = readOwnDataProperty(
            attributes,
            attributeName
        );

        if (isUsableAttribute(value)) {
            strategies.push(strategy);
        }
    }

    return strategies;
}

// ==========================================
// Normalize Original Locator Locally
// ==========================================

function normalizeOriginalLocator(originalLocator) {
    if (
        typeof originalLocator !== 'string' ||
        originalLocator.length === 0 ||
        originalLocator.length > MAX_LOCATOR_LENGTH
    ) {
        return null;
    }

    // Reject control characters.

    if (
        /[\x00-\x1F\x7F-\x9F]/
            .test(originalLocator)
    ) {
        return null;
    }

    // A masked original locator cannot be used
    // as reliable target identity evidence.

    if (containsMaskingPlaceholder(originalLocator)) {
        return null;
    }

    return originalLocator.trim() || null;
}

// ==========================================
// Extract Exact Attribute Match Signals
// ==========================================

// Compare known attribute values locally
// against the original locator.
//
// This is a conservative textual comparison,
// not a complete CSS or Playwright parser.
//
// Only approved strategy names are returned.

function extractExactMatchStrategies(
    attributes,
    originalLocator
) {
    if (!isPlainObject(attributes)) {
        reject('Invalid candidate attributes.');
    }

    const locator =
        normalizeOriginalLocator(originalLocator);

    if (!locator) {
        return [];
    }

    const matches = [];

    const attributeSelectors = {
        dataTestId: 'data-testid',
        dataQa: 'data-qa',
        id: 'id',
        name: 'name',
        ariaLabel: 'aria-label',
        placeholder: 'placeholder',
        role: 'role',
        type: 'type'
    };

    for (
        const [attributeName, strategy]
        of Object.entries(LOCATOR_STRATEGIES)
    ) {
        const value = readOwnDataProperty(
            attributes,
            attributeName
        );

        // Reject unavailable, malformed or
        // masked attribute values.

        if (!isUsableAttribute(value)) {
            continue;
        }

        // Restrict exact comparisons to simple
        // attribute values without selector escapes.

        if (!/^[a-zA-Z0-9_ -]+$/.test(value)) {
            continue;
        }

        const selectorName =
            attributeSelectors[attributeName];

        const supportedSelectors = [
            `[${selectorName}="${value}"]`,
            `[${selectorName}='${value}']`
        ];

        // Support simple CSS ID selectors.

        if (
            attributeName === 'id' &&
            /^[a-zA-Z_][a-zA-Z0-9_-]*$/.test(value)
        ) {
            supportedSelectors.push(`#${value}`);
        }

        // Support selected Playwright locator APIs.

        const methodNames = {
            dataTestId: 'getByTestId',
            placeholder: 'getByPlaceholder'
        };

        const methodName =
            methodNames[attributeName];

        if (methodName) {
            supportedSelectors.push(
                `${methodName}('${value}')`,
                `${methodName}("${value}")`
            );
        }

        // Compare complete expressions rather
        // than arbitrary substring matches.

        const exactMatch = supportedSelectors.some(
            selector =>
                locator === selector ||
                locator === `locator('${selector}')` ||
                locator === `locator("${selector}")`
        );

        if (exactMatch) {
            matches.push(strategy);
        }
    }

    return matches;
}

// ==========================================
// Sanitize Individual Candidate
// ==========================================

function sanitizeCandidate(
    candidate,
    index,
    originalLocator
) {
    if (!isPlainObject(candidate)) {
        reject('Invalid candidate object.');
    }

    if (
        !Number.isInteger(index) ||
        index < 0 ||
        index >= MAX_CANDIDATES
    ) {
        reject('Invalid candidate index.');
    }

    const tagName = readOwnDataProperty(
        candidate,
        'tagName'
    );

    const attributes = readOwnDataProperty(
        candidate,
        'attributes'
    );

    const visible = readOwnDataProperty(
        candidate,
        'visible'
    );

    const enabled = readOwnDataProperty(
        candidate,
        'enabled'
    );

    if (
        typeof tagName !== 'string' ||
        !/^[a-z][a-z0-9-]{0,63}$/.test(tagName)
    ) {
        reject('Invalid candidate tag.');
    }

    if (
        typeof visible !== 'boolean' ||
        typeof enabled !== 'boolean'
    ) {
        reject('Invalid candidate state.');
    }

    // Construct a new restricted object.
    // Never spread raw candidate metadata.

    return {
        candidateId:
            `CAND_${String(index + 1).padStart(3, '0')}`,

        elementCategory:
            normalizeElementCategory(tagName),

        visible,

        enabled,

        availableStrategies:
            extractAvailableStrategies(attributes),

        exactMatchStrategies:
            extractExactMatchStrategies(
                attributes,
                originalLocator
            )
    };
}

// ==========================================
// Main Locator Evidence Sanitization
// ==========================================

function sanitizeLocatorEvidence(evidence) {
    if (!isPlainObject(evidence)) {
        reject('Expected a plain evidence object.');
    }

    const collectorVersion = readOwnDataProperty(
        evidence,
        'collectorVersion'
    );

    if (collectorVersion !== '1.0.0') {
        reject('Unsupported collector version.');
    }

    const testCaseId = readOwnDataProperty(
        evidence,
        'testCaseId'
    );

    if (!APPROVED_TEST_IDS.has(testCaseId)) {
        reject('Unapproved test case ID.');
    }

    const status = readOwnDataProperty(
        evidence,
        'status'
    );

    if (
        status !== 'failed' &&
        status !== 'timedOut'
    ) {
        reject('Invalid failure status.');
    }

    const detection = readOwnDataProperty(
        evidence,
        'detection'
    );

    if (!isPlainObject(detection)) {
        reject('Invalid detection result.');
    }

    if (
        readOwnDataProperty(
            detection,
            'isLocatorFailure'
        ) !== true ||

        readOwnDataProperty(
            detection,
            'requiresLocatorReview'
        ) !== true
    ) {
        reject('Locator review is not required.');
    }

    const failureType = readOwnDataProperty(
        detection,
        'failureType'
    );

    if (
        !APPROVED_FAILURE_TYPES.includes(failureType)
    ) {
        reject('Unapproved locator failure type.');
    }

    const confidence = readOwnDataProperty(
        detection,
        'confidence'
    );

    if (
        !APPROVED_CONFIDENCE.includes(confidence)
    ) {
        reject('Invalid detection confidence.');
    }

    const collectionStatus = readOwnDataProperty(
        evidence,
        'collectionStatus'
    );

    // Only successfully collected browser
    // evidence is eligible for AI suggestions.

    if (collectionStatus !== 'COLLECTED') {
        reject('Browser evidence is unavailable.');
    }

    const candidateElements = readOwnDataProperty(
        evidence,
        'candidateElements'
    );

    validateCandidateArray(candidateElements);

    const candidateCount = readOwnDataProperty(
        evidence,
        'candidateCount'
    );

    if (
        !Number.isInteger(candidateCount) ||
        candidateCount !== candidateElements.length
    ) {
        reject('Inconsistent candidate count.');
    }

    // Masked original locators are treated
    // as unavailable evidence.

    const originalLocator = normalizeOriginalLocator(
        readOwnDataProperty(
            evidence,
            'originalLocator'
        )
    );

    const candidates = [];

    for (
        let index = 0;
        index < candidateElements.length;
        index++
    ) {
        const descriptor =
            Object.getOwnPropertyDescriptor(
                candidateElements,
                String(index)
            );

        candidates.push(
            sanitizeCandidate(
                descriptor.value,
                index,
                originalLocator
            )
        );
    }

    // Final outbound payload.
    //
    // No raw locator strings.
    // No attribute values.
    // No page URLs.
    // No error messages.
    // No browser DOM.
    // No attachment contents.

    return {
        schemaVersion: SANITIZER_VERSION,

        testCaseId,

        module: APPROVED_TEST_IDS.get(testCaseId),

        status,

        failureType,

        confidence,

        originalLocatorAvailable:
            originalLocator !== null,

        candidateCount: candidates.length,

        candidates
    };
}

// ==========================================
// Export Reusable Components
// ==========================================

module.exports = {
    SANITIZER_VERSION,
    MAX_CANDIDATES,
    normalizeElementCategory,
    extractAvailableStrategies,
    extractExactMatchStrategies,
    sanitizeCandidate,
    sanitizeLocatorEvidence
};