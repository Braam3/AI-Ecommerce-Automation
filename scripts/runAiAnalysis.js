
/**
 * AI Failure Analysis CLI
 *
 * Responsibilities:
 * - Load environment configuration
 * - Parse command-line arguments
 * - Require explicit consent for external AI analysis
 * - Execute the Failure Analyzer service
 * - Generate HTML and JSON reports
 * - Display execution summary
 * - Return appropriate process exit codes
 *
 * Playwright test results remain unchanged.
 */

const path = require('node:path');

const {
    parseArgs
} = require('node:util');

const {
    createFailureAnalyzer
} = require('../ai/services/failureAnalyzer');

const {
    writeAnalysisReports
} = require('../ai/services/analysisReportGenerator');


// ========================================
// CLI CONFIGURATION
// ========================================

const PROJECT_ROOT = path.resolve(__dirname, '..');

const CLI_VERSION = '1.0.0';

const DEFAULT_RESULTS_DIRECTORY = path.join(
    PROJECT_ROOT,
    'allure-results'
);

const DEFAULT_OUTPUT_DIRECTORY = path.join(
    PROJECT_ROOT,
    'reports',
    'ai-analysis'
);

const EXIT_CODES = Object.freeze({

    SUCCESS: 0,

    ANALYSIS_FAILED: 1,

    CLI_FAILED: 2
});


// ========================================
// CONTROLLED CLI ERROR
// ========================================

class AiCliError extends Error {

    constructor(code, message) {

        super(message);

        this.name = 'AiCliError';

        this.code = code;
    }
}


// ========================================
// LOAD ENVIRONMENT CONFIGURATION
// ========================================

function loadEnvironment() {

    require('dotenv').config({

        path: path.join(
            PROJECT_ROOT,
            '.env'
        ),

        quiet: true
    });
}


// ========================================
// COMMAND-LINE ARGUMENTS
// ========================================

function parseCliArguments(args = []) {

    let values;

    try {

        const parsed = parseArgs({

            args,

            options: {

                results: {

                    type: 'string'
                },

                output: {

                    type: 'string'
                },

                'allow-external-ai': {

                    type: 'boolean',

                    default: false
                },

                help: {

                    type: 'boolean',

                    short: 'h',

                    default: false
                },

                version: {

                    type: 'boolean',

                    short: 'v',

                    default: false
                }
            },

            strict: true,

            allowPositionals: false
        });

        values = parsed.values;

    } catch {

        throw new AiCliError(

            'INVALID_ARGUMENTS',

            'Invalid CLI arguments. Use --help for supported options.'
        );
    }

    for (const field of ['results', 'output']) {

        if (

            values[field] !== undefined &&

            (
                typeof values[field] !== 'string' ||

                !values[field].trim()
            )
        ) {

            throw new AiCliError(

                'INVALID_ARGUMENTS',

                'Directory arguments cannot be empty.'
            );
        }
    }

    return {

        resultsDirectory: path.resolve(

            values.results ??
            DEFAULT_RESULTS_DIRECTORY
        ),

        outputDirectory: path.resolve(

            values.output ??
            DEFAULT_OUTPUT_DIRECTORY
        ),

        allowExternalAi:
            values['allow-external-ai'],

        help: values.help,

        version: values.version
    };
}


// ========================================
// HELP INFORMATION
// ========================================

function printHelp(logger = console) {

    logger.log(`
AI Failure Analysis CLI

Usage:
  node scripts/runAiAnalysis.js [options]

Options:

  --results <directory>
      Allure results directory.
      Default: allure-results

  --output <directory>
      AI report output directory.
      Default: reports/ai-analysis

  --allow-external-ai
      Explicitly permit sanitized evidence
      to be sent to the configured AI provider.

  --help, -h
      Display available commands.

  --version, -v
      Display CLI version.

Exit codes:

  0 - Analysis completed or skipped
  1 - AI analysis failed
  2 - CLI configuration or report error

Important:

  AI_ENABLED must be true to use external AI.

  External AI also requires explicit consent
  through --allow-external-ai.

  AI analysis does not modify Playwright
  test execution results.
`);
}


// ========================================
// EXECUTION SUMMARY
// ========================================

