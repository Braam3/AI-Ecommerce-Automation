
/**
 * AI Analysis Response Schema Validator
 *
 * Responsibilities:
 * - Parse AI-generated JSON
 * - Validate response structure and versions
 * - Validate analysis categories and confidence
 * - Match response IDs against supplied evidence
 * - Reject duplicate or missing analysis entries
 * - Verify summary consistency
 * - Enforce response size and text limits
 *
 * No API requests are performed.
 */

const {
    validateAnalysisEvidence
} = require('./analysisEvidenceSchema');

const {
    PROMPT_VERSION,
    RESPONSE_SCHEMA_VERSION,
    FAILURE_CATEGORIES,
    CONFIDENCE_LEVELS,
    INVESTIGATION_PRIORITIES
} = require('../prompts/failureAnalysisPrompt');


// Response validation limits
const MAX_RESPONSE_BYTES = 256 * 1024;
const MAX_ANALYSES = 35;

const MAX_OBSERVATIONS = 5;
const MAX_ACTIONS = 5;
const MAX_LIMITATIONS = 3;

const MAX_ITEM_LENGTH = 299;
const MAX_CAUSE_LENGTH = 499;
const MAX_ASSESSMENT_LENGTH = 999;


// Controlled response validation error
class AnalysisResponseValidationError extends Error {

    constructor(reason) {

        super(`Invalid AI analysis response: ${reason}`);

        this.name = 'AnalysisResponseValidationError';
        this.code = 'INVALID_AI_RESPONSE';
    }
}


// Throw controlled validation error
function reject(reason) {

    throw new AnalysisResponseValidationError(reason);
}


/**
 * Validate an object against exact approved keys.
 *
 * Rejects unexpected fields, symbols,
 * accessors and non-enumerable properties.
 */
function validateExactKeys(value, expectedKeys, label) {

    if (
        !value ||
        typeof value !== 'object' ||
        Array.isArray(value) ||
        Object.getPrototypeOf(value) !== Object.prototype
    ) {
        reject(`${label} must be a plain object.`);
    }

    const actualKeys = Reflect.ownKeys(value);

    if (actualKeys.length !== expectedKeys.length) {

        reject(`${label} contains unexpected or missing fields.`);
    }

    for (const key of actualKeys) {

        if (
            typeof key !== 'string' ||
            !expectedKeys.includes(key)
        ) {
            reject(`${label} contains an unapproved field.`);
        }

        const descriptor =
            Object.getOwnPropertyDescriptor(value, key);

        if (
            !descriptor ||
            !descriptor.enumerable ||
            !Object.hasOwn(descriptor, 'value')
        ) {
            reject(`${label} contains an invalid property.`);
        }
    }
}


/**
 * Validate array structure and boundaries.
 */
function validateArray(value, min, max, label) {

    if (
        !Array.isArray(value) ||
        Object.getPrototypeOf(value) !== Array.prototype
    ) {
        reject(`${label} must be an array.`);
    }

    if (
        value.length < min ||
        value.length > max
    ) {
        reject(`${label} contains an invalid number of entries.`);
    }

    if (
        Reflect.ownKeys(value).length !== value.length + 1
    ) {
        reject(`${label} contains unexpected properties.`);
    }

    for (let index = 0; index < value.length; index++) {

        const descriptor =
            Object.getOwnPropertyDescriptor(
                value,
                String(index)
            );

        if (
            !descriptor ||
            !descriptor.enumerable ||
            !Object.hasOwn(descriptor, 'value')
        ) {
            reject(`${label} contains an invalid array entry.`);
        }
    }
}


/**
 * Validate bounded, non-empty text.
 *
 * Rejects common control characters.
 * This is not a complete content security scanner.
 */
function validateText(value, maxLength, label) {

    if (
        typeof value !== 'string' ||
        !value.trim() ||
        value.length > maxLength
    ) {
        reject(`${label} contains invalid text.`);
    }

    if (/[\u0000-\u001F\u007F]/.test(value)) {

        reject(`${label} contains control characters.`);
    }
}


/**
 * Validate approved enumeration values.
 */
function validateEnum(value, approvedValues, label) {

    if (!approvedValues.includes(value)) {

        reject(`${label} contains an unapproved value.`);
    }
}


/**
 * Validate an array of text entries.
 */
function validateTextArray(value, maxEntries, label) {

    validateArray(
        value,
        1,
        maxEntries,
        label
    );

    for (const entry of value) {

        validateText(
            entry,
            MAX_ITEM_LENGTH,
            label
        );
    }

    if (new Set(value).size !== value.length) {

        reject(`${label} contains duplicate entries.`);
    }
}


/**
 * Validate one AI-generated analysis entry.
 */
