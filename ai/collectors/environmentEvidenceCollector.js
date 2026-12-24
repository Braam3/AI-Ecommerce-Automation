
/**
 * AI Environment Evidence Collector
 *
 * Collects structured HTTP 5xx evidence from
 * Allure Environment Errors attachments.
 *
 * Raw URLs, messages, timestamps and credentials
 * are never included in the returned evidence.
 */

const fs = require('node:fs');
const path = require('node:path');

const MAX_FILE_SIZE = 1024 * 1024;
const MAX_RESULT_FILES = 1000;
const MAX_ERROR_ENTRIES = 1000;
const MAX_NODES = 10000;

const FAILURE_STATUSES = new Set([
    'failed',
    'broken'
]);


/**
 * Safely read a local JSON file.
 *
 * Reject unsafe names, symbolic links,
 * oversized files and invalid JSON.
 */
function readSafeJson(directory, fileName) {
    if (
        typeof fileName !== 'string' ||
        !/^[a-zA-Z0-9-]+\.json$/.test(fileName)
    ) {
        throw new Error('Unsafe JSON file name.');
    }

    const filePath = path.join(directory, fileName);
    const stats = fs.lstatSync(filePath);

    if (!stats.isFile() || stats.isSymbolicLink()) {
        throw new Error('Invalid evidence file.');
    }

    if (stats.size > MAX_FILE_SIZE) {
        throw new Error('Evidence file exceeds size limit.');
    }

    const realPath = fs.realpathSync(filePath);

    if (path.dirname(realPath) !== directory) {
        throw new Error('Evidence file is outside results directory.');
    }

    try {
        return JSON.parse(
            fs.readFileSync(realPath, 'utf8')
        );
    } catch {
        throw new Error('Invalid evidence JSON.');
    }
}


/**
 * Locate Environment Errors attachments
 * in the result and nested execution steps.
 */
function findEnvironmentAttachments(result) {
    const attachments = [];
    const pending = [result];

    let visited = 0;

    while (pending.length > 0) {
        const node = pending.pop();

        visited++;

        if (visited > MAX_NODES) {
            throw new Error('Evidence structure exceeds limit.');
        }

        if (!node || typeof node !== 'object') {
            continue;
        }

        if (Array.isArray(node.attachments)) {
            for (const attachment of node.attachments) {
                if (attachment?.name === 'Environment Errors') {
                    attachments.push(attachment);
                }
            }
        }

        if (Array.isArray(node.steps)) {
            for (const step of node.steps) {
                pending.push(step);
            }
        }
    }

    return attachments;
}


/**
 * Extract numeric HTTP server error statuses.
 */
function extractHttpStatuses(errors) {
    if (
        !Array.isArray(errors) ||
        errors.length === 0 ||
        errors.length > MAX_ERROR_ENTRIES
    ) {
        throw new Error('Invalid environment error collection.');
    }

    const statuses = [];

    for (const error of errors) {
        if (
            !Number.isInteger(error?.status) ||
            error.status < 500 ||
            error.status > 599
        ) {
            throw new Error('Invalid environment HTTP status.');
        }

        statuses.push(error.status);
    }

    return {
        errorCount: statuses.length,

        httpStatuses: [...new Set(statuses)].sort(
            (first, second) => first - second
        )
    };
}


/**
 * Collect structured environment evidence
 * for failed and broken test results.
 */
function collectEnvironmentEvidence(resultsDirectory) {
    if (
        typeof resultsDirectory !== 'string' ||
        !resultsDirectory.trim()
    ) {
        throw new Error('Invalid results directory.');
    }

    const directory = fs.realpathSync(
        path.resolve(resultsDirectory)
    );

    if (!fs.statSync(directory).isDirectory()) {
        throw new Error('Invalid results directory.');
    }

    const resultFiles = fs.readdirSync(directory)
        .filter(name => name.endsWith('-result.json'))
        .sort();

    if (
        resultFiles.length === 0 ||
        resultFiles.length > MAX_RESULT_FILES
    ) {
        throw new Error('Invalid result file count.');
    }

    const failures = [];
    const seenIds = new Set();

    for (const fileName of resultFiles) {
        const result = readSafeJson(directory, fileName);

        if (
            !result ||
            typeof result.name !== 'string'
        ) {
            throw new Error('Invalid Allure result.');
        }

        if (!FAILURE_STATUSES.has(result.status)) {
            continue;
        }

        const match = result.name.match(
            /^(TC_[A-Z0-9_]+_\d{3})(?:\s*\||$)/
        );

        if (!match) {
            throw new Error('Invalid failed test case ID.');
        }

        const testCaseId = match[1];

        if (seenIds.has(testCaseId)) {
            throw new Error('Duplicate failed test case ID.');
        }

        seenIds.add(testCaseId);

        const attachments =
            findEnvironmentAttachments(result);

        // Missing evidence does not prove
        // that no environment errors occurred.
        if (attachments.length === 0) {
            failures.push({
                testCaseId,
                evidenceAvailable: false,
                errorCount: null,
                httpStatuses: []
            });

            continue;
        }

        const sources = new Set();
        const statuses = new Set();

        let errorCount = 0;

        for (const attachment of attachments) {
            if (
                attachment.type !== 'application/json' ||
                typeof attachment.source !== 'string' ||
                !/^[a-zA-Z0-9-]+-attachment\.json$/.test(
                    attachment.source
                )
            ) {
                throw new Error('Invalid environment attachment.');
            }

            // Avoid counting the same attachment twice
            if (sources.has(attachment.source)) {
                continue;
            }

            sources.add(attachment.source);

            const errors = readSafeJson(
                directory,
                attachment.source
            );

            const evidence = extractHttpStatuses(errors);

            errorCount += evidence.errorCount;

            if (errorCount > MAX_ERROR_ENTRIES) {
                throw new Error('Environment error count exceeds limit.');
            }

            for (const status of evidence.httpStatuses) {
                statuses.add(status);
            }
        }

        failures.push({
            testCaseId,
            evidenceAvailable: true,
            errorCount,

            httpStatuses: [...statuses].sort(
                (first, second) => first - second
            )
        });
    }

    failures.sort((first, second) =>
        first.testCaseId.localeCompare(second.testCaseId)
    );

    return {
        schemaVersion: '1.0.0',

        summary: {
            totalFailedResults: failures.length,

            withEnvironmentEvidence: failures.filter(
                failure => failure.evidenceAvailable
            ).length,

            totalEnvironmentErrors: failures.reduce(
                (total, failure) =>
                    total + (failure.errorCount ?? 0),
                0
            )
        },

        failures
    };
}


// Export reusable collector functions
module.exports = {
    readSafeJson,
    findEnvironmentAttachments,
    extractHttpStatuses,
    collectEnvironmentEvidence
};
