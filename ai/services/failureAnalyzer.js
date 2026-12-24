
/**
 * AI Failure Analyzer Service
 *
 * Central orchestration layer for AI-assisted
 * automated test failure analysis.
 *
 * Responsibilities:
 * - Check whether AI integration is enabled
 * - Collect sanitized failure evidence
 * - Validate outbound evidence
 * - Skip analysis when no failures exist
 * - Invoke the configured AI provider
 * - Validate generated AI responses
 * - Return standardized analysis results
 *
 * AI analysis remains advisory.
 * No test scripts or application code are modified.
 */

const {
    buildAnalysisEvidence
} = require('./evidenceService');

const {
    validateAnalysisEvidence
} = require('../schemas/analysisEvidenceSchema');

const {
    GeminiProviderError,
    createGeminiProvider
} = require('../providers/geminiProvider');

const {
    AnalysisResponseValidationError,
    parseAnalysisResponse
} = require('../schemas/analysisResponseSchema');

const {
    PROMPT_VERSION,
    RESPONSE_SCHEMA_VERSION
} = require('../prompts/failureAnalysisPrompt');


// ========================================
// ANALYZER CONFIGURATION
// ========================================

const ANALYZER_VERSION = '1.0.0';

const RESULT_SCHEMA_VERSION = '1.0.0';

const APPROVED_MODEL = 'gemini-3.5-flash-lite';


// Approved provider error codes
const APPROVED_PROVIDER_ERRORS = Object.freeze([

    'AI_DISABLED',

    'INVALID_PROVIDER',

    'INVALID_API_KEY',

    'INVALID_MODEL',

    'INVALID_TIMEOUT',

    'INVALID_FETCH',

    'INVALID_PAYLOAD',

    'INVALID_PROMPT',

    'INVALID_REQUEST',

    'AUTHENTICATION_FAILURE',

    'MODEL_UNAVAILABLE',

    'RATE_LIMIT_EXCEEDED',

    'SERVICE_UNAVAILABLE',

    'HTTP_FAILURE',

    'EMPTY_RESPONSE',

    'INCOMPLETE_RESPONSE',

    'INVALID_RESPONSE',

    'RESPONSE_TOO_LARGE',

    'INVALID_JSON',

    'REQUEST_TIMEOUT',

    'COMMUNICATION_FAILURE'
]);


// ========================================
// CONTROLLED ANALYZER ERROR
// ========================================

class FailureAnalyzerError extends Error {

    constructor(code, message) {

        super(message);

        this.name = 'FailureAnalyzerError';

        this.code = code;
    }
}


// ========================================
// STANDARDIZED RESULT BUILDER
// ========================================

/**
 * Build a standardized analysis result.
 *
 * Raw provider responses, API credentials,
 * stack traces and raw execution evidence
 * are not included.
 */
function createAnalysisResult({

    status,

    reason = null,

    provider = null,

    model = null,

    evidenceSummary = null,

    analysis = null,

    error = null,

    durationMs = 0

}) {

    return {

        schemaVersion: RESULT_SCHEMA_VERSION,

        analyzerVersion: ANALYZER_VERSION,

        promptVersion: PROMPT_VERSION,

        responseSchemaVersion:
            RESPONSE_SCHEMA_VERSION,

        generatedAt: new Date().toISOString(),

        status,

        reason,

        provider,

        model,

        durationMs,

        evidenceSummary,

        analysis,

        error
    };
}


// ========================================
// PROVIDER RESULT VALIDATION
// ========================================

/**
 * Validate provider result metadata.
 *
 * The generated analysis itself is validated
 * separately by the AI response schema.
 */
