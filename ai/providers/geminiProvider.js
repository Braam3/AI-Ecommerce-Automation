'use strict';

// ==========================================
// Gemini AI Provider
// ==========================================
// Responsibilities:
// - Validate AI configuration.
// - Validate outbound evidence.
// - Build dedicated AI requests.
// - Analyze automated test failures.
// - Generate restricted locator suggestions.
// - Handle HTTP failures and timeouts.
// - Validate locator suggestion responses.
//
// Security:
// - No automatic retries.
// - No raw response or API key logging.
// - Explicit consent for locator suggestions.
// - No automatic locator replacement.
// ==========================================

const {
    serializeAnalysisEvidence
} = require('../schemas/analysisEvidenceSchema');

const {
    buildFailureAnalysisPrompt
} = require('../prompts/failureAnalysisPrompt');

const {
    buildLocatorSuggestionPrompt,
    MAX_PROMPT_BYTES
} = require('../prompts/locatorSuggestionPrompt');

const {
    validateLocatorEvidence
} = require('../schemas/locatorEvidenceSchema');

const {
    scoreLocatorCandidates,
    SCORING_STATUSES
} = require('../services/locatorCandidateScorer');

const {
    parseLocatorSuggestionResponse
} = require('../schemas/locatorSuggestionResponseSchema');

// ==========================================
// Provider Configuration
// ==========================================

const MIN_TIMEOUT_MS = 1000;

const MAX_TIMEOUT_MS = 120000;

const MAX_RESPONSE_BYTES = 1024 * 1024;

const APPROVED_MODEL = 'gemini-3.5-flash-lite';

const LOCATOR_MAX_OUTPUT_TOKENS = 1024;

// ==========================================
// Controlled Provider Error
// ==========================================

class GeminiProviderError extends Error {

    constructor(code, message, status = null) {

        super(message);

        this.name = 'GeminiProviderError';

        this.code = code;

        this.status = status;

    }

}

// ==========================================
// Validate Gemini Configuration
// ==========================================

function getGeminiConfig(env = process.env) {

    if (env.AI_ENABLED !== 'true') {

        throw new GeminiProviderError(
            'AI_DISABLED',
            'AI integration is disabled.'
        );

    }

    if (env.AI_PROVIDER !== 'gemini') {

        throw new GeminiProviderError(
            'INVALID_PROVIDER',
            'Invalid AI provider configuration.'
        );

    }

    const apiKey = env.GEMINI_API_KEY;

    if (
        typeof apiKey !== 'string' ||
        !apiKey.trim() ||
        apiKey !== apiKey.trim() ||
        /\s/.test(apiKey) ||
        apiKey === 'YOUR_NEW_API_KEY' ||
        apiKey === 'PASTE_YOUR_API_KEY_HERE'
    ) {

        throw new GeminiProviderError(
            'INVALID_API_KEY',
            'Gemini API key is not configured correctly.'
        );

    }

    const model = env.GEMINI_MODEL;

    if (model !== APPROVED_MODEL) {

        throw new GeminiProviderError(
            'INVALID_MODEL',
            'Unapproved Gemini model configuration.'
        );

    }

    const timeoutMs = Number(
        env.AI_REQUEST_TIMEOUT_MS ?? 30000
    );

    if (
        !Number.isSafeInteger(timeoutMs) ||
        timeoutMs < MIN_TIMEOUT_MS ||
        timeoutMs > MAX_TIMEOUT_MS
    ) {

        throw new GeminiProviderError(
            'INVALID_TIMEOUT',
            'Invalid AI request timeout.'
        );

    }

    return {
        apiKey,
        model,
        timeoutMs
    };

}

// ==========================================
// HTTP Error Normalization
// ==========================================

