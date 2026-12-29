'use strict';

// ==========================================
// Locator Candidate Scoring Unit Tests
// ==========================================
// Purpose:
// Validate deterministic candidate scoring,
// eligibility, ambiguity handling and security.
//
// No browser execution.
// No external AI API calls.
// No source code modification.
// ==========================================

const test = require('node:test');
const assert = require('node:assert/strict');

const {
    SCORER_VERSION,
    MIN_STRATEGY_SCORE,
    STRATEGY_SCORES,
    SCORING_STATUSES,
    SCORING_REASONS,
    ACTIONABILITY_FAILURE_TYPES,
    getStrategyScore,
    scoreLocatorCandidates
} = require('../ai/services/locatorCandidateScorer');

const {
    sanitizeLocatorEvidence
} = require('../ai/collectors/locatorEvidenceSanitizer');

// ==========================================
// Reusable Candidate Factory
// ==========================================

function createCandidate(index = 0, overrides = {}) {

    return {
        candidateId:
            `CAND_${String(index + 1).padStart(3, '0')}`,

        elementCategory: 'button',

        visible: true,

        enabled: true,

        availableStrategies: [
            'DATA_QA',
            'CSS_ID'
        ],

        exactMatchStrategies: [
            'CSS_ID'
        ],

        ...overrides
    };

}

// ==========================================
// Reusable Payload Factory
// ==========================================

function createPayload(
    candidates = [createCandidate()],
    overrides = {}
) {

    return {
        schemaVersion: '1.0.0',

        testCaseId: 'TC_LOGIN_001',

        module: 'LOGIN',

        status: 'failed',

        failureType: 'ELEMENT_NOT_FOUND',

        confidence: 'HIGH',

        originalLocatorAvailable: true,

        candidateCount: candidates.length,

        candidates,

        ...overrides
    };

}

// ==========================================
// Reusable Abstention Assertion
// ==========================================

function assertAbstained(result, expectedReason) {

    assert.equal(
        result.status,
        SCORING_STATUSES.ABSTAINED
    );

    assert.equal(
        result.reason,
        expectedReason
    );

    assert.equal(
        result.reviewCandidateId,
        null
    );

    assert.equal(
        result.requiresBrowserValidation,
        false
    );

    assert.equal(
        result.requiresHumanApproval,
        false
    );

}

// ==========================================
// SECTION 1: Configuration Validation
// ==========================================

test('TC_AI_LCS_001 | Verify scorer version', () => {

    assert.equal(
        SCORER_VERSION,
        '1.0.0'
    );

});

test('TC_AI_LCS_002 | Verify minimum strategy score', () => {

    assert.equal(
        MIN_STRATEGY_SCORE,
        55
    );

});

test('TC_AI_LCS_003 | Verify approved strategy scores', () => {

    assert.deepEqual(
        STRATEGY_SCORES,
        {
            DATA_TEST_ID: 100,
            DATA_QA: 95,
            CSS_ID: 85,
            ARIA_LABEL: 75,
            CSS_NAME: 65,
            PLACEHOLDER: 55,
            ROLE: 30,
            CSS_TYPE: 10
        }
    );

});

test('TC_AI_LCS_004 | Verify immutable scoring configuration', () => {

    assert.equal(
        Object.isFrozen(STRATEGY_SCORES),
        true
    );

    assert.equal(
        Object.isFrozen(SCORING_STATUSES),
        true
    );

    assert.equal(
        Object.isFrozen(SCORING_REASONS),
        true
    );

    assert.equal(
        Object.isFrozen(ACTIONABILITY_FAILURE_TYPES),
        true
    );

    assert.throws(
        () => {
            STRATEGY_SCORES.DATA_QA = 999;
        },
        TypeError
    );

});

test('TC_AI_LCS_005 | Retrieve approved strategy scores', () => {

    for (
        const [strategy, score]
        of Object.entries(STRATEGY_SCORES)
    ) {

        assert.equal(
            getStrategyScore(strategy),
            score
        );

    }

});

test('TC_AI_LCS_006 | Reject unknown and invalid strategies', () => {

    const invalidStrategies = [
        'UNKNOWN',
        'data_qa',
        'constructor',
        '__proto__',
        'toString',
        null,
        undefined,
        100,
        {},
        []
    ];

    for (const strategy of invalidStrategies) {

        assert.equal(
            getStrategyScore(strategy),
            0
        );

    }

});

// ==========================================
// SECTION 2: Positive Scoring Scenarios
// ==========================================

