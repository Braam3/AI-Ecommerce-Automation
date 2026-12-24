
/**
 * AI Failure Analysis CLI Unit Tests
 *
 * Validates:
 * - CLI configuration and arguments
 * - Help and version commands
 * - Explicit external AI consent
 * - Analyzer and report integration
 * - Exit codes
 * - Safe error handling
 *
 * No real API calls or browser executions.
 */

const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const {
    CLI_VERSION,
    DEFAULT_RESULTS_DIRECTORY,
    DEFAULT_OUTPUT_DIRECTORY,
    EXIT_CODES,
    AiCliError,
    parseCliArguments,
    runCli
} = require('../scripts/runAiAnalysis');

const {
    createAnalysisResult
} = require('../ai/services/failureAnalyzer');


// ========================================
// REUSABLE TEST HELPERS
// ========================================

// Capture CLI logs without printing them
function createMockLogger() {

    const logs = [];
    const errors = [];

    return {

        logs,

        errors,

        log: (...messages) => {

            logs.push(messages.join(' '));
        },

        error: (...messages) => {

            errors.push(messages.join(' '));
        }
    };
}


// Create synthetic skipped analysis result
function createSkippedResult() {

    return createAnalysisResult({

        status: 'SKIPPED',

        reason: 'AI_DISABLED'
    });
}


// Create synthetic failed analysis result
function createFailedResult() {

    return createAnalysisResult({

        status: 'FAILED',

        reason: 'ANALYSIS_ERROR',

        provider: 'gemini',

        model: 'gemini-3.5-flash-lite',

        durationMs: 100,

        error: {

            code: 'REQUEST_TIMEOUT',

            message: 'AI analysis request timed out.'
        }
    });
}


// Create synthetic completed analysis result
function createCompletedResult() {

    return createAnalysisResult({

        status: 'COMPLETED',

        provider: 'gemini',

        model: 'gemini-3.5-flash-lite',

        durationMs: 100,

        evidenceSummary: {

            collectedFailures: 1,

            failed: 1,

            broken: 0,

            withEnvironmentEvidence: 1,

            totalEnvironmentErrors: 1
        },

        analysis: {

            summary: {

                totalAnalyzed: 1
            }
        }
    });
}


// Create mock report metadata
function createMockReport() {

    return {

        reportId: 'synthetic-report',

        reportDirectory: 'synthetic-reports',

        htmlPath: 'synthetic-reports/analysis-report.html',

        jsonPath: 'synthetic-reports/analysis-report.json'
    };
}


// Create isolated CLI dependencies
function createCliOptions(overrides = {}) {

    return {

        args: [],

        env: {

            AI_ENABLED: 'false'
        },

        analyzerFactory: () => ({

            analyzeFailures: async () =>
                createSkippedResult()
        }),

        reportWriter: () =>
            createMockReport(),

        logger: createMockLogger(),

        ...overrides
    };
}


// Verify controlled argument errors
function hasCliError(code) {

    return error => (

        error instanceof AiCliError &&

        error.code === code
    );
}


// ========================================
// CLI CONFIGURATION AND ARGUMENTS
// ========================================

test('TC_AI_CLI_001 | Verify CLI version and exit codes', () => {

    assert.equal(CLI_VERSION, '1.0.0');

    assert.deepEqual(EXIT_CODES, {

        SUCCESS: 0,

        ANALYSIS_FAILED: 1,

        CLI_FAILED: 2
    });
});


test('TC_AI_CLI_002 | Parse default CLI arguments', () => {

    const options = parseCliArguments([]);

    assert.equal(

        options.resultsDirectory,

        DEFAULT_RESULTS_DIRECTORY
    );

    assert.equal(

        options.outputDirectory,

        DEFAULT_OUTPUT_DIRECTORY
    );

    assert.equal(options.allowExternalAi, false);

    assert.equal(options.help, false);

    assert.equal(options.version, false);
});


test('TC_AI_CLI_003 | Parse custom results and output directories', () => {

    const options = parseCliArguments([

        '--results',

        'custom-results',

        '--output',

        'custom-reports'
    ]);

    assert.equal(

        options.resultsDirectory,

        path.resolve('custom-results')
    );

    assert.equal(

        options.outputDirectory,

        path.resolve('custom-reports')
    );
});


test('TC_AI_CLI_004 | Parse explicit external AI consent', () => {

    const options = parseCliArguments([

        '--allow-external-ai'
    ]);

    assert.equal(options.allowExternalAi, true);
});


test('TC_AI_CLI_005 | Parse help and version aliases', () => {

    assert.equal(

        parseCliArguments(['--help']).help,

        true
    );

    assert.equal(

        parseCliArguments(['-h']).help,

        true
    );

    assert.equal(

        parseCliArguments(['--version']).version,

        true
    );

    assert.equal(

        parseCliArguments(['-v']).version,

        true
    );
});


