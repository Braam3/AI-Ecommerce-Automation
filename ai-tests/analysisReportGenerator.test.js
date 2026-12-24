
/**
 * AI Analysis Report Generator Unit Tests
 *
 * Validates:
 * - Analyzer result validation
 * - Completed, skipped and failed reports
 * - Report summary calculations
 * - HTML escaping and security controls
 * - JSON report generation
 * - File creation and unique report directories
 * - Controlled file system errors
 *
 * No actual Gemini API requests are performed.
 */

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const {
    REPORT_VERSION,
    DEFAULT_REPORT_DIRECTORY,
    AnalysisReportError,
    escapeHtml,
    validateAnalysisResult,
    buildReportSummary,
    generateHtmlReport,
    generateJsonReport,
    writeAnalysisReports
} = require('../ai/services/analysisReportGenerator');

const {
    createAnalysisResult
} = require('../ai/services/failureAnalyzer');

const {
    PROMPT_VERSION,
    RESPONSE_SCHEMA_VERSION,
    FAILURE_CATEGORIES
} = require('../ai/prompts/failureAnalysisPrompt');


// ========================================
// REUSABLE SYNTHETIC TEST DATA
// ========================================

function createEvidenceSummary(count = 1) {

    return {
        collectedFailures: count,
        failed: count,
        broken: 0,
        withEnvironmentEvidence: count,
        totalEnvironmentErrors: count
    };
}


function createAnalysisEntry(
    testCaseId = 'TC_LOGIN_001',
    category = 'ENVIRONMENT',
    priority = 'HIGH'
) {

    return {
        testCaseId,
        category,
        confidence: 'MEDIUM',

        observations: [
            'Structured evidence contains HTTP 503.'
        ],

        probableCause:
            'Service unavailability may have contributed to the failure.',

        recommendedActions: [
            'Review application service health.',
            'Inspect original execution evidence.'
        ],

        investigationPriority: priority,

        limitations: [
            'The exact root cause is not confirmed.'
        ]
    };
}


function createCompletedResult(
    entries = [createAnalysisEntry()]
) {

    const categoryCounts = Object.fromEntries(

        FAILURE_CATEGORIES.map(
            category => [category, 0]
        )
    );

    for (const entry of entries) {

        categoryCounts[entry.category]++;
    }

    return createAnalysisResult({

        status: 'COMPLETED',

        provider: 'gemini',

        model: 'gemini-3.5-flash-lite',

        durationMs: 1500,

        evidenceSummary:
            createEvidenceSummary(entries.length),

        analysis: {

            schemaVersion:
                RESPONSE_SCHEMA_VERSION,

            promptVersion:
                PROMPT_VERSION,

            summary: {

                totalAnalyzed: entries.length,

                categoryCounts,

                overallAssessment:
                    'Collected failures require investigation.'
            },

            analyses: entries
        }
    });
}


function createDisabledResult() {

    return createAnalysisResult({

        status: 'SKIPPED',

        reason: 'AI_DISABLED'
    });
}


function createNoFailuresResult() {

    return createAnalysisResult({

        status: 'SKIPPED',

        reason: 'NO_FAILURES',

        durationMs: 10,

        evidenceSummary:
            createEvidenceSummary(0)
    });
}


function createFailedResult() {

    return createAnalysisResult({

        status: 'FAILED',

        reason: 'ANALYSIS_ERROR',

        provider: 'gemini',

        model: 'gemini-3.5-flash-lite',

        durationMs: 1000,

        evidenceSummary:
            createEvidenceSummary(),

        error: {

            code: 'REQUEST_TIMEOUT',

            message:
                'AI analysis request timed out.'
        }
    });
}


// Create isolated temporary test directory
function createTempDirectory(t) {

    const directory = fs.mkdtempSync(

        path.join(
            os.tmpdir(),
            'ai-report-test-'
        )
    );

    t.after(() => {

        fs.rmSync(directory, {

            recursive: true,

            force: true
        });
    });

    return directory;
}


// Verify controlled report errors
function hasReportError(code) {

    return error => (

        error instanceof AnalysisReportError &&

        error.code === code
    );
}


// ========================================
// REPORT CONFIGURATION
// ========================================

test('TC_AI_RPT_001 | Verify report version and default directory', () => {

    assert.equal(REPORT_VERSION, '1.0.0');

    assert.equal(

        DEFAULT_REPORT_DIRECTORY,

        path.resolve('reports', 'ai-analysis')
    );
});


