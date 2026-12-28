
'use strict';

// ==========================================
// Locator Failure Detection Service
// ==========================================

// Component configuration
const DETECTOR_VERSION = '1.0.0';
const MAX_ERROR_LENGTH = 20000;
const MAX_ERRORS = 20;


// ==========================================
// Supported Locator Failure Categories
// ==========================================

const LOCATOR_FAILURE_TYPES = Object.freeze({

    INVALID_SELECTOR: 'INVALID_SELECTOR',
    STRICT_MODE_VIOLATION: 'STRICT_MODE_VIOLATION',
    ELEMENT_NOT_FOUND: 'ELEMENT_NOT_FOUND',
    ELEMENT_NOT_VISIBLE: 'ELEMENT_NOT_VISIBLE',
    ELEMENT_NOT_ENABLED: 'ELEMENT_NOT_ENABLED',
    ELEMENT_NOT_STABLE: 'ELEMENT_NOT_STABLE',
    ELEMENT_DETACHED: 'ELEMENT_DETACHED',
    ELEMENT_OBSTRUCTED: 'ELEMENT_OBSTRUCTED',
    LOCATOR_TIMEOUT: 'LOCATOR_TIMEOUT',
    UNKNOWN: 'UNKNOWN'

});


// ==========================================
// Specific Locator Failure Rules
// ==========================================

const DETECTION_RULES = Object.freeze([

    {
        type: LOCATOR_FAILURE_TYPES.INVALID_SELECTOR,
        pattern: /invalid selector|error while parsing selector|unknown engine|unexpected token.*selector|not a valid selector/i
    },

    {
        type: LOCATOR_FAILURE_TYPES.STRICT_MODE_VIOLATION,
        pattern: /strict mode violation/i
    },

    {
        type: LOCATOR_FAILURE_TYPES.ELEMENT_DETACHED,
        pattern: /element was detached|element is not attached|element is detached/i
    },

    {
        type: LOCATOR_FAILURE_TYPES.ELEMENT_OBSTRUCTED,
        pattern: /intercepts pointer events|intercepted pointer events/i
    },

    {
        type: LOCATOR_FAILURE_TYPES.ELEMENT_NOT_VISIBLE,
        pattern: /element is not visible|element was not visible|received:\s*hidden/i
    },

    {
        type: LOCATOR_FAILURE_TYPES.ELEMENT_NOT_ENABLED,
        pattern: /element is not enabled|element is disabled|received:\s*disabled/i
    },

    {
        type: LOCATOR_FAILURE_TYPES.ELEMENT_NOT_STABLE,
        pattern: /element is not stable/i
    },

    {
        type: LOCATOR_FAILURE_TYPES.ELEMENT_NOT_FOUND,
        pattern: /element\(s\) not found|no elements found|no element found|resolved to 0 elements/i
    }

]);


// ==========================================
// Primary Failure Exclusion Rules
// ==========================================

const EXCLUDED_FAILURE_TYPES = Object.freeze([

    'CONFIGURATION_FAILURE',
    'ENVIRONMENT_FAILURE',
    'ADVERTISEMENT_FAILURE',
    'NAVIGATION_TIMEOUT',
    'NAVIGATION_FAILURE',
    'EXECUTION_INTERRUPTED'

]);


// ==========================================
// Diagnostic Detection Patterns
// ==========================================

