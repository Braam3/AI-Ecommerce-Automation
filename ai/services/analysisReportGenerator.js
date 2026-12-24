
/**
 * AI Analysis Report Generator
 *
 * Generates standalone HTML and JSON reports
 * from the Failure Analyzer service output.
 *
 * Features:
 * - Completed, skipped and failed analysis reports
 * - Failure category distribution
 * - Individual test case analysis
 * - Confidence and investigation priority
 * - Recommended investigation actions
 * - HTML escaping for untrusted AI text
 * - Unique report directory per execution
 *
 * No additional npm dependencies required.
 */

const fs = require('node:fs');
const path = require('node:path');

const {
    randomUUID
} = require('node:crypto');

const {
    ANALYZER_VERSION,
    RESULT_SCHEMA_VERSION
} = require('./failureAnalyzer');

const {
    PROMPT_VERSION,
    RESPONSE_SCHEMA_VERSION,
    FAILURE_CATEGORIES,
    CONFIDENCE_LEVELS,
    INVESTIGATION_PRIORITIES
} = require('../prompts/failureAnalysisPrompt');


// ========================================
// REPORT CONFIGURATION
// ========================================

const REPORT_VERSION = '1.0.0';

const DEFAULT_REPORT_DIRECTORY = path.resolve(
    'reports',
    'ai-analysis'
);

const MAX_REPORT_BYTES = 512 * 1024;

const APPROVED_STATUSES = Object.freeze([
    'COMPLETED',
    'SKIPPED',
    'FAILED'
]);

const SUMMARY_FIELDS = Object.freeze([
    'collectedFailures',
    'failed',
    'broken',
    'withEnvironmentEvidence',
    'totalEnvironmentErrors'
]);


// ========================================
// CONTROLLED REPORT ERROR
// ========================================

class AnalysisReportError extends Error {

    constructor(code, message) {

        super(message);

        this.name = 'AnalysisReportError';

        this.code = code;
    }
}


function rejectResult() {

    throw new AnalysisReportError(

        'INVALID_ANALYSIS_RESULT',

        'Analysis result is invalid for report generation.'
    );
}


// ========================================
// HTML ESCAPING
// ========================================

/**
 * Prevent AI-generated text from being
 * interpreted as executable HTML.
 */