test('TC_AI_LCS_007 | Review a unique matching candidate', () => {

    const result =
        scoreLocatorCandidates(createPayload());

    assert.equal(
        result.status,
        SCORING_STATUSES.REVIEW_REQUIRED
    );

    assert.equal(
        result.reason,
        SCORING_REASONS.TARGET_REVIEW_REQUIRED
    );

    assert.equal(
        result.reviewCandidateId,
        'CAND_001'
    );

    assert.equal(
        result.requiresBrowserValidation,
        true
    );

    assert.equal(
        result.requiresHumanApproval,
        true
    );

});

test('TC_AI_LCS_008 | Rank alternatives by strategy preference', () => {

    const candidate = createCandidate(0, {

        availableStrategies: [
            'PLACEHOLDER',
            'CSS_NAME',
            'CSS_ID',
            'DATA_QA',
            'ARIA_LABEL',
            'DATA_TEST_ID'
        ]

    });

    const result = scoreLocatorCandidates(
        createPayload([candidate])
    );

    assert.deepEqual(
        result.candidates[0].alternativeStrategies,
        [
            {
                strategy: 'DATA_TEST_ID',
                score: 100
            },
            {
                strategy: 'DATA_QA',
                score: 95
            },
            {
                strategy: 'ARIA_LABEL',
                score: 75
            },
            {
                strategy: 'CSS_NAME',
                score: 65
            },
            {
                strategy: 'PLACEHOLDER',
                score: 55
            }
        ]
    );

    assert.equal(
        result.candidates[0].score,
        100
    );

});

test('TC_AI_LCS_009 | Exclude original exact-match strategy', () => {

    const result =
        scoreLocatorCandidates(createPayload());

    assert.deepEqual(
        result.candidates[0].alternativeStrategies,
        [
            {
                strategy: 'DATA_QA',
                score: 95
            }
        ]
    );

});

test('TC_AI_LCS_010 | Exclude generic low-score strategies', () => {

    const candidate = createCandidate(0, {

        availableStrategies: [
            'CSS_ID',
            'DATA_QA',
            'ROLE',
            'CSS_TYPE'
        ]

    });

    const result = scoreLocatorCandidates(
        createPayload([candidate])
    );

    assert.deepEqual(
        result.candidates[0].alternativeStrategies,
        [
            {
                strategy: 'DATA_QA',
                score: 95
            }
        ]
    );

});

test('TC_AI_LCS_011 | Accept minimum strategy score boundary', () => {

    const candidate = createCandidate(0, {

        availableStrategies: [
            'CSS_ID',
            'PLACEHOLDER'
        ]

    });

    const result = scoreLocatorCandidates(
        createPayload([candidate])
    );

    assert.equal(
        result.status,
        SCORING_STATUSES.REVIEW_REQUIRED
    );

    assert.equal(
        result.candidates[0].score,
        55
    );

});

test('TC_AI_LCS_012 | Calculate candidate summary correctly', () => {

    const candidates = [

        createCandidate(0, {
            exactMatchStrategies: []
        }),

        createCandidate(1),

        createCandidate(2, {
            exactMatchStrategies: []
        })

    ];

    const result = scoreLocatorCandidates(
        createPayload(candidates)
    );

    assert.equal(result.candidateCount, 3);
    assert.equal(result.exactMatchCandidateCount, 1);
    assert.equal(result.eligibleCandidateCount, 1);
    assert.equal(result.reviewCandidateId, 'CAND_002');

});

// ==========================================
// SECTION 3: Insufficient Evidence
// ==========================================

test('TC_AI_LCS_013 | Abstain when no candidates exist', () => {

    const result = scoreLocatorCandidates(
        createPayload([])
    );

    assertAbstained(
        result,
        SCORING_REASONS.NO_CANDIDATES
    );

});

test('TC_AI_LCS_014 | Abstain when original locator is unavailable', () => {

    const result = scoreLocatorCandidates(

        createPayload(
            [
                createCandidate(0, {
                    exactMatchStrategies: []
                })
            ],
            {
                originalLocatorAvailable: false
            }
        )

    );

    assertAbstained(
        result,
        SCORING_REASONS.ORIGINAL_LOCATOR_UNAVAILABLE
    );

});

test('TC_AI_LCS_015 | Abstain without exact target evidence', () => {

    const candidate = createCandidate(0, {
        exactMatchStrategies: []
    });

    const result = scoreLocatorCandidates(
        createPayload([candidate])
    );

    assertAbstained(
        result,
        SCORING_REASONS.INSUFFICIENT_TARGET_EVIDENCE
    );

});

