
'use strict';

// ==========================================
// Locator Suggestion Validator Unit Tests
// ==========================================
// All browser operations are mocked.
// No external AI requests.
// No external website access.
// ==========================================

const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');

const {

    VALIDATOR_VERSION,

    VALIDATION_TIMEOUT_MS,

    VALIDATION_STATUSES,

    STRATEGY_ATTRIBUTES,

    LocatorSuggestionValidationError,

    buildCandidateSelector,

    createValidationResult,

    createLocatorValidationContext

} = require('../ai/services/locatorSuggestionValidator');


// ==========================================
// Synthetic Local Evidence Factory
// ==========================================

function createEvidence() {

    return {

        collectorVersion: '1.0.0',

        testCaseId: 'TC_LOGIN_001',

        status: 'failed',

        originalLocator: "locator('#login-button')",

        collectionStatus: 'COLLECTED',

        detection: {

            detectorVersion: '1.0.0',

            isLocatorFailure: true,

            requiresLocatorReview: true,

            failureType: 'LOCATOR_TIMEOUT',

            confidence: 'MEDIUM'

        },

        candidateCount: 1,

        candidateElements: [

            {

                tagName: 'button',

                visible: true,

                enabled: true,

                attributes: {

                    id: 'login-button',

                    dataQa: 'login-submit',

                    ariaLabel: 'Login'

                }

            }

        ]

    };

}


// ==========================================
// Synthetic AI Response Factory
// ==========================================

function createSuggestion(overrides = {}) {

    return {

        schemaVersion: '1.0.0',

        promptVersion: '1.0.0',

        testCaseId: 'TC_LOGIN_001',

        decision: 'SUGGEST',

        candidateId: 'CAND_001',

        strategy: 'DATA_QA',

        reason: 'PREFERRED_STABLE_STRATEGY',

        requiresBrowserValidation: true,

        requiresHumanApproval: true,

        ...overrides

    };

}


function createAbstention() {

    return createSuggestion({

        decision: 'ABSTAIN',

        candidateId: null,

        strategy: null,

        reason: 'INSUFFICIENT_EVIDENCE',

        requiresBrowserValidation: false,

        requiresHumanApproval: false

    });

}


// ==========================================
// Mock Browser Page
// ==========================================

function createMockPage({

    targetCounts = [1, 1],

    anchorCounts = [1, 1],

    identityResults = [true, true],

    visible = true,

    enabled = true,

    browserError = null,

    pendingCount = false

} = {}) {

    const page = new EventEmitter();

    const mainFrame = {};

    let currentUrl = 'https://example.test/login';

    let closed = false;

    let targetIndex = 0;

    let anchorIndex = 0;

    let identityIndex = 0;

    const calls = {

        locators: [],

        evaluations: [],

        handleDisposals: 0

    };

    const elementHandle = {

        async evaluate(callback, context) {

            calls.evaluations.push(context);

            return identityResults[
                Math.min(
                    identityIndex++,
                    identityResults.length - 1
                )
            ];

        },

        async isVisible() {

            return visible;

        },

        async isEnabled() {

            return enabled;

        },

        async dispose() {

            calls.handleDisposals++;

        }

    };

    page.isClosed = () => closed;

    page.url = () => currentUrl;

    page.mainFrame = () => mainFrame;

    page.navigate = url => {

        currentUrl = url;

        page.emit('framenavigated', mainFrame);

    };

    page.closeMock = () => {

        closed = true;

    };

    page.locator = selector => {

        calls.locators.push(selector);

        const isAnchor =
            selector.startsWith('css=[id=');

        return {

            async count() {

                if (browserError) {

                    throw browserError;

                }

                if (pendingCount) {

                    return new Promise(() => {});

                }

                if (isAnchor) {

                    return anchorCounts[
                        Math.min(
                            anchorIndex++,
                            anchorCounts.length - 1
                        )
                    ];

                }

                return targetCounts[
                    Math.min(
                        targetIndex++,
                        targetCounts.length - 1
                    )
                ];

            },

            async elementHandle() {

                return elementHandle;

            }

        };

    };

    return {
        page,
        calls
    };

}