function validateProviderResult(result) {

    if (
        !result ||
        typeof result !== 'object' ||
        Array.isArray(result)
    ) {

        throw new FailureAnalyzerError(

            'INVALID_PROVIDER_RESULT',

            'AI provider returned an invalid result.'
        );
    }

    if (
        result.provider !== 'gemini' ||
        result.model !== APPROVED_MODEL
    ) {

        throw new FailureAnalyzerError(

            'INVALID_PROVIDER_RESULT',

            'AI provider metadata is invalid.'
        );
    }

    // Non-empty evidence must produce an analysis
    if (
        result.skipped !== false ||
        result.reason !== null
    ) {

        throw new FailureAnalyzerError(

            'INVALID_PROVIDER_RESULT',

            'AI provider did not complete the analysis.'
        );
    }

    if (
        typeof result.responseText !== 'string' ||
        !result.responseText.trim()
    ) {

        throw new FailureAnalyzerError(

            'INVALID_PROVIDER_RESULT',

            'AI provider returned no analysis text.'
        );
    }

    if (
        !Number.isSafeInteger(result.durationMs) ||
        result.durationMs < 0
    ) {

        throw new FailureAnalyzerError(

            'INVALID_PROVIDER_RESULT',

            'AI provider duration is invalid.'
        );
    }

    return true;
}


// ========================================
// CONTROLLED ERROR NORMALIZATION
// ========================================

/**
 * Convert internal and external errors
 * into safe reporting information.
 *
 * Raw external error messages are excluded.
 */
function normalizeAnalysisError(error) {

    if (
        error instanceof GeminiProviderError
    ) {

        const code =
            APPROVED_PROVIDER_ERRORS.includes(error.code)

                ? error.code

                : 'PROVIDER_FAILURE';

        return {

            code,

            message:
                'AI provider could not complete the analysis.'
        };
    }

    if (
        error instanceof AnalysisResponseValidationError
    ) {

        return {

            code: 'INVALID_AI_RESPONSE',

            message:
                'AI-generated analysis failed response validation.'
        };
    }

    if (
        error instanceof FailureAnalyzerError
    ) {

        const approvedErrors = {

            INVALID_RESULTS_DIRECTORY:
                'Results directory configuration is invalid.',

            INVALID_EVIDENCE:
                'Collected analysis evidence is invalid.',

            EVIDENCE_COLLECTION_FAILED:
                'Failure evidence collection was unsuccessful.',

            INVALID_PROVIDER_RESULT:
                'AI provider returned an invalid analysis result.',

            INVALID_PROVIDER:
                'Configured AI provider is unsupported.'
        };

        if (
            Object.hasOwn(
                approvedErrors,
                error.code
            )
        ) {

            return {

                code: error.code,

                message: approvedErrors[error.code]
            };
        }
    }

    // Never expose raw error messages or stack traces
    return {

        code: 'ANALYSIS_FAILURE',

        message:
            'AI failure analysis could not be completed.'
    };
}


// ========================================
// FAILURE ANALYZER FACTORY
// ========================================

/**
 * Create reusable AI failure analyzer.
 *
 * Dependencies can be injected for
 * independent unit and integration testing.
 */