test('TC_AI_LCS_016 | Do not select unrelated high-score candidate', () => {

    const candidates = [

        createCandidate(0, {

            availableStrategies: [
                'DATA_TEST_ID',
                'DATA_QA'
            ],

            exactMatchStrategies: []

        }),

        createCandidate(1, {

            availableStrategies: [
                'CSS_ID',
                'PLACEHOLDER'
            ]

        })

    ];

    const result = scoreLocatorCandidates(
        createPayload(candidates)
    );

    assert.equal(
        result.reviewCandidateId,
        'CAND_002'
    );

    assert.equal(
        result.candidates[0].eligible,
        false
    );

    assert.equal(
        result.candidates[0].score,
        0
    );

});

test('TC_AI_LCS_017 | Abstain when no alternative strategy exists', () => {

    const candidate = createCandidate(0, {

        availableStrategies: ['CSS_ID']

    });

    const result = scoreLocatorCandidates(
        createPayload([candidate])
    );

    assertAbstained(
        result,
        SCORING_REASONS.NO_USABLE_ALTERNATIVE
    );

});

test('TC_AI_LCS_018 | Abstain when only weak alternatives exist', () => {

    const candidate = createCandidate(0, {

        availableStrategies: [
            'CSS_ID',
            'ROLE',
            'CSS_TYPE'
        ]

    });

    const result = scoreLocatorCandidates(
        createPayload([candidate])
    );

    assertAbstained(
        result,
        SCORING_REASONS.NO_USABLE_ALTERNATIVE
    );

});

test('TC_AI_LCS_019 | Abstain when all strategies are exact matches', () => {

    const candidate = createCandidate(0, {

        availableStrategies: ['CSS_ID'],

        exactMatchStrategies: ['CSS_ID']

    });

    const result = scoreLocatorCandidates(
        createPayload([candidate])
    );

    assertAbstained(
        result,
        SCORING_REASONS.NO_USABLE_ALTERNATIVE
    );

});

// ==========================================
// SECTION 4: Ambiguity Handling
// ==========================================

test('TC_AI_LCS_020 | Reject multiple matching candidates', () => {

    const result = scoreLocatorCandidates(

        createPayload([
            createCandidate(0),
            createCandidate(1)
        ])

    );

    assertAbstained(
        result,
        SCORING_REASONS.AMBIGUOUS_TARGET_EVIDENCE
    );

    assert.equal(
        result.exactMatchCandidateCount,
        2
    );

});

test('TC_AI_LCS_021 | Do not resolve ambiguity using higher strategy score', () => {

    const candidates = [

        createCandidate(0, {

            availableStrategies: [
                'CSS_ID',
                'DATA_TEST_ID'
            ]

        }),

        createCandidate(1, {

            availableStrategies: [
                'CSS_ID',
                'PLACEHOLDER'
            ]

        })

    ];

    const result = scoreLocatorCandidates(
        createPayload(candidates)
    );

    assertAbstained(
        result,
        SCORING_REASONS.AMBIGUOUS_TARGET_EVIDENCE
    );

});

test('TC_AI_LCS_022 | Count hidden matches during ambiguity checks', () => {

    const result = scoreLocatorCandidates(

        createPayload([
            createCandidate(0),
            createCandidate(1, {
                visible: false
            })
        ])

    );

    assertAbstained(
        result,
        SCORING_REASONS.AMBIGUOUS_TARGET_EVIDENCE
    );

    assert.equal(
        result.exactMatchCandidateCount,
        2
    );

    assert.equal(
        result.eligibleCandidateCount,
        1
    );

});

test('TC_AI_LCS_023 | Count disabled matches during ambiguity checks', () => {

    const result = scoreLocatorCandidates(

        createPayload([
            createCandidate(0),
            createCandidate(1, {
                enabled: false
            })
        ])

    );

    assertAbstained(
        result,
        SCORING_REASONS.AMBIGUOUS_TARGET_EVIDENCE
    );

});

test('TC_AI_LCS_024 | Count matches without alternative strategies', () => {

    const result = scoreLocatorCandidates(

        createPayload([

            createCandidate(0),

            createCandidate(1, {
                availableStrategies: ['CSS_ID']
            })

        ])

    );

    assertAbstained(
        result,
        SCORING_REASONS.AMBIGUOUS_TARGET_EVIDENCE
    );

});

// ==========================================
// SECTION 5: Candidate State Validation
// ==========================================

test('TC_AI_LCS_025 | Reject hidden matching candidate', () => {

    const result = scoreLocatorCandidates(

        createPayload([
            createCandidate(0, {
                visible: false
            })
        ])

    );

    assertAbstained(
        result,
        SCORING_REASONS.CANDIDATE_NOT_VISIBLE
    );

    assert.equal(
        result.candidates[0].score,
        0
    );

});