// ==========================================
// Reusable Validation Workflow
// ==========================================

async function validateWithMock(options = {}, suggestion) {

    const { page, calls } = createMockPage(options);

    const context = createLocatorValidationContext(
        page,
        createEvidence()
    );

    try {

        const result = await context.validateSuggestion(
            suggestion || createSuggestion()
        );

        return {
            result,
            calls,
            page
        };

    } finally {

        context.dispose();

    }

}


// ==========================================
// Configuration and Selector Tests
// ==========================================

test('TC_AI_LSV_001 | Verify validator configuration and exports', () => {

    assert.equal(VALIDATOR_VERSION, '1.0.0');

    assert.equal(VALIDATION_TIMEOUT_MS, 5000);

    assert.equal(
        Object.keys(STRATEGY_ATTRIBUTES).length,
        6
    );

    assert.equal(
        VALIDATION_STATUSES.VALIDATED,
        'VALIDATED'
    );

    assert.equal(
        typeof createValidationResult,
        'function'
    );

    assert.ok(Object.isFrozen(STRATEGY_ATTRIBUTES));

    assert.ok(Object.isFrozen(STRATEGY_ATTRIBUTES.CSS_ID));

});


test('TC_AI_LSV_002 | Construct all approved attribute selectors', () => {

    const attributes = {

        dataTestId: 'test-button',

        dataQa: 'login-submit',

        id: 'login-button',

        ariaLabel: 'Login',

        name: 'login',

        placeholder: 'Enter email'

    };

    for (
        const [strategy, mapping]
            of Object.entries(STRATEGY_ATTRIBUTES)
    ) {

        const selector = buildCandidateSelector(
            strategy,
            attributes
        );

        assert.ok(selector);

        assert.ok(

            selector.startsWith(
                `[${mapping.attribute}="`
            )

        );

        assert.ok(selector.endsWith('"]'));

    }

});


test('TC_AI_LSV_003 | Prevent selector injection through attribute values', () => {

    const syntheticValue = 'login"] >> css=body';

    const selector = buildCandidateSelector(

        'DATA_QA',

        {
            dataQa: syntheticValue
        }

    );

    assert.ok(selector);

    assert.ok(!selector.includes(syntheticValue));

    assert.ok(!selector.includes('>>'));

    assert.ok(!selector.includes('css=body'));

});


test('TC_AI_LSV_004 | Reject unsupported and malformed selector inputs', () => {

    for (
        const strategy of [
            'XPATH',
            'JAVASCRIPT',
            'ROLE',
            'CSS_TYPE',
            null
        ]
    ) {

        assert.equal(

            buildCandidateSelector(
                strategy,
                { id: 'login-button' }
            ),

            null

        );

    }

    for (
        const value of [
            '',
            null,
            123,
            ' login ',
            'login\nbutton',
            'a'.repeat(513)
        ]
    ) {

        assert.equal(

            buildCandidateSelector(
                'CSS_ID',
                { id: value }
            ),

            null

        );

    }

    let getterCalled = false;

    const attributes = {};

    Object.defineProperty(attributes, 'id', {

        get() {

            getterCalled = true;

            return 'login-button';

        }

    });

    assert.equal(

        buildCandidateSelector(
            'CSS_ID',
            attributes
        ),

        null

    );

    assert.equal(getterCalled, false);

});


// ==========================================
// Context and Evidence Integrity
// ==========================================

test('TC_AI_LSV_005 | Reject invalid evidence and browser pages', () => {

    const { page } = createMockPage();

    assert.throws(

        () => createLocatorValidationContext(
            page,
            {}
        ),

        LocatorSuggestionValidationError

    );

    assert.throws(

        () => createLocatorValidationContext(
            null,
            createEvidence()
        ),

        LocatorSuggestionValidationError

    );

    page.closeMock();

    assert.throws(

        () => createLocatorValidationContext(
            page,
            createEvidence()
        ),

        LocatorSuggestionValidationError

    );

});


