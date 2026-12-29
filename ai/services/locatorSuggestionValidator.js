
'use strict';
const { randomUUID } = require('node:crypto');
// ==========================================
// Private Validated Review Proposals
// ==========================================
// Only genuinely validated results can be
// associated with an approval proposal.
//
// External objects cannot forge this mapping.

const validatedReviewProposals = new WeakMap();

// ==========================================
// Locator Suggestion Browser Validator
// ==========================================
// Purpose:
// Validate an approved AI locator suggestion
// against the current browser DOM.
//
// Security:
// - No external AI requests.
// - No arbitrary AI-generated selectors.
// - No executable AI-generated code.
// - No browser clicks or form submissions.
// - No source code modification.
// - Human approval remains mandatory.
// ==========================================

const {
    sanitizeLocatorEvidence
} = require('../collectors/locatorEvidenceSanitizer');

const {
    validateLocatorEvidence
} = require('../schemas/locatorEvidenceSchema');

const {
    validateLocatorSuggestionResponse
} = require('../schemas/locatorSuggestionResponseSchema');

const {
    MIN_STRATEGY_SCORE,
    getStrategyScore
} = require('./locatorCandidateScorer');


// ==========================================
// Validator Configuration
// ==========================================

const VALIDATOR_VERSION = '1.0.0';

const VALIDATION_TIMEOUT_MS = 5000;

const VALIDATION_STATUSES = Object.freeze({

    VALIDATED: 'VALIDATED',

    REJECTED: 'REJECTED',

    SKIPPED: 'SKIPPED'

});


// ==========================================
// Approved Local Attribute Mapping
// ==========================================

const STRATEGY_ATTRIBUTES = Object.freeze({

    DATA_TEST_ID: Object.freeze({
        property: 'dataTestId',
        attribute: 'data-testid'
    }),

    DATA_QA: Object.freeze({
        property: 'dataQa',
        attribute: 'data-qa'
    }),

    CSS_ID: Object.freeze({
        property: 'id',
        attribute: 'id'
    }),

    ARIA_LABEL: Object.freeze({
        property: 'ariaLabel',
        attribute: 'aria-label'
    }),

    CSS_NAME: Object.freeze({
        property: 'name',
        attribute: 'name'
    }),

    PLACEHOLDER: Object.freeze({
        property: 'placeholder',
        attribute: 'placeholder'
    })

});


// ==========================================
// Validator Error
// ==========================================

class LocatorSuggestionValidationError extends Error {

    constructor(code) {

        super(`Locator suggestion validation failed: ${code}`);

        this.name = 'LocatorSuggestionValidationError';

        this.code = code;

    }

}


// ==========================================
// Read Own Data Properties Only
// ==========================================

function readOwnDataProperty(object, key) {

    if (!object || typeof object !== 'object') {

        return undefined;

    }

    const descriptor = Object.getOwnPropertyDescriptor(
        object,
        key
    );

    if (
        !descriptor ||
        !Object.hasOwn(descriptor, 'value')
    ) {

        return undefined;

    }

    return descriptor.value;

}


// ==========================================
// Freeze Validated Evidence Snapshot
// ==========================================

function deepFreeze(value) {

    if (
        value &&
        typeof value === 'object'
    ) {

        for (const child of Object.values(value)) {

            deepFreeze(child);

        }

        Object.freeze(value);

    }

    return value;

}


// ==========================================
// Construct Restricted CSS Attribute Selector
// ==========================================

function buildCandidateSelector(strategy, attributes) {

    if (

        typeof strategy !== 'string' ||

        !Object.hasOwn(
            STRATEGY_ATTRIBUTES,
            strategy
        ) ||

        getStrategyScore(strategy) < MIN_STRATEGY_SCORE

    ) {

        return null;

    }

    const mapping = STRATEGY_ATTRIBUTES[strategy];

    const value = readOwnDataProperty(
        attributes,
        mapping.property
    );

    if (

        typeof value !== 'string' ||

        value.length === 0 ||

        value.length > 512 ||

        value !== value.trim() ||

        /[\u0000-\u001f\u007f-\u009f]/.test(value)

    ) {

        return null;

    }

    // Candidates already pass the sanitizer.
    // Encode each Unicode code point as a CSS
    // escape so attribute values cannot inject
    // selector operators or additional rules.

    let escapedValue = '';

    for (const character of value) {

        const codePoint = character.codePointAt(0);

        // Reject malformed Unicode surrogate data.
        if (
            codePoint >= 0xd800 &&
            codePoint <= 0xdfff
        ) {

            return null;

        }

        escapedValue +=
            `\\${codePoint.toString(16)} `;

    }

    return `[${mapping.attribute}="${escapedValue}"]`;

}