function createHttpError(status) {

    switch (status) {

        case 400:

            return new GeminiProviderError(
                'INVALID_REQUEST',
                'Gemini rejected the API request.',
                status
            );

        case 401:
        case 403:

            return new GeminiProviderError(
                'AUTHENTICATION_FAILURE',
                'Gemini authentication or permission failure.',
                status
            );

        case 404:

            return new GeminiProviderError(
                'MODEL_UNAVAILABLE',
                'Gemini model or endpoint unavailable.',
                status
            );

        case 429:

            return new GeminiProviderError(
                'RATE_LIMIT_EXCEEDED',
                'Gemini API quota or rate limit exceeded.',
                status
            );

        default:

            if (status >= 500 && status <= 599) {

                return new GeminiProviderError(
                    'SERVICE_UNAVAILABLE',
                    'Gemini service temporarily unavailable.',
                    status
                );

            }

            return new GeminiProviderError(
                'HTTP_FAILURE',
                'Gemini API request failed.',
                status
            );

    }

}

// ==========================================
// Extract Generated AI Text
// ==========================================

function extractGeneratedText(
    result,
    preserveWhitespace = false
) {

    const candidate = result?.candidates?.[0];

    if (!candidate) {

        throw new GeminiProviderError(
            'EMPTY_RESPONSE',
            'Gemini returned no response candidate.'
        );

    }

    if (candidate.finishReason !== 'STOP') {

        throw new GeminiProviderError(
            'INCOMPLETE_RESPONSE',
            'Gemini response was incomplete or blocked.'
        );

    }

    const parts = candidate.content?.parts;

    if (!Array.isArray(parts)) {

        throw new GeminiProviderError(
            'INVALID_RESPONSE',
            'Invalid Gemini response structure.'
        );

    }

    // Exclude internal thinking parts.

    const text = parts

        .filter(part =>
            part &&
            typeof part.text === 'string' &&
            part.thought !== true
        )

        .map(part => part.text)

        .join('');

    if (!text.trim()) {

        throw new GeminiProviderError(
            'EMPTY_RESPONSE',
            'Gemini returned no generated text.'
        );

    }

    // Preserve raw generated JSON for locator
    // response byte and duplicate-key validation.
    //
    // Existing failure analysis retains its
    // previous whitespace trimming behavior.

    return preserveWhitespace
        ? text
        : text.trim();

}

// ==========================================
// Read Bounded API Response
// ==========================================

async function readResponseJson(response) {

    if (!response.body) {

        throw new GeminiProviderError(
            'EMPTY_RESPONSE',
            'Gemini returned an empty response body.'
        );

    }

    const reader = response.body.getReader();

    const chunks = [];

    let totalBytes = 0;

    try {

        while (true) {

            const { done, value } =
                await reader.read();

            if (done) {

                break;

            }

            totalBytes += value.byteLength;

            if (totalBytes > MAX_RESPONSE_BYTES) {

                await reader.cancel()
                    .catch(() => { });

                throw new GeminiProviderError(
                    'RESPONSE_TOO_LARGE',
                    'Gemini response exceeded the size limit.'
                );

            }

            chunks.push(Buffer.from(value));

        }

    } finally {

        reader.releaseLock();

    }

    try {

        return JSON.parse(
            Buffer.concat(chunks).toString('utf8')
        );

    } catch {

        throw new GeminiProviderError(
            'INVALID_JSON',
            'Gemini returned invalid JSON.'
        );

    }

}

// ==========================================
// Existing Failure Analysis Request Builder
// ==========================================

function buildGeminiRequestBody(payload) {

    let serializedEvidence;

    try {

        serializedEvidence =
            serializeAnalysisEvidence(payload);

    } catch {

        throw new GeminiProviderError(
            'INVALID_PAYLOAD',
            'Outbound analysis evidence validation failed.'
        );

    }

    const instructions =
        buildFailureAnalysisPrompt();

    if (
        typeof instructions !== 'string' ||
        !instructions.trim() ||
        instructions.length > 10000
    ) {

        throw new GeminiProviderError(
            'INVALID_PROMPT',
            'Failure analysis prompt is invalid.'
        );

    }

    return {

        systemInstruction: {

            parts: [
                {
                    text: instructions
                }
            ]

        },

        contents: [
            {
                role: 'user',

                parts: [
                    {
                        text: serializedEvidence
                    }
                ]
            }
        ],

        generationConfig: {

            temperature: 0,

            maxOutputTokens: 8192,

            responseMimeType: 'application/json'

        }

    };

}