test('TC_AI_LSV_006 | Preserve immutable evidence and local candidate mapping', async () => {

    const { page, calls } = createMockPage();

    const evidence = createEvidence();

    const originalSelector = buildCandidateSelector(

        'DATA_QA',

        evidence.candidateElements[0].attributes

    );

    const context = createLocatorValidationContext(
        page,
        evidence
    );

    try {

        assert.ok(Object.isFrozen(context.payload));

        assert.ok(
            Object.isFrozen(context.payload.candidates)
        );

        assert.ok(

            Object.isFrozen(
                context.payload.candidates[0]
            )

        );

        // Change original input after context
        // creation. The saved mapping must survive.

        evidence.candidateElements[0]
            .attributes.dataQa = 'unrelated-button';

        evidence.candidateElements.length = 0;

        const result = await context.validateSuggestion(
            createSuggestion()
        );

        assert.equal(result.status, 'VALIDATED');

        assert.equal(

            calls.locators[0],

            `css=${originalSelector}`

        );

        assert.ok(

            !JSON.stringify(context.payload)
                .includes('login-submit')

        );

    } finally {

        context.dispose();

    }

});


// ==========================================
// Successful Browser Validation
// ==========================================

test('TC_AI_LSV_007 | Validate suggestion and require human approval', async () => {

    const { result, calls, page } =
        await validateWithMock();

    assert.equal(result.status, 'VALIDATED');

    assert.equal(
        result.reason,
        'VALIDATION_SUCCESSFUL'
    );

    assert.equal(result.candidateId, 'CAND_001');

    assert.equal(result.strategy, 'DATA_QA');

    assert.equal(result.requiresHumanApproval, true);

    assert.equal(calls.handleDisposals, 1);

    assert.equal(
        page.listenerCount('framenavigated'),
        0
    );

});


test('TC_AI_LSV_008 | Validate approved alternative strategy', async () => {

    const { result } = await validateWithMock(

        {},

        createSuggestion({
            strategy: 'ARIA_LABEL'
        })

    );

    assert.equal(result.status, 'VALIDATED');

    assert.equal(result.strategy, 'ARIA_LABEL');

});


// ==========================================
// AI Response Authorization
// ==========================================

test('TC_AI_LSV_009 | Reject unauthorized AI suggestions before DOM access', async () => {

    for (const overrides of [

        {
            candidateId: 'CAND_999'
        },

        {
            strategy: 'CSS_ID'
        },

        {
            strategy: 'XPATH'
        },

        {
            requiresHumanApproval: false
        },

        {
            requiresBrowserValidation: false
        },

        {
            selector: '#injected-selector'
        }

    ]) {

        const { result, calls } =
            await validateWithMock(

                {},

                createSuggestion(overrides)

            );

        assert.equal(result.status, 'REJECTED');

        assert.equal(
            result.reason,
            'INVALID_AI_SUGGESTION'
        );

        assert.equal(calls.locators.length, 0);

    }

});


test('TC_AI_LSV_010 | Skip AI abstention without DOM access', async () => {

    const { result, calls } = await validateWithMock(

        {},

        createAbstention()

    );

    assert.equal(result.status, 'SKIPPED');

    assert.equal(result.reason, 'AI_ABSTAINED');

    assert.equal(calls.locators.length, 0);

});


// ==========================================
// Browser Target Validation
// ==========================================

test('TC_AI_LSV_011 | Reject missing suggested target', async () => {

    const { result } = await validateWithMock({

        targetCounts: [0]

    });

    assert.equal(result.status, 'REJECTED');

    assert.equal(result.reason, 'TARGET_NOT_FOUND');

});


test('TC_AI_LSV_012 | Reject non-unique suggested target', async () => {

    const { result } = await validateWithMock({

        targetCounts: [2]

    });

    assert.equal(result.status, 'REJECTED');

    assert.equal(result.reason, 'TARGET_NOT_UNIQUE');

});


