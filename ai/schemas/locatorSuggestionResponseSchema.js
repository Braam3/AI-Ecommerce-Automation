'use strict';

// ==========================================
// AI Locator Suggestion Response Schema
// ==========================================
// Purpose:
// Validate untrusted AI locator suggestions
// against locally approved locator evidence.
//
// Security:
// - Strict response field allowlist.
// - Duplicate JSON key rejection.
// - Restricted decisions and reasons.
// - Candidate and strategy cross-validation.
// - Bounded response size.
// - No automatic locator replacement.
// ==========================================

const {
    PROMPT_VERSION,
    RESPONSE_SCHEMA_VERSION,
    SUGGESTION_DECISIONS,
    SUGGESTION_REASONS,
    buildSuggestionContext
} = require('../prompts/locatorSuggestionPrompt');

// ==========================================
// Response Configuration
// ==========================================

const SCHEMA_VERSION = RESPONSE_SCHEMA_VERSION;

const MAX_RESPONSE_BYTES = 8 * 1024;

// ==========================================
// Approved Response Fields
// ==========================================

const RESPONSE_FIELDS = Object.freeze([
    'schemaVersion',
    'promptVersion',
    'testCaseId',
    'decision',
    'candidateId',
    'strategy',
    'reason',
    'requiresBrowserValidation',
    'requiresHumanApproval'
]);

// ==========================================
// Approved Decision Reasons
// ==========================================

const APPROVED_SUGGEST_REASONS = Object.freeze([
    SUGGESTION_REASONS.PREFERRED_STABLE_STRATEGY,
    SUGGESTION_REASONS.ALTERNATIVE_STRATEGY_AVAILABLE
]);

const APPROVED_ABSTAIN_REASONS = Object.freeze([
    SUGGESTION_REASONS.INSUFFICIENT_EVIDENCE,
    SUGGESTION_REASONS.TARGET_IDENTITY_UNCERTAIN,
    SUGGESTION_REASONS.MANUAL_INVESTIGATION_REQUIRED
]);

// ==========================================
// Standardized Response Rejection
// ==========================================

function reject(reason) {

    throw new Error(
        `Invalid AI locator suggestion response: ${reason}`
    );

}

// ==========================================
// Duplicate JSON Key Detection
// ==========================================

// Called only after successful JSON.parse().
//
// Track object boundaries and decoded keys.
// Escaped representations of the same key
// must also be treated as duplicates.
//
// Example:
// "decision" and "\u0064ecision"
//
// No raw response values are logged.

function rejectDuplicateJsonKeys(rawResponse) {

    const containers = [];

    let index = 0;

    while (index < rawResponse.length) {

        const character = rawResponse[index];

        // Track object boundaries.

        if (character === '{') {

            containers.push({
                type: 'object',
                keys: new Set()
            });

            index++;

            continue;

        }

        // Track array boundaries.

        if (character === '[') {

            containers.push({
                type: 'array'
            });

            index++;

            continue;

        }

        if (
            character === '}' ||
            character === ']'
        ) {

            containers.pop();

            index++;

            continue;

        }

        // Read complete JSON string tokens.

        if (character === '"') {

            const startIndex = index;

            index++;

            while (index < rawResponse.length) {

                if (rawResponse[index] === '\\') {

                    // Skip escaped characters.

                    index += 2;

                    continue;

                }

                if (rawResponse[index] === '"') {

                    index++;

                    break;

                }

                index++;

            }

            const stringToken =
                rawResponse.slice(
                    startIndex,
                    index
                );

            let nextIndex = index;

            // Skip approved JSON whitespace.

            while (
                nextIndex < rawResponse.length &&
                /[ \t\r\n]/.test(
                    rawResponse[nextIndex]
                )
            ) {

                nextIndex++;

            }

            const currentContainer =
                containers[containers.length - 1];

            // In valid JSON, a string followed
            // by a colon represents an object key.

            if (
                currentContainer &&
                currentContainer.type === 'object' &&
                rawResponse[nextIndex] === ':'
            ) {

                // Decode escaped key representations.

                const decodedKey =
                    JSON.parse(stringToken);

                if (
                    currentContainer.keys.has(
                        decodedKey
                    )
                ) {

                    reject('Duplicate JSON key.');

                }

                currentContainer.keys.add(
                    decodedKey
                );

            }

            continue;

        }

        index++;

    }

}

// ==========================================
// Validate Exact Response Structure
// ==========================================

function validateResponseStructure(response) {

    if (
        response === null ||
        typeof response !== 'object' ||
        Array.isArray(response) ||
        Object.getPrototypeOf(response) !==
        Object.prototype
    ) {

        reject('Expected a plain response object.');

    }

    const keys = Reflect.ownKeys(response);

    if (keys.length !== RESPONSE_FIELDS.length) {

        reject('Unexpected response field count.');

    }

    for (const field of RESPONSE_FIELDS) {

        const descriptor =
            Object.getOwnPropertyDescriptor(
                response,
                field
            );

        // Reject inherited properties,
        // getters and non-enumerable fields.

        if (
            !descriptor ||
            !descriptor.enumerable ||
            !Object.hasOwn(descriptor, 'value')
        ) {

            reject('Invalid response field.');

        }

    }

}