function printExecutionSummary(
    result,
    report,
    logger = console
) {

    logger.log('');

    logger.log(
        '========================================'
    );

    logger.log(
        'AI FAILURE ANALYSIS SUMMARY'
    );

    logger.log(
        '========================================'
    );

    logger.log(
        `Status: ${result.status}`
    );

    logger.log(
        `Reason: ${result.reason ?? 'N/A'}`
    );

    logger.log(
        `Provider: ${result.provider ?? 'N/A'}`
    );

    logger.log(
        `Model: ${result.model ?? 'N/A'}`
    );

    logger.log(

        `Collected failures: ${
            result.evidenceSummary
                ?.collectedFailures ?? 'N/A'
        }`
    );

    logger.log(

        `Analyzed failures: ${
            result.analysis
                ?.summary.totalAnalyzed ?? 0
        }`
    );

    logger.log(
        `Duration: ${result.durationMs} ms`
    );

    if (result.error) {

        logger.log(
            `Error code: ${result.error.code}`
        );
    }

    logger.log('');

    logger.log(
        `HTML report: ${report.htmlPath}`
    );

    logger.log(
        `JSON report: ${report.jsonPath}`
    );

    logger.log('');

    logger.log(
        'Original Playwright results remain unchanged.'
    );

    logger.log(
        '========================================'
    );
}


// ========================================
// MAIN CLI WORKFLOW
// ========================================

async function runCli({

    args = process.argv.slice(2),

    env = process.env,

    analyzerFactory = createFailureAnalyzer,

    reportWriter = writeAnalysisReports,

    logger = console

} = {}) {

    try {

        const options = parseCliArguments(args);


        // Help mode does not execute analysis.
        if (options.help) {

            printHelp(logger);

            return EXIT_CODES.SUCCESS;
        }


        // Version mode does not execute analysis.
        if (options.version) {

            logger.log(
                `AI Analysis CLI version: ${CLI_VERSION}`
            );

            return EXIT_CODES.SUCCESS;
        }


        // Prevent accidental external AI requests.
        if (

            env.AI_ENABLED === 'true' &&

            !options.allowExternalAi
        ) {

            throw new AiCliError(

                'EXTERNAL_AI_CONSENT_REQUIRED',

                'External AI analysis requires explicit consent.'
            );
        }


        logger.log(
            'Starting AI failure analysis...'
        );

        logger.log(

            `AI enabled: ${
                env.AI_ENABLED === 'true'
            }`
        );

        logger.log(

            `External AI consent: ${
                options.allowExternalAi
            }`
        );


        // Create central analyzer service.
        const analyzer = analyzerFactory({

            env
        });


        // Analyze collected failure evidence.
        const result = await analyzer.analyzeFailures(

            options.resultsDirectory
        );


        // Generate independent AI reports.
        const report = reportWriter(

            result,

            options.outputDirectory
        );


        // Display safe execution metadata.
        printExecutionSummary(

            result,

            report,

            logger
        );


        // AI failure is separate from test failure.
        if (result.status === 'FAILED') {

            return EXIT_CODES.ANALYSIS_FAILED;
        }

        return EXIT_CODES.SUCCESS;

    } catch (error) {

        logger.error('');

        if (error instanceof AiCliError) {

            logger.error(
                `CLI error: ${error.code}`
            );

            logger.error(error.message);

        } else {

            // Avoid printing raw exceptions,
            // credentials or provider responses.
            logger.error(
                'CLI error: AI_EXECUTION_FAILED'
            );

            logger.error(
                'Unable to complete AI analysis or report generation.'
            );
        }

        return EXIT_CODES.CLI_FAILED;
    }
}


// ========================================
// DIRECT SCRIPT EXECUTION
// ========================================

if (require.main === module) {

    try {

        loadEnvironment();

        runCli()

            .then(exitCode => {

                process.exitCode = exitCode;
            })

            .catch(() => {

                console.error(
                    'Unexpected AI CLI execution failure.'
                );

                process.exitCode =
                    EXIT_CODES.CLI_FAILED;
            });

    } catch {

        console.error(
            'Unable to load AI CLI configuration.'
        );

        process.exitCode =
            EXIT_CODES.CLI_FAILED;
    }
}


// ========================================
// MODULE EXPORTS
// ========================================

module.exports = {

    CLI_VERSION,

    DEFAULT_RESULTS_DIRECTORY,

    DEFAULT_OUTPUT_DIRECTORY,

    EXIT_CODES,

    AiCliError,

    loadEnvironment,

    parseCliArguments,

    printHelp,

    printExecutionSummary,

    runCli
};