// ========================================
// HTML ESCAPING
// ========================================

test('TC_AI_RPT_002 | Escape HTML special characters', () => {

    assert.equal(

        escapeHtml(`&<>"'`),

        '&amp;&lt;&gt;&quot;&#39;'
    );
});


test('TC_AI_RPT_003 | Handle null and numeric HTML values', () => {

    assert.equal(escapeHtml(null), '');

    assert.equal(escapeHtml(undefined), '');

    assert.equal(escapeHtml(503), '503');

    assert.equal(
        escapeHtml('Normal text'),
        'Normal text'
    );
});


// ========================================
// ANALYSIS RESULT VALIDATION
// ========================================

test('TC_AI_RPT_004 | Accept completed analysis result', () => {

    assert.equal(

        validateAnalysisResult(
            createCompletedResult()
        ),

        true
    );
});


test('TC_AI_RPT_005 | Accept disabled AI result', () => {

    assert.equal(

        validateAnalysisResult(
            createDisabledResult()
        ),

        true
    );
});


test('TC_AI_RPT_006 | Accept zero failure result', () => {

    assert.equal(

        validateAnalysisResult(
            createNoFailuresResult()
        ),

        true
    );
});


test('TC_AI_RPT_007 | Accept failed analysis result', () => {

    assert.equal(

        validateAnalysisResult(
            createFailedResult()
        ),

        true
    );
});


test('TC_AI_RPT_008 | Reject invalid result objects', () => {

    for (const result of [
        null,
        undefined,
        [],
        {},
        'invalid',
        123
    ]) {

        assert.throws(

            () => validateAnalysisResult(result),

            hasReportError(
                'INVALID_ANALYSIS_RESULT'
            )
        );
    }
});


test('TC_AI_RPT_009 | Reject invalid result versions', () => {

    for (const field of [

        'schemaVersion',

        'analyzerVersion',

        'promptVersion',

        'responseSchemaVersion'
    ]) {

        const result = createCompletedResult();

        result[field] = 'invalid';

        assert.throws(

            () => validateAnalysisResult(result),

            hasReportError(
                'INVALID_ANALYSIS_RESULT'
            )
        );
    }
});


test('TC_AI_RPT_010 | Reject invalid result metadata', () => {

    const invalidFields = [

        { status: 'UNKNOWN' },

        { generatedAt: 'invalid-date' },

        { durationMs: -1 },

        { durationMs: 1.5 },

        { provider: 'unknown' },

        { model: 'unknown-model' }
    ];

    for (const fields of invalidFields) {

        const result = {

            ...createCompletedResult(),

            ...fields
        };

        assert.throws(

            () => validateAnalysisResult(result),

            hasReportError(
                'INVALID_ANALYSIS_RESULT'
            )
        );
    }
});


test('TC_AI_RPT_011 | Reject unexpected sensitive result fields', () => {

    const result = {

        ...createCompletedResult(),

        apiKey: 'synthetic-private-key'
    };

    assert.throws(

        () => validateAnalysisResult(result),

        error => (

            hasReportError(
                'INVALID_ANALYSIS_RESULT'
            )(error) &&

            !error.message.includes(
                'synthetic-private-key'
            )
        )
    );
});


test('TC_AI_RPT_012 | Reject inconsistent evidence summary', () => {

    const result = createCompletedResult();

    result.evidenceSummary.failed = 99;

    assert.throws(

        () => validateAnalysisResult(result),

        hasReportError(
            'INVALID_ANALYSIS_RESULT'
        )
    );
});


test('TC_AI_RPT_013 | Reject inconsistent completed analysis', () => {

    const result = createCompletedResult();

    result.analysis.summary.totalAnalyzed = 99;

    assert.throws(

        () => validateAnalysisResult(result),

        hasReportError(
            'INVALID_ANALYSIS_RESULT'
        )
    );
});


test('TC_AI_RPT_014 | Reject inconsistent category counts', () => {

    const result = createCompletedResult();

    result.analysis.summary
        .categoryCounts.ENVIRONMENT = 99;

    assert.throws(

        () => validateAnalysisResult(result),

        hasReportError(
            'INVALID_ANALYSIS_RESULT'
        )
    );
});


