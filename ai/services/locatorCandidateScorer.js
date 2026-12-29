'use strict';

// ==========================================
// Local Locator Candidate Scoring Engine
// ==========================================
// Purpose:
// Evaluate sanitized locator candidates using
// deterministic rules before AI communication.
//
// Security:
// - No raw locator values.
// - No browser DOM content.
// - No external API calls.
// - No automatic locator replacement.
//
// Important:
// Scores represent strategy preference,
// not probability of target correctness.
// ==========================================

const {
    validateLocatorEvidence
} = require('../schemas/locatorEvidenceSchema');

// ==========================================
// Engine Configuration
// ==========================================

const SCORER_VERSION = '1.0.0';

const MIN_STRATEGY_SCORE = 55;

// Strategy preference configuration.

const STRATEGY_SCORES = Object.freeze({
    DATA_TEST_ID: 100,
    DATA_QA: 95,
    CSS_ID: 85,
    ARIA_LABEL: 75,
    CSS_NAME: 65,
    PLACEHOLDER: 55,
    ROLE: 30,
    CSS_TYPE: 10
});

// ==========================================
// Scoring Decision Statuses
// ==========================================

const SCORING_STATUSES = Object.freeze({
    REVIEW_REQUIRED: 'REVIEW_REQUIRED',
    ABSTAINED: 'ABSTAINED'
});

// ==========================================
// Standardized Decision Reasons
// ==========================================

const SCORING_REASONS = Object.freeze({
    NO_CANDIDATES:
        'NO_CANDIDATES',

    ORIGINAL_LOCATOR_UNAVAILABLE:
        'ORIGINAL_LOCATOR_UNAVAILABLE',

    INSUFFICIENT_TARGET_EVIDENCE:
        'INSUFFICIENT_TARGET_EVIDENCE',

    AMBIGUOUS_TARGET_EVIDENCE:
        'AMBIGUOUS_TARGET_EVIDENCE',

    CANDIDATE_NOT_VISIBLE:
        'CANDIDATE_NOT_VISIBLE',

    CANDIDATE_NOT_ENABLED:
        'CANDIDATE_NOT_ENABLED',

    NO_USABLE_ALTERNATIVE:
        'NO_USABLE_ALTERNATIVE',

    TARGET_REVIEW_REQUIRED:
        'TARGET_REVIEW_REQUIRED',

    ACTIONABILITY_REVIEW_REQUIRED:
        'ACTIONABILITY_REVIEW_REQUIRED'
});

// ==========================================
// Actionability Failure Categories
// ==========================================

// These failures may indicate application
// state problems rather than broken selectors.
//
// Do not suggest changing the locator simply
// to bypass the original application behavior.

const ACTIONABILITY_FAILURE_TYPES = Object.freeze([
    'ELEMENT_DETACHED',
    'ELEMENT_OBSTRUCTED',
    'ELEMENT_NOT_VISIBLE',
    'ELEMENT_NOT_ENABLED',
    'ELEMENT_NOT_STABLE'
]);

// ==========================================
// Retrieve Strategy Score
// ==========================================

function getStrategyScore(strategy) {

    if (
        typeof strategy !== 'string' ||
        !Object.hasOwn(STRATEGY_SCORES, strategy)
    ) {
        return 0;
    }

    return STRATEGY_SCORES[strategy];
}

// ==========================================
// Rank Available Alternative Strategies
// ==========================================

// Exclude:
// - Existing exact-match strategies.
// - Generic role-only strategies.
// - Generic CSS type strategies.
//
// A replacement must provide a potentially
// useful alternative to the original locator.

function rankAlternativeStrategies(candidate) {

    return candidate.availableStrategies

        .filter(strategy =>
            !candidate.exactMatchStrategies.includes(
                strategy
            )
        )

        .map(strategy => ({
            strategy,
            score: getStrategyScore(strategy)
        }))

        .filter(entry =>
            entry.score >= MIN_STRATEGY_SCORE
        )

        .sort((first, second) => {

            if (second.score !== first.score) {
                return second.score - first.score;
            }

            // Deterministic ordering.

            if (first.strategy < second.strategy) {
                return -1;
            }

            if (first.strategy > second.strategy) {
                return 1;
            }

            return 0;

        });
}

// ==========================================
// Evaluate Individual Candidate
// ==========================================

function evaluateCandidate(candidate) {

    const alternativeStrategies =
        rankAlternativeStrategies(candidate);

    const hasExactMatchEvidence =
        candidate.exactMatchStrategies.length > 0;

    let eligible = false;

    let reason;

    // Candidate must have original locator
    // match evidence before further review.

    if (!hasExactMatchEvidence) {

        reason =
            SCORING_REASONS.INSUFFICIENT_TARGET_EVIDENCE;

    } else if (!candidate.visible) {

        reason =
            SCORING_REASONS.CANDIDATE_NOT_VISIBLE;

    } else if (!candidate.enabled) {

        reason =
            SCORING_REASONS.CANDIDATE_NOT_ENABLED;

    } else if (alternativeStrategies.length === 0) {

        reason =
            SCORING_REASONS.NO_USABLE_ALTERNATIVE;

    } else {

        eligible = true;

        reason =
            SCORING_REASONS.TARGET_REVIEW_REQUIRED;

    }

    return {
        candidateId: candidate.candidateId,

        elementCategory: candidate.elementCategory,

        visible: candidate.visible,

        enabled: candidate.enabled,

        hasExactMatchEvidence,

        eligible,

        reason,

        score: eligible
            ? alternativeStrategies[0].score
            : 0,

        alternativeStrategies
    };
}