// ==========================================
// Validate Common Response Metadata
// ==========================================

function validateResponseMetadata(
    response,
    context
) {

    if (
        response.schemaVersion !== SCHEMA_VERSION
    ) {

        reject('Unsupported response schema version.');

    }

    if (
        response.promptVersion !== PROMPT_VERSION
    ) {

        reject('Unsupported prompt version.');

    }

    if (
        response.testCaseId !== context.testCaseId
    ) {

        reject('Test case ID mismatch.');

    }

    if (
        !Object.values(SUGGESTION_DECISIONS)
            .includes(response.decision)
    ) {

        reject('Unapproved suggestion decision.');

    }

    if (
        typeof response.requiresBrowserValidation !==
        'boolean' ||

        typeof response.requiresHumanApproval !==
        'boolean'
    ) {

        reject('Invalid approval requirement flags.');

    }

}

// ==========================================
// Validate SUGGEST Decision
// ==========================================

function validateSuggestDecision(
    response,
    context
) {

    // Prevent unauthorized candidate selection.

    if (
        response.candidateId !== context.candidateId
    ) {

        reject('Unapproved candidate ID.');

    }

    const approvedStrategies =
        context.approvedStrategies.map(
            entry => entry.strategy
        );

    // Only locally approved strategies
    // may be recommended.

    if (
        typeof response.strategy !== 'string' ||
        !approvedStrategies.includes(
            response.strategy
        )
    ) {

        reject('Unapproved locator strategy.');

    }

    if (
        !APPROVED_SUGGEST_REASONS.includes(
            response.reason
        )
    ) {

        reject('Invalid suggestion reason.');

    }

    // Mandatory downstream validation.

    if (
        response.requiresBrowserValidation !== true ||
        response.requiresHumanApproval !== true
    ) {

        reject(
            'Mandatory validation requirements missing.'
        );

    }

}

// ==========================================
// Validate ABSTAIN Decision
// ==========================================

function validateAbstainDecision(response) {

    if (
        response.candidateId !== null ||
        response.strategy !== null
    ) {

        reject(
            'Abstention contains a locator suggestion.'
        );

    }

    if (
        !APPROVED_ABSTAIN_REASONS.includes(
            response.reason
        )
    ) {

        reject('Invalid abstention reason.');

    }

    if (
        response.requiresBrowserValidation !== false ||
        response.requiresHumanApproval !== false
    ) {

        reject('Invalid abstention approval flags.');

    }

}

// ==========================================
// Main Response Validation
// ==========================================

function validateLocatorSuggestionResponse(
    response,
    payload
) {

    // Validate structure before accessing values.

    validateResponseStructure(response);

    // Recompute local authorization.

    const context =
        buildSuggestionContext(payload);

    validateResponseMetadata(
        response,
        context
    );

    // Apply decision-specific restrictions.

    if (
        response.decision ===
        SUGGESTION_DECISIONS.SUGGEST
    ) {

        validateSuggestDecision(
            response,
            context
        );

    } else {

        validateAbstainDecision(response);

    }

    const responseBytes = Buffer.byteLength(
        JSON.stringify(response),
        'utf8'
    );

    if (
        responseBytes > MAX_RESPONSE_BYTES
    ) {

        reject(
            'Response exceeds the approved size limit.'
        );

    }

    return true;

}

// ==========================================
// Parse and Validate Raw AI Response
// ==========================================

function parseLocatorSuggestionResponse(
    rawResponse,
    payload
) {

    if (
        typeof rawResponse !== 'string' ||
        rawResponse.length === 0
    ) {

        reject(
            'Expected a non-empty JSON response.'
        );

    }

    // Enforce size restriction before parsing.

    if (
        Buffer.byteLength(rawResponse, 'utf8') >
        MAX_RESPONSE_BYTES
    ) {

        reject(
            'Response exceeds the approved size limit.'
        );

    }

    if (
        rawResponse.trim().length === 0
    ) {

        reject(
            'Expected a non-empty JSON response.'
        );

    }

    let response;

    // Step 1: Validate JSON syntax.

    try {

        response = JSON.parse(rawResponse);

    } catch {

        reject('Malformed JSON response.');

    }

    // Step 2: Reject duplicate JSON keys
    // before accepting the parsed object.

    rejectDuplicateJsonKeys(rawResponse);

    // Step 3: Validate schema and local authorization.

    validateLocatorSuggestionResponse(
        response,
        payload
    );

    // Step 4: Return fresh restricted response.

    return {

        schemaVersion:
            response.schemaVersion,

        promptVersion:
            response.promptVersion,

        testCaseId:
            response.testCaseId,

        decision:
            response.decision,

        candidateId:
            response.candidateId,

        strategy:
            response.strategy,

        reason:
            response.reason,

        requiresBrowserValidation:
            response.requiresBrowserValidation,

        requiresHumanApproval:
            response.requiresHumanApproval

    };

}

// ==========================================
// Export Reusable Components
// ==========================================

module.exports = {

    SCHEMA_VERSION,

    MAX_RESPONSE_BYTES,

    APPROVED_SUGGEST_REASONS,

    APPROVED_ABSTAIN_REASONS,

    validateLocatorSuggestionResponse,

    parseLocatorSuggestionResponse

};