function createFailureAnalyzer({

    env = process.env,

    evidenceBuilder = buildAnalysisEvidence,

    providerFactory = createGeminiProvider

} = {}) {

    if (
        !env ||
        typeof env !== 'object' ||
        Array.isArray(env)
    ) {

        throw new FailureAnalyzerError(

            'INVALID_CONFIGURATION',

            'Analyzer environment configuration is invalid.'
        );
    }

    if (
        typeof evidenceBuilder !== 'function' ||
        typeof providerFactory !== 'function'
    ) {

        throw new FailureAnalyzerError(

            'INVALID_DEPENDENCY',

            'Analyzer dependencies are invalid.'
        );
    }


    // ========================================
    // MAIN ANALYSIS WORKFLOW
    // ========================================

    async function analyzeFailures(resultsDirectory) {

        const startTime = Date.now();

        let evidenceSummary = null;

        let providerName = null;

        let modelName = null;


        // ----------------------------------------
        // STEP 1: Check whether AI is enabled
        // ----------------------------------------

        if (env.AI_ENABLED !== 'true') {

            return createAnalysisResult({

                status: 'SKIPPED',

                reason: 'AI_DISABLED',

                durationMs: 0
            });
        }


        try {

            // ----------------------------------------
            // STEP 2: Validate results directory
            // ----------------------------------------

            if (
                typeof resultsDirectory !== 'string' ||
                !resultsDirectory.trim()
            ) {

                throw new FailureAnalyzerError(

                    'INVALID_RESULTS_DIRECTORY',

                    'Results directory is invalid.'
                );
            }


            // ----------------------------------------
            // STEP 3: Collect sanitized evidence
            // ----------------------------------------

            let evidence;

            try {

                evidence = await evidenceBuilder(
                    resultsDirectory
                );

            } catch {

                throw new FailureAnalyzerError(

                    'EVIDENCE_COLLECTION_FAILED',

                    'Unable to collect failure evidence.'
                );
            }


            // ----------------------------------------
            // STEP 4: Validate outbound evidence
            // ----------------------------------------

            try {

                validateAnalysisEvidence(evidence);

            } catch {

                throw new FailureAnalyzerError(

                    'INVALID_EVIDENCE',

                    'Outbound analysis evidence is invalid.'
                );
            }

            // Preserve a validated summary only
            evidenceSummary = {

                ...evidence.summary
            };


            // ----------------------------------------
            // STEP 5: Skip if no failures exist
            // ----------------------------------------

            if (evidence.failures.length === 0) {

                return createAnalysisResult({

                    status: 'SKIPPED',

                    reason: 'NO_FAILURES',

                    evidenceSummary,

                    durationMs: Math.max(
                        0,
                        Date.now() - startTime
                    )
                });
            }


            // ----------------------------------------
            // STEP 6: Validate provider selection
            // ----------------------------------------

            if (env.AI_PROVIDER !== 'gemini') {

                throw new FailureAnalyzerError(

                    'INVALID_PROVIDER',

                    'Unsupported AI provider.'
                );
            }

            providerName = 'gemini';

            if (
                env.GEMINI_MODEL === APPROVED_MODEL
            ) {

                modelName = APPROVED_MODEL;
            }


            // ----------------------------------------
            // STEP 7: Create AI provider
            // ----------------------------------------

            const provider = providerFactory({

                env
            });

            if (
                !provider ||
                typeof provider.analyzeEvidence !==
                    'function'
            ) {

                throw new FailureAnalyzerError(

                    'INVALID_PROVIDER_RESULT',

                    'AI provider implementation is invalid.'
                );
            }


            // ----------------------------------------
            // STEP 8: Execute AI analysis
            // ----------------------------------------

            const providerResult =
                await provider.analyzeEvidence(
                    evidence
                );


            // ----------------------------------------
            // STEP 9: Validate provider result
            // ----------------------------------------

            validateProviderResult(
                providerResult
            );

            providerName = providerResult.provider;

            modelName = providerResult.model;


            // ----------------------------------------
            // STEP 10: Parse and validate AI response
            // ----------------------------------------

            const analysis = parseAnalysisResponse(

                providerResult.responseText,

                evidence
            );


            // ----------------------------------------
            // STEP 11: Return completed analysis
            // ----------------------------------------

            return createAnalysisResult({

                status: 'COMPLETED',

                provider: providerName,

                model: modelName,

                evidenceSummary,

                analysis,

                durationMs: Math.max(
                    0,
                    Date.now() - startTime
                )
            });

        } catch (error) {

            // ----------------------------------------
            // STEP 12: Return controlled failure
            // ----------------------------------------

            return createAnalysisResult({

                status: 'FAILED',

                reason: 'ANALYSIS_ERROR',

                provider: providerName,

                model: modelName,

                evidenceSummary,

                error: normalizeAnalysisError(
                    error
                ),

                durationMs: Math.max(
                    0,
                    Date.now() - startTime
                )
            });
        }
    }


    // Expose main analyzer workflow
    return {

        analyzeFailures
    };
}


// ========================================
// MODULE EXPORTS
// ========================================

module.exports = {

    ANALYZER_VERSION,

    RESULT_SCHEMA_VERSION,

    FailureAnalyzerError,

    createAnalysisResult,

    validateProviderResult,

    normalizeAnalysisError,

    createFailureAnalyzer
};