test('TC_AI_LCS_026 | Reject disabled matching candidate', () => {

    const result = scoreLocatorCandidates(

        createPayload([
            createCandidate(0, {
                enabled: false
            })
        ])

    );

    assertAbstained(
        result,
        SCORING_REASONS.CANDIDATE_NOT_ENABLED
    );

});

test('TC_AI_LCS_027 | Preserve actionability failure priority', () => {

    const expectedFailureTypes = [
        'ELEMENT_DETACHED',
        'ELEMENT_OBSTRUCTED',
        'ELEMENT_NOT_VISIBLE',
        'ELEMENT_NOT_ENABLED',
        'ELEMENT_NOT_STABLE'
    ];

    assert.deepEqual(
        ACTIONABILITY_FAILURE_TYPES,
        expectedFailureTypes
    );

    for (const failureType of expectedFailureTypes) {

        const result = scoreLocatorCandidates(

            createPayload(
                [createCandidate()],
                { failureType }
            )

        );

        assertAbstained(
            result,
            SCORING_REASONS.ACTIONABILITY_REVIEW_REQUIRED
        );

    }

});

test('TC_AI_LCS_028 | Review supported non-actionability failure categories', () => {

    const failureTypes = [
        'INVALID_SELECTOR',
        'STRICT_MODE_VIOLATION',
        'ELEMENT_NOT_FOUND',
        'LOCATOR_TIMEOUT'
    ];

    for (const failureType of failureTypes) {

        const result = scoreLocatorCandidates(

            createPayload(
                [createCandidate()],
                { failureType }
            )

        );

        assert.equal(
            result.status,
            SCORING_STATUSES.REVIEW_REQUIRED
        );

        assert.equal(
            result.requiresBrowserValidation,
            true
        );

    }

});

test('TC_AI_LCS_029 | Support timed-out execution status', () => {

    const result = scoreLocatorCandidates(

        createPayload(
            [createCandidate()],
            {
                status: 'timedOut',
                failureType: 'LOCATOR_TIMEOUT'
            }
        )

    );

    assert.equal(
        result.status,
        SCORING_STATUSES.REVIEW_REQUIRED
    );

});

// ==========================================
// SECTION 6: Input Security Validation
// ==========================================

test('TC_AI_LCS_030 | Reject invalid payload objects', () => {

    const invalidPayloads = [
        null,
        undefined,
        [],
        'invalid',
        100,
        {}
    ];

    for (const payload of invalidPayloads) {

        assert.throws(
            () => scoreLocatorCandidates(payload),
            /Invalid AI locator payload/
        );

    }

});

test('TC_AI_LCS_031 | Reject unexpected raw locator fields', () => {

    const payload = createPayload(
        [createCandidate()],
        {
            rawLocator: '#private-customer-button'
        }
    );

    assert.throws(
        () => scoreLocatorCandidates(payload),
        /Invalid AI locator payload/
    );

});

test('TC_AI_LCS_032 | Reject unexpected raw candidate attributes', () => {

    const candidate = createCandidate(0, {

        rawAttributes: {
            password: 'DummyPrivatePassword123'
        }

    });

    assert.throws(

        () => scoreLocatorCandidates(
            createPayload([candidate])
        ),

        /Invalid AI locator payload/

    );

});

test('TC_AI_LCS_033 | Reject unapproved strategy values', () => {

    const candidate = createCandidate(0, {

        availableStrategies: [
            'CSS_ID',
            'EXECUTE_JAVASCRIPT'
        ]

    });

    assert.throws(

        () => scoreLocatorCandidates(
            createPayload([candidate])
        ),

        /Invalid AI locator payload/

    );

});

test('TC_AI_LCS_034 | Reject inconsistent exact-match evidence', () => {

    const candidate = createCandidate(0, {

        availableStrategies: ['DATA_QA'],

        exactMatchStrategies: ['CSS_ID']

    });

    assert.throws(

        () => scoreLocatorCandidates(
            createPayload([candidate])
        ),

        /Invalid AI locator payload/

    );

});

test('TC_AI_LCS_035 | Reject candidate getters without executing them', () => {

    const candidate = createCandidate();

    let getterExecuted = false;

    Object.defineProperty(
        candidate,
        'visible',
        {
            enumerable: true,

            get() {

                getterExecuted = true;

                return true;

            }
        }
    );

    assert.throws(

        () => scoreLocatorCandidates(
            createPayload([candidate])
        ),

        /Invalid AI locator payload/

    );

    assert.equal(
        getterExecuted,
        false
    );

});