test('TC_AI_LSV_013 | Reject missing and ambiguous identity anchors', async () => {

    for (const count of [0, 2]) {

        const { result } = await validateWithMock({

            anchorCounts: [count]

        });

        assert.equal(result.status, 'REJECTED');

        assert.equal(

            result.reason,

            'IDENTITY_ANCHOR_NOT_UNIQUE'

        );

    }

});


test('TC_AI_LSV_014 | Reject target identity mismatch', async () => {

    const { result, calls } = await validateWithMock({

        identityResults: [false]

    });

    assert.equal(result.status, 'REJECTED');

    assert.equal(
        result.reason,
        'TARGET_IDENTITY_MISMATCH'
    );

    assert.equal(calls.handleDisposals, 1);

});


test('TC_AI_LSV_015 | Reject hidden target elements', async () => {

    const { result } = await validateWithMock({

        visible: false

    });

    assert.equal(result.status, 'REJECTED');

    assert.equal(result.reason, 'TARGET_NOT_VISIBLE');

});


test('TC_AI_LSV_016 | Reject disabled target elements', async () => {

    const { result } = await validateWithMock({

        enabled: false

    });

    assert.equal(result.status, 'REJECTED');

    assert.equal(result.reason, 'TARGET_NOT_ENABLED');

});


test('TC_AI_LSV_017 | Detect target changes during validation', async () => {

    const countChanged = await validateWithMock({

        targetCounts: [1, 2]

    });

    assert.equal(
        countChanged.result.status,
        'REJECTED'
    );

    assert.equal(

        countChanged.result.reason,

        'TARGET_CHANGED_DURING_VALIDATION'

    );

    const identityChanged = await validateWithMock({

        identityResults: [true, false]

    });

    assert.equal(
        identityChanged.result.status,
        'REJECTED'
    );

    assert.equal(

        identityChanged.result.reason,

        'TARGET_CHANGED_DURING_VALIDATION'

    );

});


// ==========================================
// Browser Context Lifecycle
// ==========================================

test('TC_AI_LSV_018 | Reject page navigation and same-URL reload', async () => {

    for (
        const url of [

            'https://example.test/checkout',

            'https://example.test/login'

        ]
    ) {

        const { page, calls } = createMockPage();

        const context =
            createLocatorValidationContext(
                page,
                createEvidence()
            );

        page.navigate(url);

        const result = await context.validateSuggestion(
            createSuggestion()
        );

        assert.equal(result.status, 'REJECTED');

        assert.equal(
            result.reason,
            'PAGE_CONTEXT_CHANGED'
        );

        assert.equal(calls.locators.length, 0);

        context.dispose();

    }

});


test('TC_AI_LSV_019 | Prevent context reuse and remove navigation listeners', async () => {

    const { page } = createMockPage();

    const context = createLocatorValidationContext(
        page,
        createEvidence()
    );

    const first = await context.validateSuggestion(
        createSuggestion()
    );

    assert.equal(first.status, 'VALIDATED');

    const second = await context.validateSuggestion(
        createSuggestion()
    );

    assert.equal(second.status, 'REJECTED');

    assert.equal(

        second.reason,

        'VALIDATION_CONTEXT_UNAVAILABLE'

    );

    context.dispose();

    assert.equal(
        page.listenerCount('framenavigated'),
        0
    );

});


// ==========================================
// Timeout and Error Handling
// ==========================================

test('TC_AI_LSV_020 | Enforce browser validation timeout', async () => {

    const { result, page } = await validateWithMock({

        pendingCount: true

    });

    assert.equal(result.status, 'REJECTED');

    assert.equal(result.reason, 'VALIDATION_TIMEOUT');

    assert.equal(
        page.listenerCount('framenavigated'),
        0
    );

});


test('TC_AI_LSV_021 | Normalize browser errors without sensitive data', async () => {

    const sensitiveValue =
        'synthetic-private-browser-information';

    const { result } = await validateWithMock({

        browserError: new Error(sensitiveValue)

    });

    assert.equal(result.status, 'REJECTED');

    assert.equal(

        result.reason,

        'BROWSER_VALIDATION_FAILED'

    );

    assert.ok(

        !JSON.stringify(result).includes(sensitiveValue)

    );

});