// ==========================================
// Create Standardized Scoring Result
// ==========================================

function createScoringResult(
    payload,
    evaluatedCandidates,
    status,
    reason,
    reviewCandidateId = null
) {

    return {
        scorerVersion: SCORER_VERSION,

        testCaseId: payload.testCaseId,

        failureType: payload.failureType,

        status,

        reason,

        candidateCount:
            evaluatedCandidates.length,

        exactMatchCandidateCount:
            evaluatedCandidates.filter(
                candidate =>
                    candidate.hasExactMatchEvidence
            ).length,

        eligibleCandidateCount:
            evaluatedCandidates.filter(
                candidate => candidate.eligible
            ).length,

        reviewCandidateId,

        requiresBrowserValidation:
            status === SCORING_STATUSES.REVIEW_REQUIRED,

        requiresHumanApproval:
            status === SCORING_STATUSES.REVIEW_REQUIRED,

        candidates: evaluatedCandidates
    };
}

// ==========================================
// Main Candidate Scoring Workflow
// ==========================================

function scoreLocatorCandidates(payload) {

    // Validate the complete input payload
    // before evaluating any candidate.

    validateLocatorEvidence(payload);

    // Evaluate candidates without mutating
    // the original sanitized evidence.

    const evaluatedCandidates =
        payload.candidates.map(evaluateCandidate);

    // --------------------------------------
    // Rule 1: No collected candidates
    // --------------------------------------

    if (evaluatedCandidates.length === 0) {

        return createScoringResult(
            payload,
            evaluatedCandidates,
            SCORING_STATUSES.ABSTAINED,
            SCORING_REASONS.NO_CANDIDATES
        );

    }

    // --------------------------------------
    // Rule 2: Original locator unavailable
    // --------------------------------------

    if (!payload.originalLocatorAvailable) {

        return createScoringResult(
            payload,
            evaluatedCandidates,
            SCORING_STATUSES.ABSTAINED,
            SCORING_REASONS.ORIGINAL_LOCATOR_UNAVAILABLE
        );

    }

    // --------------------------------------
    // Rule 3: Actionability-related failure
    // --------------------------------------

    if (
        ACTIONABILITY_FAILURE_TYPES.includes(
            payload.failureType
        )
    ) {

        return createScoringResult(
            payload,
            evaluatedCandidates,
            SCORING_STATUSES.ABSTAINED,
            SCORING_REASONS.ACTIONABILITY_REVIEW_REQUIRED
        );

    }

    // --------------------------------------
    // Rule 4: Check target identity evidence
    // --------------------------------------

    const matchingCandidates =
        evaluatedCandidates.filter(
            candidate =>
                candidate.hasExactMatchEvidence
        );

    if (matchingCandidates.length === 0) {

        return createScoringResult(
            payload,
            evaluatedCandidates,
            SCORING_STATUSES.ABSTAINED,
            SCORING_REASONS.INSUFFICIENT_TARGET_EVIDENCE
        );

    }

    // --------------------------------------
    // Rule 5: Reject ambiguous matches
    // --------------------------------------
    // Count all matching candidates, including
    // hidden and disabled candidates.
    //
    // Visibility must not resolve ambiguity
    // about the intended target.

    if (matchingCandidates.length > 1) {

        return createScoringResult(
            payload,
            evaluatedCandidates,
            SCORING_STATUSES.ABSTAINED,
            SCORING_REASONS.AMBIGUOUS_TARGET_EVIDENCE
        );

    }

    // --------------------------------------
    // Rule 6: Evaluate unique matching candidate
    // --------------------------------------

    const reviewCandidate =
        matchingCandidates[0];

    if (!reviewCandidate.eligible) {

        return createScoringResult(
            payload,
            evaluatedCandidates,
            SCORING_STATUSES.ABSTAINED,
            reviewCandidate.reason
        );

    }

    // --------------------------------------
    // Rule 7: Return candidate for review
    // --------------------------------------
    // This is not an approved replacement.
    //
    // Browser validation and independent
    // target identity verification are
    // still required.

    return createScoringResult(
        payload,
        evaluatedCandidates,
        SCORING_STATUSES.REVIEW_REQUIRED,
        SCORING_REASONS.TARGET_REVIEW_REQUIRED,
        reviewCandidate.candidateId
    );
}

// ==========================================
// Export Reusable Components
// ==========================================

module.exports = {
    SCORER_VERSION,
    MIN_STRATEGY_SCORE,
    STRATEGY_SCORES,
    SCORING_STATUSES,
    SCORING_REASONS,
    ACTIONABILITY_FAILURE_TYPES,
    getStrategyScore,
    scoreLocatorCandidates
};