// ==========================================
// SECTION 7: Integrity and Boundaries
// ==========================================

test('TC_AI_LCS_036 | Preserve original evidence without mutation', () => {

    const payload = createPayload();

    const snapshot =
        structuredClone(payload);

    for (const candidate of payload.candidates) {

        Object.freeze(
            candidate.availableStrategies
        );

        Object.freeze(
            candidate.exactMatchStrategies
        );

        Object.freeze(candidate);

    }

    Object.freeze(payload.candidates);
    Object.freeze(payload);

    scoreLocatorCandidates(payload);

    assert.deepEqual(
        payload,
        snapshot
    );

});

test('TC_AI_LCS_037 | Generate deterministic scoring results', () => {

    const payload = createPayload();

    const firstResult =
        scoreLocatorCandidates(payload);

    const secondResult =
        scoreLocatorCandidates(payload);

    assert.deepEqual(
        firstResult,
        secondResult
    );

});

test('TC_AI_LCS_038 | Support maximum candidate collection', () => {

    const candidates = Array.from(

        { length: 30 },

        (_, index) => createCandidate(index, {

            exactMatchStrategies:
                index === 29
                    ? ['CSS_ID']
                    : []

        })

    );

    const result = scoreLocatorCandidates(
        createPayload(candidates)
    );

    assert.equal(
        result.candidateCount,
        30
    );

    assert.equal(
        result.exactMatchCandidateCount,
        1
    );

    assert.equal(
        result.eligibleCandidateCount,
        1
    );

    assert.equal(
        result.reviewCandidateId,
        'CAND_030'
    );

});

test('TC_AI_LCS_039 | Verify restricted scoring result structure', () => {

    const result =
        scoreLocatorCandidates(createPayload());

    assert.deepEqual(

        Object.keys(result).sort(),

        [
            'scorerVersion',
            'testCaseId',
            'failureType',
            'status',
            'reason',
            'candidateCount',
            'exactMatchCandidateCount',
            'eligibleCandidateCount',
            'reviewCandidateId',
            'requiresBrowserValidation',
            'requiresHumanApproval',
            'candidates'
        ].sort()

    );

    assert.deepEqual(

        Object.keys(result.candidates[0]).sort(),

        [
            'candidateId',
            'elementCategory',
            'visible',
            'enabled',
            'hasExactMatchEvidence',
            'eligible',
            'reason',
            'score',
            'alternativeStrategies'
        ].sort()

    );

});

// ==========================================
// SECTION 8: Sanitizer Integration
// ==========================================

test('TC_AI_LCS_040 | Execute sanitized evidence scoring workflow', () => {

    const localEvidence = {

        collectorVersion: '1.0.0',

        testCaseId: 'TC_LOGIN_001',

        status: 'failed',

        detection: {
            isLocatorFailure: true,
            requiresLocatorReview: true,
            failureType: 'LOCATOR_TIMEOUT',
            confidence: 'MEDIUM'
        },

        collectionStatus: 'COLLECTED',

        originalLocator: '#login-button',

        candidateElements: [

            {
                tagName: 'button',

                attributes: {
                    id: 'login-button',
                    dataQa: 'login-submit',
                    ariaLabel: 'Login'
                },

                visible: true,

                enabled: true
            },

            {
                tagName: 'input',

                attributes: {
                    id: '[REDACTED_EMAIL]',
                    name: 'email'
                },

                visible: true,

                enabled: true
            }

        ],

        candidateCount: 2

    };

    // Step 1: Sanitize local evidence.

    const payload =
        sanitizeLocatorEvidence(localEvidence);

    // Step 2: Validate and score candidates.

    const result =
        scoreLocatorCandidates(payload);

    // Step 3: Verify review decision.

    assert.equal(
        result.status,
        SCORING_STATUSES.REVIEW_REQUIRED
    );

    assert.equal(
        result.reviewCandidateId,
        'CAND_001'
    );

    assert.equal(
        result.candidates[0].score,
        95
    );

    assert.equal(
        result.candidates[1].eligible,
        false
    );

    // Step 4: Verify restricted output.

    const serialized =
        JSON.stringify(result);

    const prohibitedValues = [
        '#login-button',
        'login-submit',
        '[REDACTED_EMAIL]',
        'rawAttributes',
        'originalLocator'
    ];

    for (const value of prohibitedValues) {

        assert.equal(
            serialized.includes(value),
            false
        );

    }

});