test('TC_AI_CLI_006 | Reject unsupported CLI arguments', () => {

    for (const args of [

        ['--unknown'],

        ['unexpected-value'],

        ['--results'],

        ['--output'],

        ['--allow-external-ai=false']
    ]) {

        assert.throws(

            () => parseCliArguments(args),

            hasCliError('INVALID_ARGUMENTS')
        );
    }
});


test('TC_AI_CLI_007 | Reject empty directory arguments', () => {

    for (const args of [

        ['--results', ''],

        ['--results', '   '],

        ['--output', ''],

        ['--output', '   ']
    ]) {

        assert.throws(

            () => parseCliArguments(args),

            hasCliError('INVALID_ARGUMENTS')
        );
    }
});


// ========================================
// HELP AND VERSION WORKFLOWS
// ========================================

test('TC_AI_CLI_008 | Display help without executing analysis', async () => {

    let analyzerCalls = 0;

    let reportCalls = 0;

    const options = createCliOptions({

        args: ['--help'],

        analyzerFactory: () => {

            analyzerCalls++;
        },

        reportWriter: () => {

            reportCalls++;
        }
    });

    const exitCode = await runCli(options);

    assert.equal(exitCode, EXIT_CODES.SUCCESS);

    assert.equal(analyzerCalls, 0);

    assert.equal(reportCalls, 0);

    assert.ok(

        options.logger.logs.join('\n')
            .includes('--allow-external-ai')
    );
});


test('TC_AI_CLI_009 | Display version without executing analysis', async () => {

    let analyzerCalls = 0;

    let reportCalls = 0;

    const options = createCliOptions({

        args: ['--version'],

        analyzerFactory: () => {

            analyzerCalls++;
        },

        reportWriter: () => {

            reportCalls++;
        }
    });

    const exitCode = await runCli(options);

    assert.equal(exitCode, EXIT_CODES.SUCCESS);

    assert.equal(analyzerCalls, 0);

    assert.equal(reportCalls, 0);

    assert.ok(

        options.logger.logs.join('\n')
            .includes(`AI Analysis CLI version: ${CLI_VERSION}`)
    );
});


// ========================================
// EXTERNAL AI CONSENT
// ========================================

test('TC_AI_CLI_010 | Block enabled AI without external consent', async () => {

    let analyzerCalls = 0;

    let reportCalls = 0;

    const options = createCliOptions({

        env: {

            AI_ENABLED: 'true'
        },

        analyzerFactory: () => {

            analyzerCalls++;
        },

        reportWriter: () => {

            reportCalls++;
        }
    });

    const exitCode = await runCli(options);

    assert.equal(exitCode, EXIT_CODES.CLI_FAILED);

    assert.equal(analyzerCalls, 0);

    assert.equal(reportCalls, 0);

    assert.ok(

        options.logger.errors.join('\n')
            .includes('EXTERNAL_AI_CONSENT_REQUIRED')
    );
});


test('TC_AI_CLI_011 | Allow mocked analysis with explicit consent', async () => {

    let analyzerCalls = 0;

    const options = createCliOptions({

        args: ['--allow-external-ai'],

        env: {

            AI_ENABLED: 'true'
        },

        analyzerFactory: () => ({

            analyzeFailures: async () => {

                analyzerCalls++;

                return createCompletedResult();
            }
        })
    });

    const exitCode = await runCli(options);

    assert.equal(exitCode, EXIT_CODES.SUCCESS);

    assert.equal(analyzerCalls, 1);

    assert.ok(

        options.logger.logs.join('\n')
            .includes('External AI consent: true')
    );
});


test('TC_AI_CLI_012 | Keep AI disabled even when consent is supplied', async () => {

    let capturedEnv;

    const options = createCliOptions({

        args: ['--allow-external-ai'],

        analyzerFactory: ({ env }) => {

            capturedEnv = env;

            return {

                analyzeFailures: async () =>
                    createSkippedResult()
            };
        }
    });

    const exitCode = await runCli(options);

    assert.equal(exitCode, EXIT_CODES.SUCCESS);

    assert.equal(capturedEnv.AI_ENABLED, 'false');

    assert.ok(

        options.logger.logs.join('\n')
            .includes('Status: SKIPPED')
    );
});


// ========================================
// ANALYSIS EXECUTION WORKFLOWS
// ========================================

test('TC_AI_CLI_013 | Generate report for disabled AI workflow', async () => {

    let reportCalls = 0;

    let capturedResult;

    const options = createCliOptions({

        reportWriter: result => {

            reportCalls++;

            capturedResult = result;

            return createMockReport();
        }
    });

    const exitCode = await runCli(options);

    assert.equal(exitCode, EXIT_CODES.SUCCESS);

    assert.equal(reportCalls, 1);

    assert.equal(capturedResult.status, 'SKIPPED');

    assert.equal(capturedResult.reason, 'AI_DISABLED');
});


