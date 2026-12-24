
/**
 * AI Evidence Service
 *
 * Orchestrates general failure collection,
 * evidence sanitization and structured
 * environment evidence collection.
 *
 * No browser execution or external API calls.
 */

const {
    collectFailureEvidence
} = require('../collectors/evidenceCollector');

const {
    sanitizeCollectedEvidence
} = require('../collectors/evidenceSanitizer');

const {
    collectEnvironmentEvidence
} = require('../collectors/environmentEvidenceCollector');


// Maximum approved failure count
const MAX_FAILURES = 35;

// Maximum environment errors per test
const MAX_ENVIRONMENT_ERRORS = 1000;


/**
 * Validate and restrict structured
 * environment evidence.
 */
function validateEnvironmentEvidence(evidence) {
    if (
        !evidence ||
        typeof evidence !== 'object' ||
        Array.isArray(evidence) ||
        typeof evidence.evidenceAvailable !== 'boolean' ||
        !Array.isArray(evidence.httpStatuses)
    ) {
        throw new Error('Invalid environment evidence.');
    }

    // Missing evidence is not equivalent
    // to zero environment errors.
    if (!evidence.evidenceAvailable) {
        if (
            evidence.errorCount !== null ||
            evidence.httpStatuses.length !== 0
        ) {
            throw new Error(
                'Inconsistent unavailable environment evidence.'
            );
        }

        return {
            evidenceAvailable: false,
            errorCount: null,
            httpStatuses: []
        };
    }

    // Validate environment error count
    if (
        !Number.isSafeInteger(evidence.errorCount) ||
        evidence.errorCount < 1 ||
        evidence.errorCount > MAX_ENVIRONMENT_ERRORS
    ) {
        throw new Error(
            'Invalid environment error count.'
        );
    }

    // Validate HTTP status collection
    if (
        evidence.httpStatuses.length === 0 ||
        evidence.httpStatuses.length > 100 ||
        evidence.httpStatuses.length > evidence.errorCount
    ) {
        throw new Error(
            'Invalid environment HTTP status collection.'
        );
    }

    const statuses = new Set();

    for (const status of evidence.httpStatuses) {
        if (
            !Number.isInteger(status) ||
            status < 500 ||
            status > 599
        ) {
            throw new Error(
                'Invalid environment HTTP status.'
            );
        }

        if (statuses.has(status)) {
            throw new Error(
                'Duplicate environment HTTP status.'
            );
        }

        statuses.add(status);
    }

    // Return approved fields only
    return {
        evidenceAvailable: true,

        errorCount: evidence.errorCount,

        httpStatuses: [...statuses].sort(
            (first, second) => first - second
        )
    };
}


/**
 * Merge general and environment evidence
 * using the test case ID.
 */
function mergeEvidence(
    collectedEvidence,
    environmentEvidence
) {
    // Sanitize general evidence first
    const sanitized =
        sanitizeCollectedEvidence(collectedEvidence);

    if (
        !environmentEvidence ||
        !Array.isArray(environmentEvidence.failures)
    ) {
        throw new Error(
            'Invalid environment collector output.'
        );
    }

    if (
        environmentEvidence.failures.length >
        MAX_FAILURES
    ) {
        throw new Error(
            'Environment failure count exceeds approved scope.'
        );
    }

    // Both collectors must contain
    // the same failed test case IDs.
    const approvedIds = new Set(
        sanitized.failures.map(
            failure => failure.testCaseId
        )
    );

    const environmentMap = new Map();

    for (const evidence of environmentEvidence.failures) {
        if (!approvedIds.has(evidence?.testCaseId)) {
            throw new Error(
                'Unexpected environment test case ID.'
            );
        }

        if (environmentMap.has(evidence.testCaseId)) {
            throw new Error(
                'Duplicate environment test case ID.'
            );
        }

        environmentMap.set(
            evidence.testCaseId,
            validateEnvironmentEvidence(evidence)
        );
    }

    const failures = sanitized.failures.map(
        failure => {
            if (!environmentMap.has(failure.testCaseId)) {
                throw new Error(
                    'Missing matching environment result.'
                );
            }

            const environment =
                environmentMap.get(failure.testCaseId);

            return {
                testCaseId: failure.testCaseId,

                module: failure.module,

                status: failure.status,

                durationMs: failure.durationMs,

                failureSignals: failure.failureSignals,

                availableEvidence: failure.availableEvidence,

                environmentEvidence: environment
            };
        }
    );

    // Calculate summary from validated evidence
    return {
        schemaVersion: '1.1.0',

        generatedAt: new Date().toISOString(),

        summary: {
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
                    (
                        failure.environmentEvidence.errorCount
                        ?? 0
                    ),
                0
            )
        },

        failures
    };
}


/**
 * Main evidence collection workflow.
 *
 * Reads the same preserved Allure results
 * directory using both collectors.
 */
function buildAnalysisEvidence(resultsDirectory) {
    const collectedEvidence =
        collectFailureEvidence(resultsDirectory);

    const environmentEvidence =
        collectEnvironmentEvidence(resultsDirectory);

    return mergeEvidence(
        collectedEvidence,
        environmentEvidence
    );
}


// Export reusable service functions
module.exports = {
    validateEnvironmentEvidence,
    mergeEvidence,
    buildAnalysisEvidence
};
