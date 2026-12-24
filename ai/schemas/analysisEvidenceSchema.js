
/**
 * AI Analysis Evidence Schema
 *
 * Strict outbound payload validation.
 *
 * Rejects unexpected fields, invalid values,
 * duplicate test IDs and inconsistent summaries.
 *
 * No external dependencies or API calls.
 */

const MAX_FAILURES = 35;
const MAX_DURATION_MS = 86400000;
const MAX_ENVIRONMENT_ERRORS = 1000;
const MAX_PAYLOAD_BYTES = 64 * 1024;


// Approved framework test scope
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


// Generate approved test IDs and module mappings
const APPROVED_TEST_IDS = new Map();

for (const [module, count] of Object.entries(TEST_MODULES)) {
    for (let index = 1; index <= count; index++) {
        const id = `TC_${module}_${String(index).padStart(3, '0')}`;

        APPROVED_TEST_IDS.set(id, module);
    }
}


// Approved failure classifications
const APPROVED_CLASSIFICATIONS = new Set([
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


// Approved attachment categories
const APPROVED_ATTACHMENTS = new Set([
    'Screenshot',
    'Video',
    'Trace',
    'Execution Log',
    'Environment Errors',
    'Advertisement Network Summary',
    'Account Cleanup Error',
    'Error Context'
]);


/**
 * Reject invalid payloads without including
 * raw input values in the error message.
 */
function reject(reason) {
    throw new Error(
        `Invalid AI analysis payload: ${reason}`
    );
}


/**
 * Validate exact object keys.
 *
 * Missing or additional properties are rejected.
 */
function validateExactKeys(value, expectedKeys) {
    if (
        !value ||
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

    // Reject accessors and non-enumerable properties
    for (const key of expectedKeys) {
        const descriptor =
            Object.getOwnPropertyDescriptor(value, key);

        if (
            !descriptor.enumerable ||
            !Object.hasOwn(descriptor, 'value')
        ) {
            reject('Invalid object property.');
        }
    }
}


/**
 * Validate a normal, dense array.
 */
function validateArray(value, maxLength) {
    if (
        !Array.isArray(value) ||
        Object.getPrototypeOf(value) !== Array.prototype ||
        value.length > maxLength
    ) {
        reject('Invalid array.');
    }

    if (Reflect.ownKeys(value).length !== value.length + 1) {
        reject('Unexpected array properties.');
    }

    for (let index = 0; index < value.length; index++) {
        const descriptor =
            Object.getOwnPropertyDescriptor(value, String(index));

        if (
            !descriptor ||
            !descriptor.enumerable ||
            !Object.hasOwn(descriptor, 'value')
        ) {
            reject('Invalid array entry.');
        }
    }
}


/**
 * Validate approved, unique enum values.
 */
function validateEnumArray(value, approvedValues) {
    validateArray(value, approvedValues.size);

    const seen = new Set();

    for (const entry of value) {
        if (
            typeof entry !== 'string' ||
            !approvedValues.has(entry) ||
            seen.has(entry)
        ) {
            reject('Invalid or duplicate enum value.');
        }

        seen.add(entry);
    }
}


/**
 * Validate sorted, unique HTTP 5xx statuses.
 */
function validateHttpStatuses(statuses) {
    validateArray(statuses, 100);

    let previous = 499;

    for (const status of statuses) {
        if (
            !Number.isInteger(status) ||
            status < 500 ||
            status > 599 ||
            status <= previous
        ) {
            reject('Invalid HTTP status collection.');
        }

        previous = status;
    }
}


/**
 * Validate message-based failure signals.
 */
function validateFailureSignals(signals) {
    validateExactKeys(signals, [
        'classifications',
        'httpStatusHints',
        'timeoutMentioned',
        'assertionMentioned'
    ]);

    validateEnumArray(
        signals.classifications,
        APPROVED_CLASSIFICATIONS
    );

    validateHttpStatuses(
        signals.httpStatusHints
    );

    if (
        typeof signals.timeoutMentioned !== 'boolean' ||
        typeof signals.assertionMentioned !== 'boolean'
    ) {
        reject('Invalid failure signal flags.');
    }
}


/**
 * Validate structured environment evidence.
 */
function validateEnvironmentEvidence(evidence) {
    validateExactKeys(evidence, [
        'evidenceAvailable',
        'errorCount',
        'httpStatuses'
    ]);

    if (typeof evidence.evidenceAvailable !== 'boolean') {
        reject('Invalid environment availability flag.');
    }

    validateHttpStatuses(evidence.httpStatuses);

    // Missing evidence must remain unknown
    if (!evidence.evidenceAvailable) {
        if (
            evidence.errorCount !== null ||
            evidence.httpStatuses.length !== 0
        ) {
            reject('Inconsistent unavailable environment evidence.');
        }

        return;
    }

    if (
        !Number.isSafeInteger(evidence.errorCount) ||
        evidence.errorCount < 1 ||
        evidence.errorCount > MAX_ENVIRONMENT_ERRORS
    ) {
        reject('Invalid environment error count.');
    }

    if (
        evidence.httpStatuses.length === 0 ||
        evidence.httpStatuses.length > evidence.errorCount
    ) {
        reject('Inconsistent environment HTTP statuses.');
    }
}


/**
 * Validate a single failed test result.
 */
function validateFailure(failure) {
    validateExactKeys(failure, [
        'testCaseId',
        'module',
        'status',
        'durationMs',
        'failureSignals',
        'availableEvidence',
        'environmentEvidence'
    ]);

    if (
        typeof failure.testCaseId !== 'string' ||
        !APPROVED_TEST_IDS.has(failure.testCaseId)
    ) {
        reject('Unapproved test case ID.');
    }

    if (
        failure.module !==
        APPROVED_TEST_IDS.get(failure.testCaseId)
    ) {
        reject('Invalid test module mapping.');
    }

    if (
        failure.status !== 'failed' &&
        failure.status !== 'broken'
    ) {
        reject('Invalid failure status.');
    }

    if (
        failure.durationMs !== null &&
        (
            !Number.isSafeInteger(failure.durationMs) ||
            failure.durationMs < 0 ||
            failure.durationMs > MAX_DURATION_MS
        )
    ) {
        reject('Invalid execution duration.');
    }

    validateFailureSignals(
        failure.failureSignals
    );

    validateEnumArray(
        failure.availableEvidence,
        APPROVED_ATTACHMENTS
    );

    validateEnvironmentEvidence(
        failure.environmentEvidence
    );

    if (
        failure.environmentEvidence.evidenceAvailable !==
        failure.availableEvidence.includes('Environment Errors')
    ) {
        reject('Inconsistent environment attachment evidence.');
    }
}


/**
 * Validate summary against actual failure records.
 */
function validateSummary(summary, failures) {
    validateExactKeys(summary, [
        'collectedFailures',
        'failed',
        'broken',
        'withEnvironmentEvidence',
        'totalEnvironmentErrors'
    ]);

    const expected = {
        collectedFailures: failures.length,

        failed: failures.filter(
            failure => failure.status === 'failed'
        ).length,

        broken: failures.filter(
            failure => failure.status === 'broken'
        ).length,

        withEnvironmentEvidence: failures.filter(
            failure =>
                failure.environmentEvidence.evidenceAvailable
        ).length,

        totalEnvironmentErrors: failures.reduce(
            (total, failure) =>
                total +
                (failure.environmentEvidence.errorCount ?? 0),
            0
        )
    };

    for (const key of Object.keys(expected)) {
        if (
            !Number.isSafeInteger(summary[key]) ||
            summary[key] !== expected[key]
        ) {
            reject('Inconsistent payload summary.');
        }
    }
}


/**
 * Validate the complete outbound payload.
 */
function validateAnalysisEvidence(payload) {
    validateExactKeys(payload, [
        'schemaVersion',
        'generatedAt',
        'summary',
        'failures'
    ]);

    if (payload.schemaVersion !== '1.1.0') {
        reject('Unsupported schema version.');
    }

    // Validate canonical ISO timestamp
    if (
        typeof payload.generatedAt !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(
            payload.generatedAt
        ) ||
        !Number.isFinite(Date.parse(payload.generatedAt)) ||
        new Date(payload.generatedAt).toISOString() !==
            payload.generatedAt
    ) {
        reject('Invalid generation timestamp.');
    }

    validateArray(payload.failures, MAX_FAILURES);

    const seenIds = new Set();

    for (const failure of payload.failures) {
        validateFailure(failure);

        if (seenIds.has(failure.testCaseId)) {
            reject('Duplicate failed test case ID.');
        }

        seenIds.add(failure.testCaseId);
    }

    validateSummary(
        payload.summary,
        payload.failures
    );

    const payloadBytes = Buffer.byteLength(
        JSON.stringify(payload),
        'utf8'
    );

    if (payloadBytes > MAX_PAYLOAD_BYTES) {
        reject('Payload exceeds maximum size.');
    }

    return true;
}


/**
 * Validate and serialize the outbound payload.
 *
 * Future AI provider must use this function
 * before transmitting analysis evidence.
 */
function serializeAnalysisEvidence(payload) {
    validateAnalysisEvidence(payload);

    return JSON.stringify(payload);
}


// Export reusable schema functions
module.exports = {
    validateAnalysisEvidence,
    serializeAnalysisEvidence
};