test('TC_AI_CLI_014 | Return success for completed analysis', async () => {

    const options = createCliOptions({

        args: ['--allow-external-ai'],

        env: {

            AI_ENABLED: 'true'
        },

        analyzerFactory: () => ({

            analyzeFailures: async () =>
                createCompletedResult()
        })
    });

    const exitCode = await runCli(options);

    assert.equal(exitCode, EXIT_CODES.SUCCESS);

    const logs = options.logger.logs.join('\n');

    assert.ok(logs.includes('Status: COMPLETED'));

    assert.ok(logs.includes('Analyzed failures: 1'));
});


test('TC_AI_CLI_015 | Return analysis failure exit code and preserve report', async () => {

    let reportCalls = 0;

    const options = createCliOptions({

        args: ['--allow-external-ai'],

        env: {

            AI_ENABLED: 'true'
        },

        analyzerFactory: () => ({

            analyzeFailures: async () =>
                createFailedResult()
        }),

        reportWriter: result => {

            reportCalls++;

            assert.equal(result.status, 'FAILED');

            return createMockReport();
        }
    });

    const exitCode = await runCli(options);

    assert.equal(

        exitCode,

        EXIT_CODES.ANALYSIS_FAILED
    );

    assert.equal(reportCalls, 1);

    assert.ok(

        options.logger.logs.join('\n')
            .includes('Error code: REQUEST_TIMEOUT')
    );
});


test('TC_AI_CLI_016 | Forward custom directories to dependencies', async () => {

    let capturedResultsDirectory;

    let capturedOutputDirectory;

    const options = createCliOptions({

        args: [

            '--results',

            'custom-results',

            '--output',

            'custom-reports'
        ],

        analyzerFactory: () => ({

            analyzeFailures: async directory => {

                capturedResultsDirectory = directory;

                return createSkippedResult();
            }
        }),

        reportWriter: (result, directory) => {

            capturedOutputDirectory = directory;

            return createMockReport();
        }
    });

    const exitCode = await runCli(options);

    assert.equal(exitCode, EXIT_CODES.SUCCESS);

    assert.equal(

        capturedResultsDirectory,

        path.resolve('custom-results')
    );

    assert.equal(

        capturedOutputDirectory,

        path.resolve('custom-reports')
    );
});


// ========================================
// ERROR HANDLING AND SECURITY
// ========================================

test('TC_AI_CLI_017 | Return CLI failure for invalid arguments', async () => {

    let analyzerCalls = 0;

    const options = createCliOptions({

        args: ['--invalid'],

        analyzerFactory: () => {

            analyzerCalls++;
        }
    });

    const exitCode = await runCli(options);

    assert.equal(exitCode, EXIT_CODES.CLI_FAILED);

    assert.equal(analyzerCalls, 0);

    assert.ok(

        options.logger.errors.join('\n')
            .includes('INVALID_ARGUMENTS')
    );
});


test('TC_AI_CLI_018 | Handle unexpected analyzer failure safely', async () => {

    let reportCalls = 0;

    const options = createCliOptions({

        analyzerFactory: () => ({

            analyzeFailures: async () => {

                throw new Error(

                    'synthetic-private-secret'
                );
            }
        }),

        reportWriter: () => {

            reportCalls++;
        }
    });

    const exitCode = await runCli(options);

    assert.equal(exitCode, EXIT_CODES.CLI_FAILED);

    assert.equal(reportCalls, 0);

    const errors = options.logger.errors.join('\n');

    assert.ok(errors.includes('AI_EXECUTION_FAILED'));

    assert.ok(!errors.includes('synthetic-private-secret'));
});


test('TC_AI_CLI_019 | Handle report generation failure safely', async () => {

    const options = createCliOptions({

        reportWriter: () => {

            throw new Error(

                'synthetic-sensitive-file-error'
            );
        }
    });

    const exitCode = await runCli(options);

    assert.equal(exitCode, EXIT_CODES.CLI_FAILED);

    const errors = options.logger.errors.join('\n');

    assert.ok(errors.includes('AI_EXECUTION_FAILED'));

    assert.ok(

        !errors.includes(
            'synthetic-sensitive-file-error'
        )
    );
});


test('TC_AI_CLI_020 | Exclude environment credentials from CLI logs', async () => {

    const options = createCliOptions({

        env: {

            AI_ENABLED: 'false',

            GEMINI_API_KEY: 'synthetic-private-api-key'
        }
    });

    const exitCode = await runCli(options);

    assert.equal(exitCode, EXIT_CODES.SUCCESS);

    const output = [

        ...options.logger.logs,

        ...options.logger.errors

    ].join('\n');

    assert.ok(

        !output.includes('synthetic-private-api-key')
    );

    assert.ok(

        output.includes('HTML report:')
    );

    assert.ok(

        output.includes('JSON report:')
    );

    assert.ok(

        output.includes(
            'Original Playwright results remain unchanged.'
        )
    );
});