test('TC_AI_RPT_015 | Reject duplicate test case IDs', () => {

    const result = createCompletedResult([

        createAnalysisEntry(),

        createAnalysisEntry()
    ]);

    assert.throws(

        () => validateAnalysisResult(result),

        hasReportError(
            'INVALID_ANALYSIS_RESULT'
        )
    );
});


test('TC_AI_RPT_016 | Reject invalid analysis entry metadata', () => {

    const invalidFields = [

        { testCaseId: 'INVALID_ID' },

        { category: 'UNKNOWN_CATEGORY' },

        { confidence: 'CERTAIN' },

        { investigationPriority: 'URGENT' }
    ];

    for (const fields of invalidFields) {

        const result = createCompletedResult();

        Object.assign(

            result.analysis.analyses[0],

            fields
        );

        assert.throws(

            () => validateAnalysisResult(result),

            hasReportError(
                'INVALID_ANALYSIS_RESULT'
            )
        );
    }
});


test('TC_AI_RPT_017 | Reject invalid analysis text', () => {

    const invalidFields = [

        { observations: [] },

        { probableCause: '' },

        { probableCause: 'A'.repeat(500) },

        { recommendedActions: [''] },

        { limitations: ['Invalid\ntext'] }
    ];

    for (const fields of invalidFields) {

        const result = createCompletedResult();

        Object.assign(

            result.analysis.analyses[0],

            fields
        );

        assert.throws(

            () => validateAnalysisResult(result),

            hasReportError(
                'INVALID_ANALYSIS_RESULT'
            )
        );
    }
});


test('TC_AI_RPT_018 | Reject inconsistent skipped result', () => {

    const result = createDisabledResult();

    result.durationMs = 100;

    assert.throws(

        () => validateAnalysisResult(result),

        hasReportError(
            'INVALID_ANALYSIS_RESULT'
        )
    );
});


test('TC_AI_RPT_019 | Reject zero failure result with collected failures', () => {

    const result = createNoFailuresResult();

    result.evidenceSummary =
        createEvidenceSummary(1);

    assert.throws(

        () => validateAnalysisResult(result),

        hasReportError(
            'INVALID_ANALYSIS_RESULT'
        )
    );
});


test('TC_AI_RPT_020 | Reject invalid failed analysis error', () => {

    const result = createFailedResult();

    result.error.code = 'invalid error code';

    assert.throws(

        () => validateAnalysisResult(result),

        hasReportError(
            'INVALID_ANALYSIS_RESULT'
        )
    );
});


// ========================================
// REPORT SUMMARY TESTS
// ========================================

test('TC_AI_RPT_021 | Calculate completed report summary', () => {

    const summary = buildReportSummary(

        createCompletedResult()
    );

    assert.equal(summary.status, 'COMPLETED');

    assert.equal(summary.collectedFailures, 1);

    assert.equal(summary.totalAnalyzed, 1);

    assert.equal(summary.highPriority, 1);

    assert.equal(summary.mediumPriority, 0);

    assert.equal(summary.lowPriority, 0);

    assert.equal(

        summary.categoryCounts.ENVIRONMENT,

        1
    );
});


test('TC_AI_RPT_022 | Calculate multiple categories and priorities', () => {

    const result = createCompletedResult([

        createAnalysisEntry(
            'TC_LOGIN_001',
            'ENVIRONMENT',
            'HIGH'
        ),

        createAnalysisEntry(
            'TC_LOGIN_002',
            'TIMEOUT',
            'MEDIUM'
        ),

        createAnalysisEntry(
            'TC_LOGIN_003',
            'ASSERTION',
            'LOW'
        )
    ]);

    const summary = buildReportSummary(result);

    assert.equal(summary.totalAnalyzed, 3);

    assert.equal(summary.highPriority, 1);

    assert.equal(summary.mediumPriority, 1);

    assert.equal(summary.lowPriority, 1);

    assert.equal(
        summary.categoryCounts.ENVIRONMENT,
        1
    );

    assert.equal(
        summary.categoryCounts.TIMEOUT,
        1
    );

    assert.equal(
        summary.categoryCounts.ASSERTION,
        1
    );
});


test('TC_AI_RPT_023 | Calculate skipped report summary', () => {

    const summary = buildReportSummary(

        createDisabledResult()
    );

    assert.equal(summary.status, 'SKIPPED');

    assert.equal(summary.collectedFailures, null);

    assert.equal(summary.totalAnalyzed, 0);

    assert.equal(summary.highPriority, 0);

    assert.ok(

        Object.values(summary.categoryCounts)
            .every(count => count === 0)
    );
});