// ==========================================
// Standardized Validation Result
// ==========================================

function createValidationResult({

    testCaseId = null,

    candidateId = null,

    strategy = null,

    status = VALIDATION_STATUSES.REJECTED,

    reason = 'VALIDATION_FAILED'

} = {}) {

    return {

        validatorVersion: VALIDATOR_VERSION,

        testCaseId,

        candidateId,

        strategy,

        status,

        reason,

        requiresHumanApproval:

            status === VALIDATION_STATUSES.VALIDATED

    };

}


// ==========================================
// Bounded Browser Validation
// ==========================================

async function withValidationTimeout(operation) {

    let timer;

    try {

        return await Promise.race([

            Promise.resolve().then(operation),

            new Promise((resolve, reject) => {

                timer = setTimeout(

                    () => reject(

                        new LocatorSuggestionValidationError(
                            'VALIDATION_TIMEOUT'
                        )

                    ),

                    VALIDATION_TIMEOUT_MS

                );

            })

        ]);

    } finally {

        clearTimeout(timer);

    }

}


// ==========================================
// Preserve Local Candidate Mapping
// ==========================================

function createLocalCandidateSnapshot(evidence, payload) {

    const rawCandidates = readOwnDataProperty(
        evidence,
        'candidateElements'
    );

    if (

        !Array.isArray(rawCandidates) ||

        rawCandidates.length !== payload.candidates.length

    ) {

        throw new LocatorSuggestionValidationError(
            'INVALID_CANDIDATE_MAPPING'
        );

    }

    const snapshot = new Map();

    for (
        let index = 0;
        index < payload.candidates.length;
        index++
    ) {

        const candidate = payload.candidates[index];

        const rawCandidate = readOwnDataProperty(
            rawCandidates,
            String(index)
        );

        const expectedId =
            `CAND_${String(index + 1).padStart(3, '0')}`;

        if (

            candidate.candidateId !== expectedId ||

            !rawCandidate

        ) {

            throw new LocatorSuggestionValidationError(
                'INVALID_CANDIDATE_MAPPING'
            );

        }

        const tagName = readOwnDataProperty(
            rawCandidate,
            'tagName'
        );

        const attributes = readOwnDataProperty(
            rawCandidate,
            'attributes'
        );

        const selectors = new Map();

        const reviewAttributes = new Map();

        // Construct selectors only for strategies
        // approved by the existing sanitizer.

        for (
            const strategy of candidate.availableStrategies
        ) {

            const selector = buildCandidateSelector(
                strategy,
                attributes
            );
            if (selector) {

                selectors.set(strategy, selector);

                const mapping = STRATEGY_ATTRIBUTES[strategy];

                // Preserve readable attribute metadata
                // for local human review only.

                reviewAttributes.set(

                    strategy,

                    Object.freeze({

                        attribute: mapping.attribute,

                        value: readOwnDataProperty(
                            attributes,
                            mapping.property
                        )

                    })

                );

            }

        }

        // Preserve selectors internally.
        // Never include them in outbound evidence.

        snapshot.set(

            candidate.candidateId,

            {

                tagName,

                selectors,

                reviewAttributes,

                exactMatchStrategies:
                    [...candidate.exactMatchStrategies]

            }

        );

    }

    return snapshot;

}


// ==========================================
// Validate Browser DOM Target
// ==========================================