const LOCATOR_CONTEXT_PATTERN =
    /\blocator[.(]|\bgetBy(?:Role|Text|Label|Placeholder|TestId|AltText|Title)\s*\(|\bwaiting for locator\b|\bLocator:\s*|\bexpect\s*\(\s*locator\s*\)/i;

const TIMEOUT_PATTERN =
    /\btimeout\b|\btimed out\b|\btimeout exceeded\b/i;

const BROWSER_FAILURE_PATTERN =
    /target page, context or browser has been closed|page has been closed|browser has been closed|context has been closed|page crashed/i;

// Remove ANSI terminal formatting before classification.
const ANSI_PATTERN =
    /\x1B\[[0-?]*[ -/]*[@-~]/g;


// ==========================================
// Assertion Failure Detection Patterns
// ==========================================

// Identify Playwright assertion headers, including
// negated assertions and different locator matchers.
const ASSERTION_HEADER_PATTERN =
    /^[ \t]*(?:Error:[ \t]*)?expect(?:\.soft)?[ \t]*\([^\r\n]*\)[ \t]*\.[ \t]*(?:not[ \t]*\.[ \t]*)?to[A-Z][A-Za-z0-9_]*/im;

// Recognize explicit missing-element diagnostics.
const ASSERTION_MISSING_ELEMENT_PATTERN =
    /^[ \t]*(?:Error:[ \t]*)?(?:element\(s\) not found|no elements found|no element found)[ \t]*\.?[ \t]*$/im;

// Recognize explicit selector parsing or strict-mode
// diagnostics without matching arbitrary assertion values.
const ASSERTION_INVALID_SELECTOR_PATTERN =
    /^[ \t]*(?:Error:[ \t]*)?(?:invalid selector|error while parsing selector|unknown engine|not a valid selector)\b/im;

const ASSERTION_STRICT_MODE_PATTERN =
    /^[ \t]*(?:Error:[ \t]*)?strict mode violation\b/im;

// Evidence that a locator resolved to an actual element.
const RESOLVED_ELEMENT_PATTERN =
    /^[ \t]*(?:-[ \t]*)?(?:\d+[ \t]*×[ \t]*)?locator resolved to[ \t]+</im;


// ==========================================
// Collect Bounded Error Messages
// ==========================================

function collectErrorMessages(errors) {

    if (!Array.isArray(errors)) {

        return [];

    }

    return errors

        .slice(0, MAX_ERRORS)

        .map(error => {

            if (typeof error === 'string') {

                return error.slice(0, MAX_ERROR_LENGTH);

            }

            if (
                error &&
                typeof error.message === 'string'
            ) {

                return error.message.slice(
                    0,
                    MAX_ERROR_LENGTH
                );

            }

            return '';

        })

        .filter(message => message.trim().length > 0);

}


// ==========================================
// Build Standard Detection Result
// ==========================================

function createDetectionResult({

    isLocatorFailure = false,

    failureType = LOCATOR_FAILURE_TYPES.UNKNOWN,

    confidence = 'LOW',

    reason = 'NO_LOCATOR_EVIDENCE',

    requiresLocatorReview = false

} = {}) {

    return {

        detectorVersion: DETECTOR_VERSION,

        isLocatorFailure,

        failureType,

        confidence,

        reason,

        requiresLocatorReview

    };

}


// ==========================================
// Build Specific Locator Failure Result
// ==========================================

function createSpecificFailureResult(failureType) {

    return createDetectionResult({

        isLocatorFailure: true,

        failureType,

        confidence: 'HIGH',

        reason: 'SPECIFIC_LOCATOR_SIGNAL',

        requiresLocatorReview: true

    });

}


// ==========================================
// Identify Assertion Diagnostic
// ==========================================

function isAssertionMessage(message) {

    return ASSERTION_HEADER_PATTERN.test(message);

}


// ==========================================
// Inspect Explicit Assertion Locator Evidence
// ==========================================

function detectAssertionLocatorFailure(message) {

    // Only explicit selector-related diagnostics
    // are considered during assertion failures.

    if (ASSERTION_INVALID_SELECTOR_PATTERN.test(message)) {

        return LOCATOR_FAILURE_TYPES.INVALID_SELECTOR;

    }

    if (ASSERTION_STRICT_MODE_PATTERN.test(message)) {

        return LOCATOR_FAILURE_TYPES.STRICT_MODE_VIOLATION;

    }

    // If the locator resolved to an element,
    // do not assume that a missing-element message
    // proves the locator itself is incorrect.

    if (RESOLVED_ELEMENT_PATTERN.test(message)) {

        return null;

    }

    if (ASSERTION_MISSING_ELEMENT_PATTERN.test(message)) {

        return LOCATOR_FAILURE_TYPES.ELEMENT_NOT_FOUND;

    }

    // Text, value, attribute, CSS and other assertion
    // mismatches are not sufficient locator evidence.

    return null;

}


// ==========================================
// Main Locator Failure Detection Function
// ==========================================

function detectLocatorFailure({

    errors = [],

    primaryFailureType = 'UNCLASSIFIED_FAILURE',

    status = 'failed',

    expectedStatus = 'passed'

} = {}) {

    // Ignore successful and expected executions.

    if (
        status === expectedStatus ||
        !['failed', 'timedOut'].includes(status)
    ) {

        return createDetectionResult({

            reason: 'NO_UNEXPECTED_FAILURE'

        });

    }


    // Preserve known infrastructure classifications.

    if (
        EXCLUDED_FAILURE_TYPES.includes(
            primaryFailureType
        )
    ) {

        return createDetectionResult({

            reason: 'EXCLUDED_PRIMARY_FAILURE'

        });

    }


    // Collect and normalize bounded diagnostic messages.

    const messages = collectErrorMessages(errors)

        .map(message =>
            message.replace(ANSI_PATTERN, '')
        );


    if (messages.length === 0) {

        return createDetectionResult({

            reason: 'NO_ERROR_MESSAGES'

        });

    }


    // Preserve browser lifecycle exclusions.

    const combinedMessage = messages.join('\n');

    if (BROWSER_FAILURE_PATTERN.test(combinedMessage)) {

        return createDetectionResult({

            reason: 'BROWSER_LIFECYCLE_FAILURE'

        });

    }


    // Preserve explicit infrastructure markers.

    const hasExcludedMarker =
        EXCLUDED_FAILURE_TYPES.some(type =>
            combinedMessage.includes(`[${type}]`)
        );

    if (hasExcludedMarker) {

        return createDetectionResult({

            reason: 'EXCLUDED_FAILURE_MARKER'

        });

    }


    // Inspect only messages containing locator context.

    const locatorMessages = messages.filter(message =>
        LOCATOR_CONTEXT_PATTERN.test(message)
    );

    if (locatorMessages.length === 0) {

        return createDetectionResult({

            reason: 'NO_LOCATOR_CONTEXT'

        });

    }


    // ======================================
    // Separate Assertion and Action Failures
    // ======================================

    const assertionMessages = locatorMessages.filter(
        isAssertionMessage
    );

    const actionMessages = locatorMessages.filter(
        message => !isAssertionMessage(message)
    );


    // ======================================
    // Evaluate Specific Failure Signals
    // ======================================

    // Apply ordinary locator rules only to
    // non-assertion diagnostic messages.

    const assertionFailureTypes = assertionMessages

        .map(detectAssertionLocatorFailure)

        .filter(Boolean);


    for (const rule of DETECTION_RULES) {

        const matchedAction = actionMessages.some(
            message => rule.pattern.test(message)
        );

        const matchedAssertion =
            assertionFailureTypes.includes(rule.type);

        if (matchedAction || matchedAssertion) {

            return createSpecificFailureResult(
                rule.type
            );

        }

    }


    // ======================================
    // Detect Locator Action Timeout
    // ======================================

    // Generic assertion timeouts must not trigger
    // locator diagnosis without explicit evidence.

    const hasLocatorTimeout = actionMessages.some(
        message => TIMEOUT_PATTERN.test(message)
    );

    if (hasLocatorTimeout) {

        return createDetectionResult({

            isLocatorFailure: true,

            failureType:
                LOCATOR_FAILURE_TYPES.LOCATOR_TIMEOUT,

            confidence: 'MEDIUM',

            reason: 'LOCATOR_TIMEOUT_SIGNAL',

            requiresLocatorReview: true

        });

    }


    // Locator context alone is insufficient.
    // Preserve the existing response contract.

    return createDetectionResult({

        reason: 'INSUFFICIENT_LOCATOR_EVIDENCE'

    });

}


// ==========================================
// Export Reusable Components
// ==========================================

module.exports = {

    DETECTOR_VERSION,

    LOCATOR_FAILURE_TYPES,

    collectErrorMessages,

    detectLocatorFailure

};