test('TC_AI_RPT_024 | Preserve collected failure count after AI failure', () => {

    const summary = buildReportSummary(

        createFailedResult()
    );

    assert.equal(summary.status, 'FAILED');

    assert.equal(summary.collectedFailures, 1);

    assert.equal(summary.totalAnalyzed, 0);
});


// ========================================
// HTML REPORT GENERATION
// ========================================

test('TC_AI_RPT_025 | Generate completed HTML report', () => {

    const html = generateHtmlReport(

        createCompletedResult()
    );

    for (const text of [

        '<!DOCTYPE html>',

        'AI Failure Analysis Report',

        'COMPLETED',

        'TC_LOGIN_001',

        'Observed Evidence',

        'Probable Cause',

        'Recommended Actions',

        'Limitations',

        'Failure Category Distribution',

        'HTTP 503'
    ]) {

        assert.ok(

            html.includes(text),

            `Missing expected report content: ${text}`
        );
    }
});


test('TC_AI_RPT_026 | Generate disabled AI HTML report', () => {

    const html = generateHtmlReport(

        createDisabledResult()
    );

    assert.ok(html.includes('SKIPPED'));

    assert.ok(
        html.includes('AI integration is disabled.')
    );

    assert.ok(
        html.includes('No AI request was required.')
    );

    assert.ok(
        !html.includes('Individual Failure Analysis')
    );
});


test('TC_AI_RPT_027 | Generate zero failure HTML report', () => {

    const html = generateHtmlReport(

        createNoFailuresResult()
    );

    assert.ok(html.includes('SKIPPED'));

    assert.ok(

        html.includes(
            'No failed or broken tests require AI analysis.'
        )
    );
});


test('TC_AI_RPT_028 | Generate failed analysis HTML report', () => {

    const html = generateHtmlReport(

        createFailedResult()
    );

    assert.ok(html.includes('FAILED'));

    assert.ok(html.includes('REQUEST_TIMEOUT'));

    assert.ok(
        html.includes('AI analysis request timed out.')
    );

    assert.ok(
        !html.includes('Individual Failure Analysis')
    );
});


test('TC_AI_RPT_029 | Escape executable HTML in AI-generated text', () => {

    const result = createCompletedResult();

    result.analysis.analyses[0].observations = [

        '<script>alert("synthetic")</script>',

        '<img src=x onerror=alert(1)>'
    ];

    const html = generateHtmlReport(result);

    assert.ok(!html.includes('<script>'));

    assert.ok(!html.includes('<img src=x'));

    assert.ok(
        html.includes('&lt;script&gt;')
    );

    assert.ok(
        html.includes('&lt;img src=x')
    );
});


test('TC_AI_RPT_030 | Include offline report security controls', () => {

    const html = generateHtmlReport(

        createCompletedResult()
    );

    assert.ok(

        html.includes(
            'Content-Security-Policy'
        )
    );

    assert.ok(

        html.includes(
            "default-src 'none'"
        )
    );

    assert.ok(!html.includes('<script'));

    assert.ok(!html.includes('<iframe'));

    assert.ok(!html.includes('<link'));
});


test('TC_AI_RPT_031 | Include AI advisory disclaimer', () => {

    const html = generateHtmlReport(

        createCompletedResult()
    );

    assert.ok(

        html.includes(
            'AI-generated recommendations are advisory'
        )
    );

    assert.ok(

        html.includes(
            'require human verification'
        )
    );

    assert.ok(

        html.includes(
            'They do not establish a confirmed root cause.'
        )
    );
});


// ========================================
// JSON REPORT GENERATION
// ========================================

test('TC_AI_RPT_032 | Generate valid JSON report', () => {

    const result = createCompletedResult();

    const report = JSON.parse(

        generateJsonReport(result)
    );

    assert.equal(

        report.reportVersion,

        REPORT_VERSION
    );

    assert.ok(

        Number.isFinite(
            Date.parse(report.reportGeneratedAt)
        )
    );

    assert.deepEqual(

        report.summary,

        buildReportSummary(result)
    );

    assert.deepEqual(report.result, result);
});


test('TC_AI_RPT_033 | Preserve original result during report generation', () => {

    const result = createCompletedResult();

    const original = structuredClone(result);

    generateHtmlReport(result);

    generateJsonReport(result);

    assert.deepEqual(result, original);
});