function escapeHtml(value) {

    return String(value ?? '')

        .replace(/&/g, '&amp;')

        .replace(/</g, '&lt;')

        .replace(/>/g, '&gt;')

        .replace(/"/g, '&quot;')

        .replace(/'/g, '&#39;');
}


// ========================================
// VALIDATION HELPERS
// ========================================

function validateExactKeys(value, keys) {

    if (
        !value ||
        typeof value !== 'object' ||
        Object.getPrototypeOf(value) !==
            Object.prototype
    ) {

        rejectResult();
    }

    const actualKeys = Reflect.ownKeys(value);

    if (actualKeys.length !== keys.length) {

        rejectResult();
    }

    for (const key of actualKeys) {

        if (
            typeof key !== 'string' ||
            !keys.includes(key)
        ) {

            rejectResult();
        }

        const descriptor =
            Object.getOwnPropertyDescriptor(
                value,
                key
            );

        if (
            !descriptor.enumerable ||
            !Object.hasOwn(descriptor, 'value')
        ) {

            rejectResult();
        }
    }
}


function validateText(value, maxLength) {

    if (
        typeof value !== 'string' ||
        !value.trim() ||
        value.length > maxLength ||
        /[\u0000-\u001F\u007F]/.test(value)
    ) {

        rejectResult();
    }
}


function validateTextArray(values, maximum) {

    if (
        !Array.isArray(values) ||
        values.length < 1 ||
        values.length > maximum
    ) {

        rejectResult();
    }

    for (const value of values) {

        validateText(value, 299);
    }

    if (
        new Set(values).size !== values.length
    ) {

        rejectResult();
    }
}


function validateEvidenceSummary(summary) {

    validateExactKeys(
        summary,
        SUMMARY_FIELDS
    );

    for (const field of SUMMARY_FIELDS) {

        if (
            !Number.isSafeInteger(summary[field]) ||
            summary[field] < 0
        ) {

            rejectResult();
        }
    }

    if (
        summary.collectedFailures > 35 ||

        summary.failed + summary.broken !==
            summary.collectedFailures ||

        summary.withEnvironmentEvidence >
            summary.collectedFailures ||

        summary.totalEnvironmentErrors <
            summary.withEnvironmentEvidence ||

        summary.totalEnvironmentErrors >
            summary.withEnvironmentEvidence * 1000
    ) {

        rejectResult();
    }
}


// ========================================
// COMPLETED ANALYSIS VALIDATION
// ========================================

function validateCompletedAnalysis(
    analysis,
    evidenceSummary
) {

    validateExactKeys(analysis, [

        'schemaVersion',

        'promptVersion',

        'summary',

        'analyses'
    ]);

    if (
        analysis.schemaVersion !==
            RESPONSE_SCHEMA_VERSION ||

        analysis.promptVersion !==
            PROMPT_VERSION
    ) {

        rejectResult();
    }

    validateExactKeys(analysis.summary, [

        'totalAnalyzed',

        'categoryCounts',

        'overallAssessment'
    ]);

    validateText(
        analysis.summary.overallAssessment,
        999
    );

    validateExactKeys(

        analysis.summary.categoryCounts,

        FAILURE_CATEGORIES
    );

    if (
        !Array.isArray(analysis.analyses) ||

        analysis.analyses.length < 1 ||

        analysis.analyses.length > 35 ||

        analysis.summary.totalAnalyzed !==
            analysis.analyses.length ||

        analysis.analyses.length !==
            evidenceSummary.collectedFailures
    ) {

        rejectResult();
    }

    const seenIds = new Set();

    const computedCounts = Object.fromEntries(

        FAILURE_CATEGORIES.map(
            category => [category, 0]
        )
    );

    for (const entry of analysis.analyses) {

        validateExactKeys(entry, [

            'testCaseId',

            'category',

            'confidence',

            'observations',

            'probableCause',

            'recommendedActions',

            'investigationPriority',

            'limitations'
        ]);

        if (
            typeof entry.testCaseId !== 'string' ||

            !/^TC_[A-Z0-9_]+_\d{3}$/.test(
                entry.testCaseId
            ) ||

            entry.testCaseId.length > 64 ||

            seenIds.has(entry.testCaseId) ||

            !FAILURE_CATEGORIES.includes(
                entry.category
            ) ||

            !CONFIDENCE_LEVELS.includes(
                entry.confidence
            ) ||

            !INVESTIGATION_PRIORITIES.includes(
                entry.investigationPriority
            )
        ) {

            rejectResult();
        }

        seenIds.add(entry.testCaseId);

        computedCounts[entry.category]++;

        validateTextArray(
            entry.observations,
            5
        );

        validateText(
            entry.probableCause,
            499
        );

        validateTextArray(
            entry.recommendedActions,
            5
        );

        validateTextArray(
            entry.limitations,
            3
        );
    }

    for (const category of FAILURE_CATEGORIES) {

        if (
            analysis.summary.categoryCounts[category]
                !== computedCounts[category]
        ) {

            rejectResult();
        }
    }
}


// ========================================
// ANALYZER RESULT VALIDATION
// ========================================

function validateAnalysisResult(result) {

    validateExactKeys(result, [

        'schemaVersion',

        'analyzerVersion',

        'promptVersion',

        'responseSchemaVersion',

        'generatedAt',

        'status',

        'reason',

        'provider',

        'model',

        'durationMs',

        'evidenceSummary',

        'analysis',

        'error'
    ]);

    if (
        result.schemaVersion !==
            RESULT_SCHEMA_VERSION ||

        result.analyzerVersion !==
            ANALYZER_VERSION ||

        result.promptVersion !==
            PROMPT_VERSION ||

        result.responseSchemaVersion !==
            RESPONSE_SCHEMA_VERSION ||

        !APPROVED_STATUSES.includes(
            result.status
        ) ||

        !Number.isSafeInteger(result.durationMs) ||

        result.durationMs < 0
    ) {

        rejectResult();
    }

    if (
        typeof result.generatedAt !== 'string' ||

        !Number.isFinite(
            Date.parse(result.generatedAt)
        ) ||

        new Date(result.generatedAt).toISOString()
            !== result.generatedAt
    ) {

        rejectResult();
    }

    if (
        result.provider !== null &&
        result.provider !== 'gemini'
    ) {

        rejectResult();
    }

    if (
        result.model !== null &&
        result.model !== 'gemini-3.5-flash-lite'
    ) {

        rejectResult();
    }

    if (result.evidenceSummary !== null) {

        validateEvidenceSummary(
            result.evidenceSummary
        );
    }


    // Completed analysis
    if (result.status === 'COMPLETED') {

        if (
            result.reason !== null ||

            result.error !== null ||

            result.provider !== 'gemini' ||

            result.model !==
                'gemini-3.5-flash-lite' ||

            !result.evidenceSummary ||

            !result.analysis
        ) {

            rejectResult();
        }

        validateCompletedAnalysis(

            result.analysis,

            result.evidenceSummary
        );
    }


    // Skipped analysis
    if (result.status === 'SKIPPED') {

        if (
            !['AI_DISABLED', 'NO_FAILURES']
                .includes(result.reason) ||

            result.analysis !== null ||

            result.error !== null ||

            result.provider !== null ||

            result.model !== null
        ) {

            rejectResult();
        }

        if (
            result.reason === 'AI_DISABLED' &&

            (
                result.evidenceSummary !== null ||
                result.durationMs !== 0
            )
        ) {

            rejectResult();
        }

        if (
            result.reason === 'NO_FAILURES' &&

            (
                !result.evidenceSummary ||

                result.evidenceSummary
                    .collectedFailures !== 0
            )
        ) {

            rejectResult();
        }
    }


    // Failed analysis
    if (result.status === 'FAILED') {

        if (
            result.reason !== 'ANALYSIS_ERROR' ||

            result.analysis !== null
        ) {

            rejectResult();
        }

        validateExactKeys(result.error, [

            'code',

            'message'
        ]);

        validateText(result.error.code, 64);

        validateText(result.error.message, 300);

        if (
            !/^[A-Z][A-Z0-9_]+$/.test(
                result.error.code
            )
        ) {

            rejectResult();
        }
    }

    if (
        Buffer.byteLength(
            JSON.stringify(result),
            'utf8'
        ) > MAX_REPORT_BYTES
    ) {

        rejectResult();
    }

    return true;
}


// ========================================
// REPORT SUMMARY
// ========================================

function buildReportSummary(result) {

    validateAnalysisResult(result);

    const analyses =
        result.analysis?.analyses ?? [];

    return {

        status: result.status,

        collectedFailures:
            result.evidenceSummary
                ?.collectedFailures ?? null,

        totalAnalyzed: analyses.length,

        highPriority: analyses.filter(

            entry =>
                entry.investigationPriority === 'HIGH'

        ).length,

        mediumPriority: analyses.filter(

            entry =>
                entry.investigationPriority === 'MEDIUM'

        ).length,

        lowPriority: analyses.filter(

            entry =>
                entry.investigationPriority === 'LOW'

        ).length,

        categoryCounts: Object.fromEntries(

            FAILURE_CATEGORIES.map(category => [

                category,

                result.analysis?.summary
                    .categoryCounts[category] ?? 0
            ])
        )
    };
}


// ========================================
// HTML COMPONENTS
// ========================================

function renderTextList(items) {

    return `

        <ul>

            ${items.map(item => `

                <li>${escapeHtml(item)}</li>

            `).join('')}

        </ul>
    `;
}


function renderAnalysisCard(entry) {

    return `

        <article class="analysis-card">

            <h2>
                ${escapeHtml(entry.testCaseId)}
            </h2>

            <div class="tags">

                <span class="tag">
                    ${escapeHtml(entry.category)}
                </span>

                <span class="tag">
                    ${escapeHtml(entry.confidence)}
                    confidence
                </span>

                <span class="tag priority-${escapeHtml(
                    entry.investigationPriority.toLowerCase()
                )}">
                    ${escapeHtml(entry.investigationPriority)}
                    priority
                </span>

            </div>

            <h3>Observed Evidence</h3>

            ${renderTextList(entry.observations)}

            <h3>Probable Cause</h3>

            <p>
                ${escapeHtml(entry.probableCause)}
            </p>

            <h3>Recommended Actions</h3>

            ${renderTextList(
                entry.recommendedActions
            )}

            <h3>Limitations</h3>

            ${renderTextList(entry.limitations)}

        </article>
    `;
}


function renderCategoryDistribution(summary) {

    return `

        <section class="panel">

            <h2>Failure Category Distribution</h2>

            ${FAILURE_CATEGORIES.map(category => {

                const count =
                    summary.categoryCounts[category];

                const percentage =
                    summary.totalAnalyzed > 0

                        ? Math.round(
                            count /
                            summary.totalAnalyzed *
                            100
                        )

                        : 0;

                return `

                    <div class="category-row">

                        <div class="category-label">

                            <span>
                                ${escapeHtml(category)}
                            </span>

                            <strong>
                                ${count}
                            </strong>

                        </div>

                        <progress
                            max="100"
                            value="${percentage}"
                        ></progress>

                    </div>
                `;

            }).join('')}

        </section>
    `;
}


// ========================================
// STATUS-SPECIFIC REPORT CONTENT
// ========================================

function renderStatusContent(result, summary) {

    if (result.status === 'SKIPPED') {

        const message =
            result.reason === 'AI_DISABLED'

                ? 'AI integration is disabled.'

                : 'No failed or broken tests require AI analysis.';

        return `

            <section class="panel">

                <h2>Analysis Skipped</h2>

                <p>${escapeHtml(message)}</p>

                <p>
                    No AI request was required.
                </p>

            </section>
        `;
    }

    if (result.status === 'FAILED') {

        return `

            <section class="panel">

                <h2>Analysis Unsuccessful</h2>

                <p>
                    Error code:
                    ${escapeHtml(result.error.code)}
                </p>

                <p>
                    ${escapeHtml(result.error.message)}
                </p>

                <p>
                    Review the AI configuration and
                    original execution evidence.
                    Playwright test results remain unchanged.
                </p>

            </section>
        `;
    }

    return `

        <section class="panel">

            <h2>Overall Assessment</h2>

            <p>
                ${escapeHtml(
                    result.analysis.summary
                        .overallAssessment
                )}
            </p>

        </section>

        ${renderCategoryDistribution(summary)}

        <h2>Individual Failure Analysis</h2>

        ${result.analysis.analyses.map(

            entry => renderAnalysisCard(entry)

        ).join('')}
    `;
}


// ========================================
// STANDALONE HTML REPORT
// ========================================

function generateHtmlReport(result) {

    const summary = buildReportSummary(result);

    return `<!DOCTYPE html>

<html lang="en">

<head>

    <meta charset="UTF-8">

    <meta name="viewport"
          content="width=device-width, initial-scale=1">

    <meta http-equiv="Content-Security-Policy"
          content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">

    <title>AI Failure Analysis Report</title>

    <style>

        * {
            box-sizing: border-box;
        }

        body {
            margin: 0;
            background: #0b1220;
            color: #e2e8f0;
            font-family: Arial, sans-serif;
            line-height: 1.65;
            overflow-wrap: anywhere;
        }

        main {
            max-width: 1100px;
            margin: auto;
            padding: 32px 20px;
        }

        header {
            border-bottom: 1px solid #334155;
            padding-bottom: 24px;
            margin-bottom: 24px;
        }

        h1 {
            font-size: 32px;
            line-height: 1.2;
            margin: 12px 0;
        }

        h2 {
            font-size: 21px;
        }

        h3 {
            font-size: 15px;
            color: #93c5fd;
            margin-top: 24px;
        }

        p {
            margin: 8px 0;
        }

        .muted {
            color: #94a3b8;
            font-size: 14px;
        }

        .status {
            display: inline-block;
            padding: 5px 14px;
            border-radius: 6px;
            font-weight: bold;
            margin: 12px 0;
        }

        .status-completed {
            background: #14532d;
            color: #bbf7d0;
        }

        .status-skipped {
            background: #334155;
            color: #e2e8f0;
        }

        .status-failed {
            background: #7f1d1d;
            color: #fecaca;
        }

        .metrics {
            display: grid;
            grid-template-columns:
                repeat(auto-fit, minmax(140px, 1fr));
            gap: 14px;
            margin-bottom: 24px;
        }

        .metric,
        .panel,
        .analysis-card {
            background: #111c2e;
            border: 1px solid #334155;
            border-radius: 12px;
            padding: 22px;
        }

        .metric strong {
            display: block;
            font-size: 30px;
        }

        .panel,
        .analysis-card {
            margin-bottom: 20px;
        }

        .tags {
            display: flex;
            flex-wrap: wrap;
            gap: 8px;
        }

        .tag {
            background: #263449;
            border-radius: 6px;
            padding: 4px 10px;
            font-size: 13px;
        }

        .priority-high {
            background: #78350f;
            color: #fde68a;
        }

        .category-row {
            margin: 14px 0;
        }

        .category-label {
            display: flex;
            justify-content: space-between;
            font-size: 14px;
        }

        progress {
            width: 100%;
            height: 12px;
            accent-color: #60a5fa;
        }

        li {
            margin-bottom: 8px;
        }

        footer {
            color: #94a3b8;
            border-top: 1px solid #334155;
            margin-top: 32px;
            padding-top: 20px;
            font-size: 13px;
        }

        @media (max-width: 600px) {

            main {
                padding: 20px 12px;
            }

            h1 {
                font-size: 26px;
            }

            .panel,
            .analysis-card {
                padding: 16px;
            }
        }

    </style>

</head>

<body>

<main>

    <header>

        <div class="muted">
            AI-ECOMMERCE-AUTOMATION
        </div>

        <h1>AI Failure Analysis Report</h1>

        <span class="status status-${escapeHtml(
            result.status.toLowerCase()
        )}">

            ${escapeHtml(result.status)}

        </span>

        <p class="muted">
            Generated:
            ${escapeHtml(result.generatedAt)}
        </p>

        <p class="muted">
            Provider:
            ${escapeHtml(result.provider ?? 'N/A')}
            |
            Model:
            ${escapeHtml(result.model ?? 'N/A')}
        </p>

        <p class="muted">
            Analysis duration:
            ${result.durationMs} ms
        </p>

    </header>

    <section class="metrics">

        <div class="metric">

            <span class="muted">
                Collected Failures
            </span>

            <strong>
                ${summary.collectedFailures ?? 'N/A'}
            </strong>

        </div>

        <div class="metric">

            <span class="muted">
                Analyzed
            </span>

            <strong>
                ${summary.totalAnalyzed}
            </strong>

        </div>

        <div class="metric">

            <span class="muted">
                High Priority
            </span>

            <strong>
                ${summary.highPriority}
            </strong>

        </div>

        <div class="metric">

            <span class="muted">
                Medium Priority
            </span>

            <strong>
                ${summary.mediumPriority}
            </strong>

        </div>

        <div class="metric">

            <span class="muted">
                Low Priority
            </span>

            <strong>
                ${summary.lowPriority}
            </strong>

        </div>

    </section>

    ${renderStatusContent(result, summary)}

    <footer>

        <p>
            AI-generated recommendations are advisory
            and require human verification.
            They do not establish a confirmed root cause.
        </p>

        <p>
            Original Playwright test results
            remain unchanged.
        </p>

        <p>
            Report version:
            ${REPORT_VERSION}
            |
            Analyzer version:
            ${escapeHtml(result.analyzerVersion)}
            |
            Prompt version:
            ${escapeHtml(result.promptVersion)}
        </p>

    </footer>

</main>

</body>

</html>`;
}


// ========================================
// JSON REPORT GENERATION
// ========================================

function generateJsonReport(result) {

    const summary = buildReportSummary(result);

    return JSON.stringify({

        reportVersion: REPORT_VERSION,

        reportGeneratedAt:
            new Date().toISOString(),

        summary,

        result

    }, null, 2);
}


// ========================================
// SAVE REPORT FILES
// ========================================

/**
 * Each execution receives a unique directory.
 *
 * Existing reports are not overwritten.
 * Partial report files are removed on failure.
 */
function writeAnalysisReports(

    result,

    outputDirectory = DEFAULT_REPORT_DIRECTORY

) {

    if (
        typeof outputDirectory !== 'string' ||
        !outputDirectory.trim()
    ) {

        throw new AnalysisReportError(

            'INVALID_OUTPUT_DIRECTORY',

            'Report output directory is invalid.'
        );
    }

    // Validate and render before writing files
    const html = generateHtmlReport(result);

    const json = generateJsonReport(result);

    const timestamp = new Date()

        .toISOString()

        .replace(/[:.]/g, '-');

    const reportId =

        `analysis-${timestamp}-${randomUUID()}`;

    const rootDirectory = path.resolve(
        outputDirectory
    );

    const reportDirectory = path.join(

        rootDirectory,

        reportId
    );

    const htmlPath = path.join(

        reportDirectory,

        'analysis-report.html'
    );

    const jsonPath = path.join(

        reportDirectory,

        'analysis-report.json'
    );

    let directoryCreated = false;

    try {

        fs.mkdirSync(rootDirectory, {

            recursive: true
        });

        fs.mkdirSync(reportDirectory);

        directoryCreated = true;

        fs.writeFileSync(htmlPath, html, {

            encoding: 'utf8',

            flag: 'wx'
        });

        fs.writeFileSync(jsonPath, json, {

            encoding: 'utf8',

            flag: 'wx'
        });

        return {

            reportId,

            reportDirectory,

            htmlPath,

            jsonPath
        };

    } catch {

        if (directoryCreated) {

            try {

                fs.rmSync(reportDirectory, {

                    recursive: true,

                    force: true
                });

            } catch {

                // Preserve controlled report error.
            }
        }

        throw new AnalysisReportError(

            'REPORT_WRITE_FAILED',

            'Unable to save AI analysis reports.'
        );
    }
}


// ========================================
// MODULE EXPORTS
// ========================================

module.exports = {

    REPORT_VERSION,

    DEFAULT_REPORT_DIRECTORY,

    AnalysisReportError,

    escapeHtml,

    validateAnalysisResult,

    buildReportSummary,

    generateHtmlReport,

    generateJsonReport,

    writeAnalysisReports
};