async function validateBrowserTarget({

    page,

    localCandidate,

    strategy,

    isCurrent

}) {

    if (!isCurrent()) {

        return 'PAGE_CONTEXT_CHANGED';

    }

    const suggestedSelector =
        localCandidate.selectors.get(strategy);

    if (!suggestedSelector) {

        return 'LOCAL_SELECTOR_UNAVAILABLE';

    }

    // Exact-match strategies act as local identity
    // anchors. Do not guess if anchors are missing.

    const anchorSelectors = [];

    for (
        const exactStrategy of
        localCandidate.exactMatchStrategies
    ) {

        const anchor =
            localCandidate.selectors.get(exactStrategy);

        if (!anchor) {

            return 'IDENTITY_ANCHOR_UNAVAILABLE';

        }

        anchorSelectors.push(anchor);

    }

    if (anchorSelectors.length === 0) {

        return 'INSUFFICIENT_TARGET_IDENTITY';

    }

    // Prefix the generated selector explicitly
    // as CSS, never as executable code.

    const targetLocator = page.locator(
        `css=${suggestedSelector}`
    );

    const targetCount = await targetLocator.count();

    if (targetCount === 0) {

        return 'TARGET_NOT_FOUND';

    }

    if (targetCount !== 1) {

        return 'TARGET_NOT_UNIQUE';

    }

    const anchorLocators = anchorSelectors.map(
        selector => page.locator(`css=${selector}`)
    );

    for (const anchorLocator of anchorLocators) {

        if (await anchorLocator.count() !== 1) {

            return 'IDENTITY_ANCHOR_NOT_UNIQUE';

        }

    }

    // Preserve the actual resolved element during
    // validation instead of repeatedly selecting
    // whichever element currently matches.

    const elementHandle =
        await targetLocator.elementHandle({
            timeout: VALIDATION_TIMEOUT_MS
        });

    if (!elementHandle) {

        return 'TARGET_NOT_FOUND';

    }

    try {

        // Verify exact DOM identity using a fixed,
        // locally written browser function.
        //
        // Selector strings are supplied as data.
        // No arbitrary AI-generated code executes.

        const verifyIdentity = () => elementHandle.evaluate(

            (element, context) => {

                if (

                    !element.isConnected ||

                    element.getRootNode() !== document ||

                    element.localName !== context.tagName

                ) {

                    return false;

                }

                return context.selectors.every(

                    selector => {

                        const matches =
                            document.querySelectorAll(selector);

                        return (

                            matches.length === 1 &&

                            matches[0] === element

                        );

                    }

                );

            },

            {

                tagName: localCandidate.tagName,

                selectors: [

                    suggestedSelector,

                    ...anchorSelectors

                ]

            }

        );

        if (!await verifyIdentity()) {

            return 'TARGET_IDENTITY_MISMATCH';

        }

        if (!await elementHandle.isVisible()) {

            return 'TARGET_NOT_VISIBLE';

        }

        if (!await elementHandle.isEnabled()) {

            return 'TARGET_NOT_ENABLED';

        }

        // Recheck browser context and uniqueness
        // before returning a validated decision.

        if (!isCurrent()) {

            return 'PAGE_CONTEXT_CHANGED';

        }

        if (await targetLocator.count() !== 1) {

            return 'TARGET_CHANGED_DURING_VALIDATION';

        }

        for (const anchorLocator of anchorLocators) {

            if (await anchorLocator.count() !== 1) {

                return 'TARGET_CHANGED_DURING_VALIDATION';

            }

        }

        if (!await verifyIdentity()) {

            return 'TARGET_CHANGED_DURING_VALIDATION';

        }

        if (!isCurrent()) {

            return 'PAGE_CONTEXT_CHANGED';

        }

        return 'VALIDATION_SUCCESSFUL';

    } finally {

        // Always release browser element handles.
        // Do not expose browser cleanup errors.

        try {

            await elementHandle.dispose();

        } catch {

            // Cleanup failure is intentionally
            // not included in the result.

        }

    }

}


// ==========================================
// Prepare One-Time Validation Context
// ==========================================