test('TC_AI_LSV_022 | Restrict browser validation result fields', async () => {

    const { result } = await validateWithMock();

    assert.deepEqual(

        Object.keys(result).sort(),

        [

            'validatorVersion',

            'testCaseId',

            'candidateId',

            'strategy',

            'status',

            'reason',

            'requiresHumanApproval'

        ].sort()

    );

    const serialized = JSON.stringify(result);

    assert.ok(!serialized.includes('login-submit'));

    assert.ok(!serialized.includes('login-button'));

    assert.ok(!serialized.includes('example.test'));

});


const {

    APPROVAL_VERSION,

    APPROVAL_TTL_MS,

    APPROVAL_STATUSES,

    LocatorApprovalError,

    createLocatorApprovalSession

} = require('../ai/services/locatorApprovalService');


// ==========================================
// Create Genuine Approval Session
// ==========================================

async function createTestApprovalSession() {

    const { result } =
        await validateWithMock();

    return createLocatorApprovalSession(
        result
    );

}


// ==========================================
// Approval Configuration and Authorization
// ==========================================

test('TC_AI_LAP_001 | Verify approval configuration', () => {

    assert.equal(APPROVAL_VERSION, '1.0.0');

    assert.equal(APPROVAL_TTL_MS, 300000);

    assert.deepEqual(

        Object.values(APPROVAL_STATUSES),

        [
            'PENDING',
            'APPROVED',
            'REJECTED',
            'EXPIRED',
            'CANCELLED'
        ]

    );

    assert.ok(Object.isFrozen(APPROVAL_STATUSES));

});


test('TC_AI_LAP_002 | Reject fabricated and cloned validation results', async () => {

    const { result } =
        await validateWithMock();

    const fabricated = {

        status: 'VALIDATED',

        requiresHumanApproval: true

    };

    for (const invalidResult of [

        fabricated,

        structuredClone(result),

        null

    ]) {

        assert.throws(

            () => createLocatorApprovalSession(
                invalidResult
            ),

            {
                code: 'INVALID_VALIDATED_PROPOSAL'
            }

        );

    }

    // The original result remains eligible.

    const session =
        createLocatorApprovalSession(result);

    assert.equal(

        session.getRecord().status,

        'PENDING'

    );

    session.cancel();

});


test('TC_AI_LAP_003 | Prevent duplicate proposal consumption', async () => {

    const { result } =
        await validateWithMock();

    const session =
        createLocatorApprovalSession(result);

    assert.throws(

        () => createLocatorApprovalSession(
            result
        ),

        {
            code: 'INVALID_VALIDATED_PROPOSAL'
        }

    );

    session.cancel();

});


// ==========================================
// Local Review and Explicit Decisions
// ==========================================

test('TC_AI_LAP_004 | Preserve private review data and safe audit records', async () => {

    const session =
        await createTestApprovalSession();

    const record = session.getRecord();

    assert.equal(record.status, 'PENDING');

    assert.equal(
        record.previewRetrievedAt,
        null
    );

    const preview = session.getLocalReview();

    assert.equal(preview.attribute, 'data-qa');

    assert.equal(
        preview.attributeValue,
        'login-submit'
    );

    assert.equal(
        preview.proposalId,
        record.proposalId
    );

    assert.ok(Object.isFrozen(preview));

    assert.ok(

        Object.isFrozen(
            preview.identitySelectors
        )

    );

    const serialized = JSON.stringify(
        session.getRecord()
    );

    assert.ok(

        !serialized.includes('login-submit')

    );

    assert.ok(

        !serialized.includes('login-button')

    );

    assert.ok(

        !Object.hasOwn(
            session.getRecord(),
            'selector'
        )

    );

    assert.equal(
        session.getRecord().automaticallyApplied,
        false
    );

    session.cancel();

});