function validateAnalysisEntry(analysis, expectedIds) {

    validateExactKeys(
        analysis,
        [
            'testCaseId',
            'category',
            'confidence',
            'observations',
            'probableCause',
            'recommendedActions',
            'investigationPriority',
            'limitations'
        ],
        'Analysis entry'
    );

    // Only supplied failed test IDs are accepted
    if (
        typeof analysis.testCaseId !== 'string' ||
        !expectedIds.has(analysis.testCaseId)
    ) {
        reject('Analysis contains an unexpected test case ID.');
    }

    validateEnum(
        analysis.category,
        FAILURE_CATEGORIES,
        'Failure category'
    );

    validateEnum(
        analysis.confidence,
        CONFIDENCE_LEVELS,
        'Confidence level'
    );

    validateEnum(
        analysis.investigationPriority,
        INVESTIGATION_PRIORITIES,
        'Investigation priority'
    );

    validateTextArray(
        analysis.observations,
        MAX_OBSERVATIONS,
        'Observations'
    );

    validateText(
        analysis.probableCause,
        MAX_CAUSE_LENGTH,
        'Probable cause'
    );

    validateTextArray(
        analysis.recommendedActions,
        MAX_ACTIONS,
        'Recommended actions'
    );

    validateTextArray(
        analysis.limitations,
        MAX_LIMITATIONS,
        'Limitations'
    );
}


/**
 * Validate response summary and category counts.
 */
function validateSummary(summary, analyses) {

    validateExactKeys(
        summary,
        [
            'totalAnalyzed',
            'categoryCounts',
            'overallAssessment'
        ],
        'Response summary'
    );

    if (
        !Number.isSafeInteger(summary.totalAnalyzed) ||
        summary.totalAnalyzed !== analyses.length
    ) {
        reject('Summary analysis count does not match.');
    }

    validateText(
        summary.overallAssessment,
        MAX_ASSESSMENT_LENGTH,
        'Overall assessment'
    );

    validateExactKeys(
        summary.categoryCounts,
        FAILURE_CATEGORIES,
        'Category counts'
    );

    // Calculate actual category counts
    const actualCounts = Object.fromEntries(

        FAILURE_CATEGORIES.map(
            category => [category, 0]
        )
    );

    for (const analysis of analyses) {

        actualCounts[analysis.category]++;
    }

    // Compare AI-reported counts against actual counts
    for (const category of FAILURE_CATEGORIES) {

        const reportedCount =
            summary.categoryCounts[category];

        if (
            !Number.isSafeInteger(reportedCount) ||
            reportedCount < 0 ||
            reportedCount !== actualCounts[category]
        ) {
            reject('Summary category counts do not match.');
        }
    }
}


/**
 * Validate complete AI response against
 * the original outbound evidence.
 */
function validateAnalysisResponse(response, evidence) {

    // Validate original evidence first
    try {

        validateAnalysisEvidence(evidence);

    } catch {

        reject('Original analysis evidence is invalid.');
    }

    validateExactKeys(
        response,
        [
            'schemaVersion',
            'promptVersion',
            'summary',
            'analyses'
        ],
        'AI response'
    );

    // Validate response version
    if (
        response.schemaVersion !== RESPONSE_SCHEMA_VERSION
    ) {
        reject('Unsupported response schema version.');
    }

    // Validate prompt version
    if (
        response.promptVersion !== PROMPT_VERSION
    ) {
        reject('Unexpected prompt version.');
    }

    validateArray(
        response.analyses,
        0,
        MAX_ANALYSES,
        'Analyses'
    );

    // Build expected test case ID collection
    const expectedIds = new Set(

        evidence.failures.map(
            failure => failure.testCaseId
        )
    );

    // Exactly one analysis per supplied failure
    if (
        response.analyses.length !== expectedIds.size
    ) {
        reject('Analysis count does not match supplied failures.');
    }

    const analyzedIds = new Set();

    for (const analysis of response.analyses) {

        validateAnalysisEntry(
            analysis,
            expectedIds
        );

        // Prevent duplicate analysis entries
        if (
            analyzedIds.has(analysis.testCaseId)
        ) {
            reject('Duplicate test case analysis.');
        }

        analyzedIds.add(
            analysis.testCaseId
        );
    }

    // Verify no supplied failure is missing
    for (const testCaseId of expectedIds) {

        if (!analyzedIds.has(testCaseId)) {

            reject('A supplied test case analysis is missing.');
        }
    }

    // Validate summary consistency
    validateSummary(
        response.summary,
        response.analyses
    );

    // Enforce total response size
    const responseBytes = Buffer.byteLength(
        JSON.stringify(response),
        'utf8'
    );

    if (responseBytes > MAX_RESPONSE_BYTES) {

        reject('Analysis response exceeds the size limit.');
    }

    return true;
}


/**
 * Parse and validate raw AI-generated JSON.
 *
 * Markdown fences, additional explanations
 * and malformed JSON are rejected.
 */
function parseAnalysisResponse(responseText, evidence) {

    if (
        typeof responseText !== 'string' ||
        !responseText.trim()
    ) {
        reject('Response text is empty or invalid.');
    }

    // Restrict size before JSON parsing
    if (
        Buffer.byteLength(responseText, 'utf8') >
        MAX_RESPONSE_BYTES
    ) {
        reject('Response text exceeds the size limit.');
    }

    let parsedResponse;

    try {

        parsedResponse = JSON.parse(responseText);

    } catch {

        reject('Response is not valid JSON.');
    }

    validateAnalysisResponse(
        parsedResponse,
        evidence
    );

    return parsedResponse;
}


// Export reusable validation components
module.exports = {

    AnalysisResponseValidationError,

    validateAnalysisResponse,

    parseAnalysisResponse
};