// ==========================================
// Validate Locator Evidence and Authorization
// ==========================================

function getLocatorScoringResult(payload) {

    try {

        validateLocatorEvidence(payload);

        return scoreLocatorCandidates(payload);

    } catch {

        throw new GeminiProviderError(
            'INVALID_PAYLOAD',
            'Outbound locator evidence validation failed.'
        );

    }

}

// ==========================================
// Dedicated Locator Suggestion Request Builder
// ==========================================

function buildGeminiLocatorRequestBody(payload) {

    const scoringResult =
        getLocatorScoringResult(payload);

    // Never build an external AI request when
    // local candidate review is not permitted.

    if (
        scoringResult.status !==
        SCORING_STATUSES.REVIEW_REQUIRED
    ) {

        throw new GeminiProviderError(
            'LOCATOR_REVIEW_NOT_PERMITTED',
            'Local locator review is not permitted.'
        );

    }

    let instructions;

    try {

        instructions =
            buildLocatorSuggestionPrompt(payload);

    } catch {

        throw new GeminiProviderError(
            'INVALID_PROMPT',
            'Locator suggestion prompt is invalid.'
        );

    }

    if (
        typeof instructions !== 'string' ||
        !instructions.trim() ||
        Buffer.byteLength(
            instructions,
            'utf8'
        ) > MAX_PROMPT_BYTES
    ) {

        throw new GeminiProviderError(
            'INVALID_PROMPT',
            'Locator suggestion prompt is invalid.'
        );

    }

    // The dedicated prompt already contains
    // the restricted approved candidate context.
    //
    // Do not append the complete evidence payload
    // or any raw browser information.

    return {

        systemInstruction: {

            parts: [
                {
                    text: instructions
                }
            ]

        },

        contents: [
            {
                role: 'user',

                parts: [
                    {
                        text:
                            'Review the supplied restricted evidence and return exactly one approved JSON response.'
                    }
                ]
            }
        ],

        generationConfig: {

            temperature: 0,

            maxOutputTokens:
                LOCATOR_MAX_OUTPUT_TOKENS,

            responseMimeType: 'application/json'

        }

    };

}

// ==========================================
// Gemini Provider Factory
// ==========================================