// ========================================
// REPORT FILE SYSTEM TESTS
// ========================================

test('TC_AI_RPT_034 | Write HTML and JSON report files', t => {

    const directory = createTempDirectory(t);

    const result = createCompletedResult();

    const report = writeAnalysisReports(

        result,

        directory
    );

    assert.ok(fs.existsSync(report.htmlPath));

    assert.ok(fs.existsSync(report.jsonPath));

    assert.equal(

        path.dirname(report.reportDirectory),

        directory
    );

    assert.equal(

        path.basename(report.htmlPath),

        'analysis-report.html'
    );

    assert.equal(

        path.basename(report.jsonPath),

        'analysis-report.json'
    );

    assert.ok(

        fs.readFileSync(report.htmlPath, 'utf8')
            .includes('TC_LOGIN_001')
    );

    const json = JSON.parse(

        fs.readFileSync(report.jsonPath, 'utf8')
    );

    assert.deepEqual(json.result, result);
});


test('TC_AI_RPT_035 | Generate unique report directories without overwriting', t => {

    const directory = createTempDirectory(t);

    const first = writeAnalysisReports(

        createCompletedResult(),

        directory
    );

    const originalHtml = fs.readFileSync(

        first.htmlPath,

        'utf8'
    );

    const second = writeAnalysisReports(

        createDisabledResult(),

        directory
    );

    assert.notEqual(

        first.reportId,

        second.reportId
    );

    assert.notEqual(

        first.reportDirectory,

        second.reportDirectory
    );

    assert.equal(

        fs.readFileSync(first.htmlPath, 'utf8'),

        originalHtml
    );

    assert.ok(fs.existsSync(second.htmlPath));

    assert.ok(fs.existsSync(second.jsonPath));
});


test('TC_AI_RPT_036 | Create nested report output directory', t => {

    const directory = createTempDirectory(t);

    const outputDirectory = path.join(

        directory,

        'nested',

        'reports'
    );

    const report = writeAnalysisReports(

        createDisabledResult(),

        outputDirectory
    );

    assert.ok(fs.existsSync(report.htmlPath));

    assert.ok(fs.existsSync(report.jsonPath));
});


test('TC_AI_RPT_037 | Reject invalid report output directory', () => {

    for (const directory of [
        null,
        '',
        '   ',
        123,
        []
    ]) {

        assert.throws(

            () => writeAnalysisReports(

                createDisabledResult(),

                directory
            ),

            hasReportError(
                'INVALID_OUTPUT_DIRECTORY'
            )
        );
    }
});


test('TC_AI_RPT_038 | Avoid writing files for invalid analysis result', t => {

    const directory = createTempDirectory(t);

    assert.throws(

        () => writeAnalysisReports(

            {},

            directory
        ),

        hasReportError(
            'INVALID_ANALYSIS_RESULT'
        )
    );

    assert.deepEqual(

        fs.readdirSync(directory),

        []
    );
});


test('TC_AI_RPT_039 | Handle report file system failure safely', t => {

    const directory = createTempDirectory(t);

    const blockedPath = path.join(

        directory,

        'existing-file.txt'
    );

    fs.writeFileSync(

        blockedPath,

        'Original file content',

        'utf8'
    );

    assert.throws(

        () => writeAnalysisReports(

            createDisabledResult(),

            blockedPath
        ),

        hasReportError(
            'REPORT_WRITE_FAILED'
        )
    );

    assert.equal(

        fs.readFileSync(blockedPath, 'utf8'),

        'Original file content'
    );
});


test('TC_AI_RPT_040 | Save all supported analysis report statuses', t => {

    const directory = createTempDirectory(t);

    const results = [

        createCompletedResult(),

        createDisabledResult(),

        createNoFailuresResult(),

        createFailedResult()
    ];

    for (const result of results) {

        const report = writeAnalysisReports(

            result,

            directory
        );

        const json = JSON.parse(

            fs.readFileSync(
                report.jsonPath,
                'utf8'
            )
        );

        assert.equal(

            json.result.status,

            result.status
        );

        assert.equal(

            json.result.reason,

            result.reason
        );

        assert.ok(

            fs.statSync(report.htmlPath).size > 0
        );
    }

    assert.equal(

        fs.readdirSync(directory).length,

        results.length
    );
});
