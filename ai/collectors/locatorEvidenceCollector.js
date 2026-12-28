
'use strict';

// ==========================================
// Locator Evidence Collector
// ==========================================

const {
    detectLocatorFailure
} = require('../services/locatorFailureDetector');

const {
    maskSensitiveData
} = require('../../utils/sensitiveDataMasker');


// ==========================================
// Component Configuration
// ==========================================

const COLLECTOR_VERSION = '1.0.0';

const MAX_LOCATOR_LENGTH = 500;
const MAX_ATTRIBUTE_LENGTH = 150;
const MAX_CANDIDATE_ELEMENTS = 30;
const MAX_SCANNED_ELEMENTS = 300;
const COLLECTION_TIMEOUT_MS = 3000;


// ==========================================
// Approved Candidate Attributes
// ==========================================

const ALLOWED_ATTRIBUTES = Object.freeze([

    'id',
    'name',
    'type',
    'role',
    'dataQa',
    'dataTestId',
    'ariaLabel',
    'placeholder'

]);

// Bound tag names and reject malformed values.
const TAG_NAME_PATTERN = /^[a-z][a-z0-9-]{0,63}$/;

// Reject control characters in attribute metadata.
const CONTROL_CHARACTER_PATTERN =
    /[\x00-\x1F\x7F-\x9F]/;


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