function createGeminiProvider({

    env = process.env,

    fetchImpl = globalThis.fetch

} = {}) {

    if (typeof fetchImpl !== 'function') {

        throw new GeminiProviderError(
            'INVALID_FETCH',
            'Fetch implementation is unavailable.'
        );

    }

    // ======================================
    // Shared Internal HTTP Communication
    // ======================================
    // Private function.
    // Only validated request builders may
    // supply request bodies to this function.
    // ======================================

    async function executeGeminiRequest(

        config,

        requestBody,

        preserveWhitespace = false

    ) {

        const endpoint =

            'https://generativelanguage.googleapis.com' +

            `/v1beta/models/${config.model}:generateContent`;

        const startTime = Date.now();

        try {

            // Exactly one HTTP request.
            // No automatic retry.

            const response = await fetchImpl(

                endpoint,

                {

                    method: 'POST',

                    headers: {

                        'Content-Type':
                            'application/json',

                        'x-goog-api-key':
                            config.apiKey

                    },

                    body:
                        JSON.stringify(requestBody),

                    signal:
                        AbortSignal.timeout(
                            config.timeoutMs
                        ),

                    redirect: 'error'

                }

            );

            // Handle unsuccessful responses.

            if (!response.ok) {

                if (response.body) {

                    await response.body.cancel()
                        .catch(() => { });

                }

                throw createHttpError(
                    response.status
                );

            }

            // Read bounded response envelope.

            const result =
                await readResponseJson(response);

            // Extract generated AI text.

            const responseText =
                extractGeneratedText(
                    result,
                    preserveWhitespace
                );

            return {

                provider: 'gemini',

                model: config.model,

                skipped: false,

                reason: null,

                responseText,

                durationMs: Math.max(
                    0,
                    Date.now() - startTime
                )

            };

        } catch (error) {

            // Preserve controlled provider errors.

            if (
                error instanceof GeminiProviderError
            ) {

                throw error;

            }

            // Normalize timeout errors.

            if (
                error?.name === 'TimeoutError' ||
                error?.name === 'AbortError'
            ) {

                throw new GeminiProviderError(
                    'REQUEST_TIMEOUT',
                    'Gemini API request timed out.'
                );

            }

            // Never expose raw external errors.

            throw new GeminiProviderError(
                'COMMUNICATION_FAILURE',
                'Gemini API communication failed.'
            );

        }

    }

    // ======================================
    // Existing Failure Analysis Method
    // ======================================

    async function analyzeEvidence(payload) {

        const config =
            getGeminiConfig(env);

        const requestBody =
            buildGeminiRequestBody(payload);

        const evidence = JSON.parse(

            requestBody.contents[0].parts[0].text

        );

        // Preserve existing zero-failure behavior.

        if (evidence.failures.length === 0) {

            return {

                provider: 'gemini',

                model: config.model,

                skipped: true,

                reason: 'NO_FAILURES',

                responseText: null,

                durationMs: 0

            };

        }

        return executeGeminiRequest(
            config,
            requestBody
        );

    }

    // ======================================
    // New Locator Suggestion Method
    // ======================================

    async function suggestLocator(

        payload,

        { allowExternalAI = false } = {}

    ) {

        // Step 1:
        // AI integration must be enabled.

        const config =
            getGeminiConfig(env);

        // Step 2:
        // Validate local evidence and recompute
        // candidate authorization.

        const scoringResult =
            getLocatorScoringResult(payload);

        // Step 3:
        // Skip external AI when local scoring
        // does not permit candidate review.

        if (
            scoringResult.status !==
            SCORING_STATUSES.REVIEW_REQUIRED
        ) {

            return {

                provider: 'gemini',

                model: config.model,

                skipped: true,

                reason: scoringResult.reason,

                suggestion: null,

                durationMs: 0

            };

        }

        // Step 4:
        // Require explicit external AI consent.
        // Only the boolean true is accepted.

        if (allowExternalAI !== true) {

            throw new GeminiProviderError(
                'EXTERNAL_AI_CONSENT_REQUIRED',
                'Explicit external AI consent is required.'
            );

        }

        // Step 5:
        // Preserve a validated evidence snapshot.
        // Prevent caller mutation during the
        // asynchronous API request.

        const evidenceSnapshot =
            structuredClone(payload);

        // Step 6:
        // Build dedicated restricted AI request.

        const requestBody =
            buildGeminiLocatorRequestBody(
                evidenceSnapshot
            );

        // Step 7:
        // Execute shared HTTP communication.
        //
        // Preserve whitespace for strict raw
        // response validation.

        const providerResult =
            await executeGeminiRequest(

                config,

                requestBody,

                true

            );

        // Step 8:
        // Parse and validate raw AI response.
        //
        // Includes duplicate-key detection,
        // candidate authorization, strategy
        // restrictions and mandatory flags.

        let suggestion;

        try {

            suggestion =
                parseLocatorSuggestionResponse(

                    providerResult.responseText,

                    evidenceSnapshot

                );

        } catch {

            throw new GeminiProviderError(
                'INVALID_LOCATOR_RESPONSE',
                'AI locator suggestion failed response validation.'
            );

        }

        // Step 9:
        // Return restricted advisory result.
        //
        // Raw response text is not returned.
        // No browser action or code modification
        // is performed.

        return {

            provider: providerResult.provider,

            model: providerResult.model,

            skipped: false,

            reason: null,

            suggestion,

            durationMs:
                providerResult.durationMs

        };

    }

    // ======================================
    // Expose Approved Provider Operations
    // ======================================

    return {

        analyzeEvidence,

        suggestLocator

    };

}

// ==========================================
// Module Exports
// ==========================================

// ==========================================
// Module Exports
// ==========================================

module.exports = {

    GeminiProviderError,

    getGeminiConfig,

    createHttpError,

    extractGeneratedText,

    readResponseJson,

    buildGeminiRequestBody,

    buildGeminiLocatorRequestBody,

    createGeminiProvider

};