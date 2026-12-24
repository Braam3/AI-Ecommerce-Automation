
/**
 * AI Evidence Sanitizer
 *
 * Purpose:
 * Convert raw local evidence into a restricted
 * payload suitable for future AI analysis.
 *
 * Security approach:
 * Allowlisted fields and predefined values only.
 * Never forward raw messages, traces or attachments.
 */

// Approved test modules and test case counts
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


// Generate approved test case IDs
const APPROVED_TEST_IDS = new Map();

for (const [module, count] of Object.entries(TEST_MODULES)) {
    for (let index = 1; index <= count; index++) {
        const id = `TC_${module}_${String(index).padStart(3, '0')}`;

        APPROVED_TEST_IDS.set(id, module);
    }
}


// Approved failure statuses
const FAILURE_STATUSES = new Set([
    'failed',
    'broken'
]);


// Approved attachment names
const APPROVED_ATTACHMENTS = Object.freeze([
    'Screenshot',
    'Video',
    'Trace',
    'Execution Log',
    'Environment Errors',
    'Advertisement Network Summary',
    'Account Cleanup Error',
    'Error Context'
]);


// Approved failure classifications
const FAILURE_CLASSIFICATIONS = Object.freeze([
    'CONFIGURATION_FAILURE',
    'ENVIRONMENT_FAILURE',
    'ADVERTISEMENT_FAILURE',
    'NAVIGATION_TIMEOUT',
    'NAVIGATION_FAILURE',
    'TEST_TIMEOUT',
    'EXECUTION_INTERRUPTED',
    'ASSERTION_FAILURE',
    'UNCLASSIFIED_FAILURE'
]);


// Limit text inspected for error signals
const MAX_INSPECTION_LENGTH = 20000;


/**
 * Extract predefined failure signals.
 *
 * Raw error messages and traces are never returned.
 * Signals are hints, not confirmed root causes.
 */
function extractFailureSignals(failure) {
    const message =
        typeof failure?.message === 'string'
            ? failure.message.slice(0, MAX_INSPECTION_LENGTH)
            : '';

    const trace =
        typeof failure?.trace === 'string'
            ? failure.trace.slice(0, MAX_INSPECTION_LENGTH)
            : '';

    const text = `${message}\n${trace}`;

    const classifications =
        FAILURE_CLASSIFICATIONS.filter(
            classification => text.includes(
                `[${classification}]`
            )
        );

    // Extract explicitly labelled HTTP 5xx signals
    const httpStatuses = new Set();

    const pattern =
        /\bHTTP\s+(?:status\s*[:=]?\s*)?(5\d{2})\b/gi;

    for (const match of text.matchAll(pattern)) {
        httpStatuses.add(Number(match[1]));
    }

    return {
        classifications,

        httpStatusHints: [...httpStatuses].sort(
            (first, second) => first - second
        ),

        timeoutMentioned:
            /\b(?:timeout|timed out)\b/i.test(text),

        assertionMentioned:
            /\b(?:assertion|expect)\b/i.test(text)
    };
}


/**
 * Extract approved attachment types.
 *
 * Attachment names outside the allowlist
 * are discarded.
 */
function sanitizeAttachments(attachments) {
    if (!Array.isArray(attachments)) {
        return [];
    }

    const available = new Set();

    for (const attachment of attachments) {
        if (typeof attachment?.name !== 'string') {
            continue;
        }

        const approved = APPROVED_ATTACHMENTS.find(
            name =>
                name.toLowerCase() ===
                attachment.name.toLowerCase()
        );

        if (approved) {
            available.add(approved);
        }
    }

    return APPROVED_ATTACHMENTS.filter(
        name => available.has(name)
    );
}


/**
 * Sanitize one failed test result.
 */
function sanitizeFailureEvidence(evidence) {
    if (
        !evidence ||
        typeof evidence !== 'object' ||
        Array.isArray(evidence)
    ) {
        throw new Error('Invalid failure evidence.');
    }

    // Reject unknown or unapproved test IDs
    if (!APPROVED_TEST_IDS.has(evidence.testCaseId)) {
        throw new Error('Unapproved test case ID.');
    }

    if (!FAILURE_STATUSES.has(evidence.status)) {
        throw new Error('Invalid failure status.');
    }

    // Only allow reasonable execution durations
    const durationMs =
        Number.isSafeInteger(evidence.durationMs) &&
        evidence.durationMs >= 0 &&
        evidence.durationMs <= 86400000
            ? evidence.durationMs
            : null;

    // Build a new object using approved fields only
    return {
        testCaseId: evidence.testCaseId,

        module: APPROVED_TEST_IDS.get(
            evidence.testCaseId
        ),

        status: evidence.status,

        durationMs,

        failureSignals: extractFailureSignals(
            evidence.failure
        ),

        availableEvidence: sanitizeAttachments(
            evidence.attachments
        )
    };
}


/**
 * Sanitize complete collector output.
 */
function sanitizeCollectedEvidence(collectedEvidence) {
    if (
        !collectedEvidence ||
        !Array.isArray(collectedEvidence.failures)
    ) {
        throw new Error('Invalid collected evidence.');
    }

    if (
        collectedEvidence.failures.length >
        APPROVED_TEST_IDS.size
    ) {
        throw new Error('Failure count exceeds approved scope.');
    }

    const seenIds = new Set();

    const failures = collectedEvidence.failures.map(
        evidence => {
            const sanitized =
                sanitizeFailureEvidence(evidence);

            // Reject duplicate attempts until retry
            // handling is implemented explicitly
            if (seenIds.has(sanitized.testCaseId)) {
                throw new Error(
                    'Duplicate failed test case ID.'
                );
            }

            seenIds.add(sanitized.testCaseId);

            return sanitized;
        }
    );

    return {
        schemaVersion: '1.0.0',

        sanitizedAt: new Date().toISOString(),

        summary: {
            collectedFailures: failures.length,

            failed: failures.filter(
                failure => failure.status === 'failed'
            ).length,

            broken: failures.filter(
                failure => failure.status === 'broken'
            ).length
        },

        failures
    };
}


// Export reusable sanitizer functions
module.exports = {
    extractFailureSignals,
    sanitizeAttachments,
    sanitizeFailureEvidence,
    sanitizeCollectedEvidence
};