function createLocatorValidationContext(page, evidence) {

    let payload;

    let localCandidates;

    try {

        // Build sanitized evidence using the same
        // production sanitizer and schema.

        payload = sanitizeLocatorEvidence(evidence);

        if (validateLocatorEvidence(payload) === false) {

            throw new Error('Invalid evidence');

        }

        // Prepare local selectors before AI
        // communication and freeze AI evidence.

        localCandidates =
            createLocalCandidateSnapshot(
                evidence,
                payload
            );

        payload = deepFreeze(payload);

    } catch {

        throw new LocatorSuggestionValidationError(
            'INVALID_LOCATOR_EVIDENCE'
        );

    }

    if (

        !page ||

        typeof page.locator !== 'function' ||

        typeof page.isClosed !== 'function' ||

        typeof page.url !== 'function' ||

        typeof page.mainFrame !== 'function' ||

        typeof page.on !== 'function' ||

        typeof page.off !== 'function' ||

        page.isClosed()

    ) {

        throw new LocatorSuggestionValidationError(
            'INVALID_BROWSER_PAGE'
        );

    }

    const originalUrl = page.url();

    const originalMainFrame = page.mainFrame();

    let navigationDetected = false;

    let disposed = false;

    let used = false;

    // Invalidate evidence when the main frame
    // navigates, including same-URL reloads.

    const navigationHandler = frame => {

        if (frame === originalMainFrame) {

            navigationDetected = true;

        }

    };

    page.on('framenavigated', navigationHandler);


    function isCurrent() {

        return (

            !disposed &&

            !navigationDetected &&

            !page.isClosed() &&

            page.url() === originalUrl

        );

    }


    function dispose() {

        if (disposed) {

            return;

        }

        disposed = true;

        localCandidates.clear();

        page.off(
            'framenavigated',
            navigationHandler
        );

    }


    // ======================================
    // Validate AI Suggestion
    // ======================================

    async function validateSuggestion(suggestion) {

        const base = {

            testCaseId: payload.testCaseId

        };

        if (disposed || used) {

            return createValidationResult({

                ...base,

                reason: 'VALIDATION_CONTEXT_UNAVAILABLE'

            });

        }

        // Context cannot be reused or executed
        // concurrently with a second suggestion.

        used = true;

        try {

            try {

                // Revalidate the AI response using
                // the original evidence snapshot.

                validateLocatorSuggestionResponse(
                    suggestion,
                    payload
                );

            } catch {

                return createValidationResult({

                    ...base,

                    reason: 'INVALID_AI_SUGGESTION'

                });

            }

            if (suggestion.decision === 'ABSTAIN') {

                return createValidationResult({

                    ...base,

                    status: VALIDATION_STATUSES.SKIPPED,

                    reason: 'AI_ABSTAINED'

                });

            }

            const candidateId = suggestion.candidateId;

            const strategy = suggestion.strategy;

            const resultContext = {

                ...base,

                candidateId,

                strategy

            };

            if (!isCurrent()) {

                return createValidationResult({

                    ...resultContext,

                    reason: 'PAGE_CONTEXT_CHANGED'

                });

            }

            const localCandidate =
                localCandidates.get(candidateId);

            if (!localCandidate) {

                return createValidationResult({

                    ...resultContext,

                    reason: 'LOCAL_CANDIDATE_UNAVAILABLE'

                });

            }

            const reason = await withValidationTimeout(

                () => validateBrowserTarget({

                    page,

                    localCandidate,

                    strategy,

                    isCurrent

                })

            );

            const result = createValidationResult({

                ...resultContext,

                status:

                    reason === 'VALIDATION_SUCCESSFUL'

                        ? VALIDATION_STATUSES.VALIDATED

                        : VALIDATION_STATUSES.REJECTED,

                reason

            });


            // Register human review information only
            // after successful browser validation.

            if (
                result.status === VALIDATION_STATUSES.VALIDATED
            ) {

                const reviewAttribute =
                    localCandidate.reviewAttributes.get(strategy);

                const proposal = Object.freeze({

                    proposalId: randomUUID(),

                    validatorVersion: VALIDATOR_VERSION,

                    validatedAt: new Date().toISOString(),

                    testCaseId: result.testCaseId,

                    candidateId,

                    strategy,

                    elementTag: localCandidate.tagName,

                    attribute: reviewAttribute.attribute,

                    attributeValue: reviewAttribute.value,

                    selector: localCandidate.selectors.get(strategy),

                    identitySelectors: Object.freeze(

                        localCandidate.exactMatchStrategies.map(

                            exactStrategy =>
                                localCandidate.selectors.get(
                                    exactStrategy
                                )

                        )

                    ),

                    requiresHumanApproval: true

                });

                // Prevent alteration of validated result.

                Object.freeze(result);

                // Associate proposal with actual result
                // object instead of trusting public fields.

                validatedReviewProposals.set(
                    result,
                    proposal
                );

            }

            return result;

        } catch (error) {

            return createValidationResult({

                ...base,

                reason:

                    error instanceof
                        LocatorSuggestionValidationError &&

                        error.code === 'VALIDATION_TIMEOUT'

                        ? 'VALIDATION_TIMEOUT'

                        : 'BROWSER_VALIDATION_FAILED'

            });

        } finally {

            dispose();

        }

    }


    return Object.freeze({

        payload,

        validateSuggestion,

        dispose

    });

}

// ==========================================
// Consume Validated Local Review Proposal
// ==========================================
// Returns private local review information.
//
// Do not transmit this proposal to Gemini,
// automated external reports or shared logs.
//
// Each proposal can only be consumed once.
// ==========================================

function consumeValidatedReviewProposal(result) {

    if (
        !result ||
        typeof result !== 'object'
    ) {

        return null;

    }

    const proposal =
        validatedReviewProposals.get(result);

    if (!proposal) {

        return null;

    }

    // Prevent duplicate proposal consumption.

    validatedReviewProposals.delete(result);

    return proposal;

}
// ==========================================
// Export Reusable Validator Components
// ==========================================

module.exports = {

    VALIDATOR_VERSION,

    VALIDATION_TIMEOUT_MS,

    VALIDATION_STATUSES,

    STRATEGY_ATTRIBUTES,

    LocatorSuggestionValidationError,

    buildCandidateSelector,

    createValidationResult,

    createLocatorValidationContext,

    consumeValidatedReviewProposal

};