test('TC_AI_LAP_005 | Block approval without preview or exact confirmation', async () => {

    const session =
        await createTestApprovalSession();

    const { proposalId } = session.getRecord();

    assert.throws(

        () => session.submitDecision(
            `APPROVE ${proposalId}`
        ),

        {
            code: 'REVIEW_PREVIEW_REQUIRED'
        }

    );

    session.getLocalReview();

    for (const invalidCommand of [

        true,

        'yes',

        'APPROVE',

        'APPROVE unrelated-proposal',

        `approve ${proposalId}`

    ]) {

        assert.throws(

            () => session.submitDecision(
                invalidCommand
            ),

            {
                code: 'INVALID_APPROVAL_COMMAND'
            }

        );

    }

    assert.equal(

        session.getRecord().status,

        'PENDING'

    );

    session.cancel();

});


test('TC_AI_LAP_006 | Record explicit approval without modifying source or test results', async () => {

    const session =
        await createTestApprovalSession();

    const preview = session.getLocalReview();

    const result = session.submitDecision(

        `APPROVE ${preview.proposalId}`

    );

    assert.equal(result.status, 'APPROVED');

    assert.equal(
        result.reason,
        'EXPLICIT_APPROVAL'
    );

    assert.equal(
        result.manualImplementationRequired,
        true
    );

    assert.equal(
        result.automaticallyApplied,
        false
    );

    assert.equal(
        result.originalTestStatusModified,
        false
    );

    assert.ok(Object.isFrozen(result));

    assert.ok(
        Number.isFinite(
            Date.parse(result.finalizedAt)
        )
    );

    // Finalized review cannot be repeated.

    assert.throws(

        () => session.submitDecision(
            `APPROVE ${preview.proposalId}`
        ),

        LocatorApprovalError

    );

    // Private preview is no longer available.

    assert.throws(

        () => session.getLocalReview(),

        {
            code: 'REVIEW_NOT_PENDING'
        }

    );

});


test('TC_AI_LAP_007 | Handle explicit rejection and cancellation', async () => {

    const rejectionSession =
        await createTestApprovalSession();

    const preview =
        rejectionSession.getLocalReview();

    const rejected =
        rejectionSession.submitDecision(

            `REJECT ${preview.proposalId}`

        );

    assert.equal(rejected.status, 'REJECTED');

    assert.equal(
        rejected.manualImplementationRequired,
        false
    );

    const cancellationSession =
        await createTestApprovalSession();

    const cancelled =
        cancellationSession.cancel();

    assert.equal(cancelled.status, 'CANCELLED');

    assert.equal(
        cancelled.manualImplementationRequired,
        false
    );

    assert.deepEqual(

        cancellationSession.cancel(),

        cancelled

    );

});


// ==========================================
// Expiration and Rejected Validation
// ==========================================

test('TC_AI_LAP_008 | Prevent approval after review expiration', async t => {

    const session =
        await createTestApprovalSession();

    const preview = session.getLocalReview();

    // Simulate expiration without waiting
    // five actual minutes.

    t.mock.timers.enable({

        apis: ['Date'],

        now: Date.now()

    });

    t.mock.timers.tick(
        APPROVAL_TTL_MS + 1
    );

    const expired = session.getRecord();

    assert.equal(expired.status, 'EXPIRED');

    assert.equal(expired.reason, 'REVIEW_EXPIRED');

    assert.equal(
        expired.manualImplementationRequired,
        false
    );

    assert.throws(

        () => session.submitDecision(

            `APPROVE ${preview.proposalId}`

        ),

        {
            code: 'REVIEW_NOT_PENDING'
        }

    );

});


test('TC_AI_LAP_009 | Block approval for rejected or skipped browser validation', async () => {

    const rejected = await validateWithMock({

        targetCounts: [0]

    });

    const skipped = await validateWithMock(

        {},

        createAbstention()

    );

    for (
        const result of [
            rejected.result,
            skipped.result
        ]
    ) {

        assert.throws(

            () => createLocatorApprovalSession(
                result
            ),

            {
                code: 'INVALID_VALIDATED_PROPOSAL'
            }

        );

    }

});
