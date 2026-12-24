
/**
 * AI Evidence Collector
 *
 * Purpose:
 * Collect selected failure evidence from Allure results.
 *
 * Important:
 * This component does not communicate with an AI API.
 * Raw evidence must not be sent to an external service.
 */

const fs = require('node:fs');
const path = require('node:path');

// Supported failure statuses
const FAILURE_STATUSES = new Set([
    'failed',
    'broken'
]);

/**
 * Extract test case ID from the Allure test name.
 */
function extractTestCaseId(testName) {
    const match = String(testName || '').match(
        /^TC_[A-Z0-9_]+/
    );

    return match ? match[0] : 'UNKNOWN_TC';
}

/**
 * Extract a specific Allure label.
 */
function getLabel(labels, labelName) {
    if (!Array.isArray(labels)) {
        return null;
    }

    const label = labels.find(
        (item) => item.name === labelName
    );

    return label?.value ?? null;
}

/**
 * Collect attachment metadata from tests and nested steps.
 *
 * Attachment contents are intentionally not read.
 */
function collectAttachmentMetadata(result) {
    const attachments = [];

    function visit(node) {
        if (!node || typeof node !== 'object') {
            return;
        }

        if (Array.isArray(node.attachments)) {
            for (const attachment of node.attachments) {
                attachments.push({
                    name: attachment.name || 'Unknown',
                    type: attachment.type || 'Unknown'
                });
            }
        }

        if (Array.isArray(node.steps)) {
            for (const step of node.steps) {
                visit(step);
            }
        }
    }

    visit(result);

    return attachments;
}

/**
 * Calculate execution duration in milliseconds.
 */
function calculateDuration(result) {
    if (
        Number.isFinite(result.start) &&
        Number.isFinite(result.stop) &&
        result.stop >= result.start
    ) {
        return result.stop - result.start;
    }

    return null;
}

/**
 * Convert a failed Allure result into an evidence object.
 */
function buildFailureEvidence(result) {
    return {
        testCaseId: extractTestCaseId(result.name),

        testName: result.name || 'Unknown test',

        status: result.status,

        durationMs: calculateDuration(result),

        metadata: {
            epic: getLabel(result.labels, 'epic'),
            feature: getLabel(result.labels, 'feature'),
            story: getLabel(result.labels, 'story'),
            severity: getLabel(result.labels, 'severity')
        },

        failure: {
            message: result.statusDetails?.message || '',
            trace: result.statusDetails?.trace || ''
        },

        attachments: collectAttachmentMetadata(result)
    };
}

/**
 * Read Allure results and collect failed test evidence.
 */
function collectFailureEvidence(resultsDirectory) {
    if (
        typeof resultsDirectory !== 'string' ||
        !resultsDirectory.trim()
    ) {
        throw new Error(
            'A valid Allure results directory is required.'
        );
    }

    const resolvedDirectory = path.resolve(
        resultsDirectory
    );

    if (
        !fs.existsSync(resolvedDirectory) ||
        !fs.statSync(resolvedDirectory).isDirectory()
    ) {
        throw new Error(
            'Allure results directory does not exist.'
        );
    }

    // Select regular Allure result JSON files only
    const resultFiles = fs
        .readdirSync(resolvedDirectory, {
            withFileTypes: true
        })
        .filter(
            (entry) =>
                entry.isFile() &&
                entry.name.endsWith('-result.json')
        )
        .map((entry) => entry.name)
        .sort();

    if (resultFiles.length === 0) {
        throw new Error(
            'No Allure result JSON files found.'
        );
    }

    const failures = [];
    const statusCounts = {
        passed: 0,
        failed: 0,
        broken: 0,
        skipped: 0,
        unknown: 0
    };

    // Process each result file
    for (const fileName of resultFiles) {
        const filePath = path.join(
            resolvedDirectory,
            fileName
        );

        let result;

        try {
            result = JSON.parse(
                fs.readFileSync(filePath, 'utf8')
            );
        } catch {
            throw new Error(
                `Invalid Allure result JSON: ${fileName}`
            );
        }

        if (
            !result ||
            typeof result !== 'object' ||
            Array.isArray(result) ||
            typeof result.name !== 'string'
        ) {
            throw new Error(
                `Invalid Allure result structure: ${fileName}`
            );
        }

        const status = Object.hasOwn(
            statusCounts,
            result.status
        )
            ? result.status
            : 'unknown';

        statusCounts[status]++;

        // Collect only failed and broken test evidence
        if (FAILURE_STATUSES.has(status)) {
            failures.push(
                buildFailureEvidence(result)
            );
        }
    }

    // Keep failure ordering predictable
    failures.sort((first, second) =>
        first.testCaseId.localeCompare(
            second.testCaseId
        )
    );

    return {
        schemaVersion: '1.0.0',

        collectedAt: new Date().toISOString(),

        summary: {
            totalResults: resultFiles.length,
            ...statusCounts,
            collectedFailures: failures.length
        },

        failures
    };
}

// Export reusable collector functions
module.exports = {
    extractTestCaseId,
    getLabel,
    collectAttachmentMetadata,
    calculateDuration,
    buildFailureEvidence,
    collectFailureEvidence
};