function readOwnDataProperty(object, property) {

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
// Normalize Approved Attribute Values
// ==========================================

function normalizeAttributeValue(value) {

    if (typeof value !== 'string') {

        return null;

    }

    // Reject control characters instead of
    // forwarding malformed diagnostic metadata.
    if (CONTROL_CHARACTER_PATTERN.test(value)) {

        return null;

    }

    // Mask before applying the final output limit.
    return maskSensitiveData(value)
        .slice(0, MAX_ATTRIBUTE_LENGTH);

}


// ==========================================
// Enforce Strict Attribute Allowlist
// ==========================================

function sanitizeCandidateAttributes(attributes) {

    if (!isPlainObject(attributes)) {

        throw new Error(
            'INVALID_CANDIDATE_EVIDENCE'
        );

    }

    const sanitizedAttributes = {};

    // Read approved properties only.
    // Never iterate over arbitrary attribute names.
    for (const attributeName of ALLOWED_ATTRIBUTES) {

        if (
            !Object.hasOwn(
                attributes,
                attributeName
            )
        ) {

            continue;

        }

        const value = readOwnDataProperty(
            attributes,
            attributeName
        );

        sanitizedAttributes[attributeName] =
            normalizeAttributeValue(value);

    }

    return sanitizedAttributes;

}


// ==========================================
// Validate and Sanitize Candidate Metadata
// ==========================================

function sanitizeCandidateElement(element) {

    if (!isPlainObject(element)) {

        throw new Error(
            'INVALID_CANDIDATE_EVIDENCE'
        );

    }

    const tagName = readOwnDataProperty(
        element,
        'tagName'
    );

    if (
        typeof tagName !== 'string' ||
        !TAG_NAME_PATTERN.test(tagName)
    ) {

        throw new Error(
            'INVALID_CANDIDATE_EVIDENCE'
        );

    }

    const attributes = readOwnDataProperty(
        element,
        'attributes'
    );

    return {

        tagName,

        attributes:
            sanitizeCandidateAttributes(attributes),

        visible:
            readOwnDataProperty(
                element,
                'visible'
            ) === true,

        enabled:
            readOwnDataProperty(
                element,
                'enabled'
            ) === true

    };

}


// ==========================================
// Extract Test Case ID
// ==========================================

function extractTestCaseId(title) {

    if (typeof title !== 'string') {

        return 'UNKNOWN_TC';

    }

    const match = title.match(
        /^(TC_[A-Z0-9_]+_\d{3})(?:\s*\||$)/
    );

    return match ? match[1] : 'UNKNOWN_TC';

}


// ==========================================
// Extract Original Locator
// ==========================================

function extractOriginalLocator(errors) {

    if (!Array.isArray(errors)) {

        return null;

    }

    for (const error of errors.slice(0, 20)) {

        const message =
            typeof error === 'string'
                ? error
                : error?.message;

        if (typeof message !== 'string') {

            continue;

        }

        // Remove terminal formatting codes.
        const normalizedMessage = message
            .slice(0, 20000)
            .replace(
                /\x1B\[[0-?]*[ -/]*[@-~]/g,
                ''
            );

        // Horizontal whitespace prevents accidental
        // extraction across multiple diagnostic lines.
        const patterns = [

            /^[ \t]*Locator:[ \t]*(.+)$/im,

            /^[ \t]*-[ \t]*waiting for[ \t]+(.+)$/im

        ];

        for (const pattern of patterns) {

            const match =
                normalizedMessage.match(pattern);

            if (match && match[1].trim()) {

                return maskSensitiveData(
                    match[1].trim()
                ).slice(0, MAX_LOCATOR_LENGTH);

            }

        }

    }

    return null;

}


// ==========================================
// Extract Limited Page Context
// ==========================================

function extractPageContext(rawUrl) {

    try {

        const parsedUrl = new URL(rawUrl);

        if (
            !['http:', 'https:'].includes(
                parsedUrl.protocol
            )
        ) {

            return null;

        }

        // Exclude credentials, query parameters
        // and URL fragments.
        return {

            origin: parsedUrl.origin,

            pathname: maskSensitiveData(
                parsedUrl.pathname
            ).slice(0, MAX_LOCATOR_LENGTH)

        };

    } catch {

        return null;

    }

}


// ==========================================
// Create Standardized Evidence Object
// ==========================================

function createEvidenceResult({

    testCaseId = 'UNKNOWN_TC',

    status = 'failed',

    detection = null,

    collectionStatus = 'SKIPPED',

    reason = null,

    originalLocator = null,

    pageContext = null,

    candidateElements = []

} = {}) {

    return {

        collectorVersion: COLLECTOR_VERSION,

        collectedAt: new Date().toISOString(),

        testCaseId,

        status,

        detection,

        collectionStatus,

        reason,

        originalLocator,

        pageContext,

        candidateElements,

        candidateCount: candidateElements.length

    };

}


// ==========================================
// Apply Collection Timeout
// ==========================================

async function withCollectionTimeout(operation) {

    let timeoutId;

    try {

        return await Promise.race([

            Promise.resolve().then(operation),

            new Promise((_, reject) => {

                timeoutId = setTimeout(() => {

                    reject(
                        new Error('COLLECTION_TIMEOUT')
                    );

                }, COLLECTION_TIMEOUT_MS);

            })

        ]);

    } finally {

        clearTimeout(timeoutId);

    }

}


// ==========================================
// Collect Browser Element Metadata
// ==========================================

async function collectCandidateElements(page) {

    const elements = await withCollectionTimeout(

        () => page.evaluate(

            ({

                maxCandidates,

                maxScanned,

                maxAttributeLength

            }) => {

                // Inspect selected interactive
                // elements only.
                const selector = [

                    'button',
                    'input',
                    'select',
                    'textarea',
                    'a',
                    '[role="button"]',
                    '[role="link"]',
                    '[role="textbox"]',
                    '[role="checkbox"]',
                    '[data-qa]',
                    '[data-testid]'

                ].join(',');

                const candidates = [];

                // Bound traversal without
                // copying the complete DOM.
                const walker = document.createTreeWalker(

                    document.documentElement,

                    NodeFilter.SHOW_ELEMENT

                );

                const readAttribute = (
                    element,
                    name
                ) => {

                    const value =
                        element.getAttribute(name);

                    // Reject oversized browser values
                    // instead of returning a partial
                    // potentially sensitive value.
                    if (
                        !value ||
                        value.length > maxAttributeLength
                    ) {

                        return null;

                    }

                    return value;

                };

                let element;

                let scanned = 0;

                while (

                    scanned < maxScanned &&

                    candidates.length < maxCandidates &&

                    (element = walker.nextNode())

                ) {

                    scanned++;

                    if (!element.matches(selector)) {

                        continue;

                    }

                    const style =
                        window.getComputedStyle(element);

                    const visible =

                        element.getClientRects().length > 0 &&

                        style.display !== 'none' &&

                        style.visibility !== 'hidden' &&

                        style.visibility !== 'collapse';

                    const disabled =

                        element.matches(':disabled') ||

                        element.getAttribute(
                            'aria-disabled'
                        ) === 'true';

                    // Do not read input values,
                    // raw HTML or text content.
                    candidates.push({

                        tagName:
                            element.tagName.toLowerCase(),

                        attributes: {

                            id: readAttribute(
                                element,
                                'id'
                            ),

                            name: readAttribute(
                                element,
                                'name'
                            ),

                            type: readAttribute(
                                element,
                                'type'
                            ),

                            role: readAttribute(
                                element,
                                'role'
                            ),

                            dataQa: readAttribute(
                                element,
                                'data-qa'
                            ),

                            dataTestId: readAttribute(
                                element,
                                'data-testid'
                            ),

                            ariaLabel: readAttribute(
                                element,
                                'aria-label'
                            ),

                            placeholder: readAttribute(
                                element,
                                'placeholder'
                            )

                        },

                        visible,

                        enabled: !disabled

                    });

                }

                return candidates;

            },

            {

                maxCandidates:
                    MAX_CANDIDATE_ELEMENTS,

                maxScanned:
                    MAX_SCANNED_ELEMENTS,

                maxAttributeLength:
                    MAX_ATTRIBUTE_LENGTH

            }

        )

    );


    // ======================================
    // Node.js Security Validation Boundary
    // ======================================

    if (!Array.isArray(elements)) {

        throw new Error(
            'INVALID_CANDIDATE_EVIDENCE'
        );

    }

    const sanitizedElements = [];

    const candidateLimit = Math.min(

        elements.length,

        MAX_CANDIDATE_ELEMENTS

    );

    for (
        let index = 0;
        index < candidateLimit;
        index++
    ) {

        // Reject sparse arrays and accessor entries.
        const element = readOwnDataProperty(
            elements,
            String(index)
        );

        sanitizedElements.push(

            sanitizeCandidateElement(element)

        );

    }

    return sanitizedElements;

}


// ==========================================
// Main Locator Evidence Collection Workflow
// ==========================================

async function collectLocatorEvidence({

    page,

    testInfo,

    primaryFailureType = 'UNCLASSIFIED_FAILURE'

} = {}) {

    if (
        !testInfo ||
        typeof testInfo !== 'object' ||
        Array.isArray(testInfo)
    ) {

        return createEvidenceResult({

            collectionStatus: 'UNAVAILABLE',

            reason: 'INVALID_TEST_INFO'

        });

    }

    const testCaseId =
        extractTestCaseId(testInfo.title);

    const status = testInfo.status;

    const detection = detectLocatorFailure({

        errors: testInfo.errors,

        primaryFailureType,

        status,

        expectedStatus: testInfo.expectedStatus

    });

    const baseEvidence = {

        testCaseId,

        status,

        detection

    };


    // Skip successful, expected and
    // non-locator failures.
    if (!detection.isLocatorFailure) {

        return createEvidenceResult({

            ...baseEvidence,

            collectionStatus: 'SKIPPED',

            reason: detection.reason

        });

    }


    const originalLocator =
        extractOriginalLocator(testInfo.errors);

    const locatorEvidence = {

        ...baseEvidence,

        originalLocator

    };


    // Browser evidence may not be available
    // after test execution failure.
    if (

        !page ||

        typeof page.isClosed !== 'function' ||

        typeof page.evaluate !== 'function' ||

        typeof page.url !== 'function'

    ) {

        return createEvidenceResult({

            ...locatorEvidence,

            collectionStatus: 'UNAVAILABLE',

            reason: 'PAGE_UNAVAILABLE'

        });

    }


    let pageContext = null;

    try {

        if (page.isClosed()) {

            return createEvidenceResult({

                ...locatorEvidence,

                collectionStatus: 'UNAVAILABLE',

                reason: 'PAGE_CLOSED'

            });

        }

        pageContext =
            extractPageContext(page.url());

        const candidateElements =
            await collectCandidateElements(page);

        return createEvidenceResult({

            ...locatorEvidence,

            pageContext,

            candidateElements,

            collectionStatus: 'COLLECTED'

        });

    } catch (error) {

        // Preserve standardized error reasons.
        // Never expose raw browser error messages.
        const reason =

            error?.message === 'COLLECTION_TIMEOUT'

                ? 'COLLECTION_TIMEOUT'

                : 'BROWSER_EVIDENCE_UNAVAILABLE';

        return createEvidenceResult({

            ...locatorEvidence,

            pageContext,

            collectionStatus: 'UNAVAILABLE',

            reason

        });

    }

}


// ==========================================
// Export Reusable Collector Components
// ==========================================

module.exports = {

    COLLECTOR_VERSION,

    MAX_CANDIDATE_ELEMENTS,

    COLLECTION_TIMEOUT_MS,

    extractTestCaseId,

    extractOriginalLocator,

    extractPageContext,

    createEvidenceResult,

    withCollectionTimeout,

    collectCandidateElements,

    collectLocatorEvidence

};
