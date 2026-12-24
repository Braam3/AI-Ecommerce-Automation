
/**
 * Gemini AI Provider
 *
 * Responsibilities:
 * - Validate AI configuration
 * - Validate outbound evidence
 * - Build dedicated failure analysis instructions
 * - Send authenticated API requests
 * - Handle timeout and HTTP failures
 * - Extract generated AI response
 *
 * No automatic retries.
 * No API key or raw response logging.
 */

const {
    serializeAnalysisEvidence
} = require('../schemas/analysisEvidenceSchema');

const {
    buildFailureAnalysisPrompt
} = require('../prompts/failureAnalysisPrompt');


// Provider configuration limits
const MIN_TIMEOUT_MS = 1000;
const MAX_TIMEOUT_MS = 120000;
const MAX_RESPONSE_BYTES = 1024 * 1024;

const APPROVED_MODEL = 'gemini-3.5-flash-lite';


// Custom provider error
class GeminiProviderError extends Error {

    constructor(code, message, status = null) {

        super(message);

        this.name = 'GeminiProviderError';
        this.code = code;
        this.status = status;
    }
}


/**
 * Read and validate provider configuration.
 *
 * Environment object can be injected
 * for independent unit testing.
 */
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


/**
 * Convert HTTP failures into controlled errors.
 */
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


/**
 * Extract generated text from Gemini response.
 *
 * Internal thinking parts are excluded.
 */
function extractGeneratedText(result) {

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

    const text = parts

        .filter(part =>
            part &&
            typeof part.text === 'string' &&
            part.thought !== true
        )

        .map(part => part.text)

        .join('')

        .trim();

    if (!text) {

        throw new GeminiProviderError(
            'EMPTY_RESPONSE',
            'Gemini returned no generated text.'
        );
    }

    return text;
}


/**
 * Read a bounded API response.
 *
 * Prevents unrestricted response accumulation.
 */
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

                await reader.cancel().catch(() => {});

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


/**
 * Build Gemini request body.
 *
 * Combines dedicated system instructions
 * with validated serialized evidence.
 *
 * API credentials are not included in the body.
 */
function buildGeminiRequestBody(payload) {

    let serializedEvidence;

    // Validate outbound evidence
    try {

        serializedEvidence =
            serializeAnalysisEvidence(payload);

    } catch {

        throw new GeminiProviderError(
            'INVALID_PAYLOAD',
            'Outbound analysis evidence validation failed.'
        );
    }

    // Generate dedicated versioned AI prompt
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


/**
 * Create reusable Gemini provider.
 *
 * fetchImpl and env can be injected
 * for mock API unit testing.
 */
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


    /**
     * Analyze validated failure evidence.
     */
    async function analyzeEvidence(payload) {

        const config = getGeminiConfig(env);

        // Build validated request body
        const requestBody =
            buildGeminiRequestBody(payload);

        // Read validated evidence
        const evidence = JSON.parse(
            requestBody.contents[0].parts[0].text
        );

        // Avoid unnecessary API calls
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

        const endpoint =
            'https://generativelanguage.googleapis.com' +
            `/v1beta/models/${config.model}:generateContent`;

        const startTime = Date.now();

        try {

            // Exactly one API request
            const response = await fetchImpl(
                endpoint,
                {

                    method: 'POST',

                    headers: {

                        'Content-Type': 'application/json',

                        'x-goog-api-key': config.apiKey
                    },

                    body: JSON.stringify(requestBody),

                    signal: AbortSignal.timeout(
                        config.timeoutMs
                    ),

                    redirect: 'error'
                }
            );

            // Handle unsuccessful responses
            if (!response.ok) {

                if (response.body) {

                    await response.body.cancel()
                        .catch(() => {});
                }

                throw createHttpError(
                    response.status
                );
            }

            // Read bounded API response
            const result =
                await readResponseJson(response);

            // Extract generated AI text
            const responseText =
                extractGeneratedText(result);

            return {

                provider: 'gemini',

                model: config.model,

                skipped: false,

                reason: null,

                responseText,

                durationMs: Date.now() - startTime
            };

        } catch (error) {

            // Preserve controlled provider errors
            if (error instanceof GeminiProviderError) {

                throw error;
            }

            // Handle timeout
            if (
                error?.name === 'TimeoutError' ||
                error?.name === 'AbortError'
            ) {

                throw new GeminiProviderError(
                    'REQUEST_TIMEOUT',
                    'Gemini API request timed out.'
                );
            }

            // Do not expose raw external errors
            throw new GeminiProviderError(
                'COMMUNICATION_FAILURE',
                'Gemini API communication failed.'
            );
        }
    }

    return {
        analyzeEvidence
    };
}


// Export reusable provider components
module.exports = {

    GeminiProviderError,

    getGeminiConfig,

    createHttpError,

    extractGeneratedText,

    readResponseJson,

    buildGeminiRequestBody,

    createGeminiProvider
};
