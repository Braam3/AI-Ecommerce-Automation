
'use strict';

// ==========================================
// Locator Evidence Collector Unit Tests
// ==========================================

const test = require('node:test');
const assert = require('node:assert/strict');

const {
    COLLECTOR_VERSION,
    MAX_CANDIDATE_ELEMENTS,
    COLLECTION_TIMEOUT_MS,
    extractTestCaseId,
    extractOriginalLocator,
    extractPageContext,
    createEvidenceResult,
    withCollectionTimeout,
    collectCandidateElements,
    collectLocatorEvidence
} = require('../ai/collectors/locatorEvidenceCollector');


// ==========================================
// Reusable Test Data and Mock Helpers
// ==========================================

function createTestInfo(overrides = {}) {

    return {
        title: 'TC_LOGIN_001 | Verify successful login',
        status: 'failed',
        expectedStatus: 'passed',
        errors: [
            {
                message:
                    'locator.click: Timeout 30000ms exceeded\n' +
                    'Locator: locator(\'[data-qa="login-button"]\')'
            }
        ],
        ...overrides
    };

}


function createCandidate(overrides = {}) {

    return {
        tagName: 'button',
        attributes: {
            id: 'login-button',
            name: null,
            type: 'submit',
            role: null,
            dataQa: 'login-button',
            dataTestId: null,
            ariaLabel: 'Login',
            placeholder: null
        },
        visible: true,
        enabled: true,
        ...overrides
    };

}


function createMockPage(overrides = {}) {

    return {
        isClosed: () => false,

        url: () =>
            'https://automationexercise.com/login',

        evaluate: async () => [
            createCandidate()
        ],

        ...overrides
    };

}


// ==========================================
// 1. Component Configuration
// ==========================================

test('TC_AI_LEC_001 | Verify collector version', () => {

    assert.equal(COLLECTOR_VERSION, '1.0.0');

});


test('TC_AI_LEC_002 | Verify candidate collection limit', () => {

    assert.equal(MAX_CANDIDATE_ELEMENTS, 30);

});


test('TC_AI_LEC_003 | Verify collection timeout configuration', () => {

    assert.equal(COLLECTION_TIMEOUT_MS, 3000);

});


// ==========================================
// 2. Test Case ID Extraction
// ==========================================

test('TC_AI_LEC_004 | Extract valid test case ID', () => {

    assert.equal(
        extractTestCaseId(
            'TC_LOGIN_001 | Verify successful login'
        ),
        'TC_LOGIN_001'
    );

});


test('TC_AI_LEC_005 | Extract standalone test case ID', () => {

    assert.equal(
        extractTestCaseId('TC_PROD_003'),
        'TC_PROD_003'
    );

});


test('TC_AI_LEC_006 | Reject invalid test case title', () => {

    assert.equal(
        extractTestCaseId('Verify login'),
        'UNKNOWN_TC'
    );

    assert.equal(
        extractTestCaseId('TC_LOGIN_ABC'),
        'UNKNOWN_TC'
    );

});


test('TC_AI_LEC_007 | Handle invalid test case title types', () => {

    for (const value of [null, undefined, 123, {}]) {

        assert.equal(
            extractTestCaseId(value),
            'UNKNOWN_TC'
        );

    }

});


// ==========================================
// 3. Original Locator Extraction
// ==========================================

test('TC_AI_LEC_008 | Extract locator from diagnostic line', () => {

    const errors = [
        {
            message:
                'Locator: locator(\'#login-button\')'
        }
    ];

    assert.equal(
        extractOriginalLocator(errors),
        "locator('#login-button')"
    );

});


test('TC_AI_LEC_009 | Extract locator from waiting diagnostic', () => {

    const errors = [
        {
            message:
                "Call log:\n  - waiting for locator('#submit')"
        }
    ];

    assert.equal(
        extractOriginalLocator(errors),
        "locator('#submit')"
    );

});


test('TC_AI_LEC_010 | Extract locator from string error', () => {

    assert.equal(
        extractOriginalLocator([
            "Locator: getByRole('button')"
        ]),
        "getByRole('button')"
    );

});


test('TC_AI_LEC_011 | Remove terminal formatting codes', () => {

    const errors = [
        {
            message:
                "\x1b[31mLocator: locator('#login')\x1b[0m"
        }
    ];

    assert.equal(
        extractOriginalLocator(errors),
        "locator('#login')"
    );

});


test('TC_AI_LEC_012 | Handle missing locator evidence', () => {

    assert.equal(
        extractOriginalLocator([
            { message: 'Unexpected server error' }
        ]),
        null
    );

});


test('TC_AI_LEC_013 | Handle invalid error collections', () => {

    for (const value of [null, undefined, {}, 123]) {

        assert.equal(
            extractOriginalLocator(value),
            null
        );

    }

    assert.equal(
        extractOriginalLocator([
            null,
            undefined,
            123,
            {},
            { message: null }
        ]),
        null
    );

});


test('TC_AI_LEC_014 | Enforce locator extraction limits', () => {

    const longLocator = 'a'.repeat(1000);

    assert.equal(
        extractOriginalLocator([
            { message: `Locator: ${longLocator}` }
        ]).length,
        500
    );

    const errors = Array.from(
        { length: 20 },
        () => ({ message: 'Unrelated error' })
    );

    errors.push({
        message: "Locator: locator('#late-element')"
    });

    assert.equal(
        extractOriginalLocator(errors),
        null
    );

});


// ==========================================
// 4. Page Context Validation
// ==========================================

test('TC_AI_LEC_015 | Extract valid HTTPS page context', () => {

    assert.deepEqual(
        extractPageContext(
            'https://automationexercise.com/login'
        ),
        {
            origin: 'https://automationexercise.com',
            pathname: '/login'
        }
    );

});


test('TC_AI_LEC_016 | Extract valid HTTP page context', () => {

    assert.deepEqual(
        extractPageContext(
            'http://localhost:3000/products'
        ),
        {
            origin: 'http://localhost:3000',
            pathname: '/products'
        }
    );

});


test('TC_AI_LEC_017 | Exclude query parameters and fragments', () => {

    assert.deepEqual(
        extractPageContext(
            'https://automationexercise.com/login' +
            '?token=dummy-secret#private-section'
        ),
        {
            origin: 'https://automationexercise.com',
            pathname: '/login'
        }
    );

});


test('TC_AI_LEC_018 | Reject unsupported URL protocols', () => {

    for (const url of [
        'file:///private/data.txt',
        'about:blank',
        'javascript:void(0)',
        'data:text/plain,test'
    ]) {

        assert.equal(
            extractPageContext(url),
            null
        );

    }

});


test('TC_AI_LEC_019 | Handle invalid page URLs', () => {

    for (const url of [
        null,
        undefined,
        '',
        'invalid-url'
    ]) {

        assert.equal(
            extractPageContext(url),
            null
        );

    }

});


// ==========================================
// 5. Evidence Response Structure
// ==========================================

test('TC_AI_LEC_020 | Verify default evidence response', () => {

    const result = createEvidenceResult();

    assert.equal(
        result.collectorVersion,
        COLLECTOR_VERSION
    );

    assert.equal(result.testCaseId, 'UNKNOWN_TC');
    assert.equal(result.status, 'failed');
    assert.equal(result.detection, null);
    assert.equal(result.collectionStatus, 'SKIPPED');
    assert.equal(result.reason, null);
    assert.equal(result.originalLocator, null);
    assert.equal(result.pageContext, null);
    assert.deepEqual(result.candidateElements, []);
    assert.equal(result.candidateCount, 0);

});


test('TC_AI_LEC_021 | Verify exact evidence response fields', () => {

    const result = createEvidenceResult();

    const expectedKeys = [
        'collectorVersion',
        'collectedAt',
        'testCaseId',
        'status',
        'detection',
        'collectionStatus',
        'reason',
        'originalLocator',
        'pageContext',
        'candidateElements',
        'candidateCount'
    ];

    assert.deepEqual(
        Object.keys(result).sort(),
        expectedKeys.sort()
    );

    assert.equal(
        new Date(result.collectedAt).toISOString(),
        result.collectedAt
    );

});


test('TC_AI_LEC_022 | Calculate candidate element count', () => {

    const candidates = [
        createCandidate(),
        createCandidate()
    ];

    const result = createEvidenceResult({
        testCaseId: 'TC_LOGIN_001',
        collectionStatus: 'COLLECTED',
        candidateElements: candidates
    });

    assert.equal(result.candidateCount, 2);

    assert.deepEqual(
        result.candidateElements,
        candidates
    );

});


// ==========================================
// 6. Candidate Element Collection
// ==========================================

test('TC_AI_LEC_023 | Collect valid candidate metadata', async () => {

    const result = await collectCandidateElements(
        createMockPage()
    );

    assert.equal(result.length, 1);

    assert.deepEqual(
        result[0],
        createCandidate()
    );

});


test('TC_AI_LEC_024 | Forward bounded browser collection settings', async () => {

    let receivedSettings;

    const page = createMockPage({

        evaluate: async (callback, settings) => {

            assert.equal(typeof callback, 'function');

            receivedSettings = settings;

            return [];

        }

    });

    await collectCandidateElements(page);

    assert.deepEqual(receivedSettings, {
        maxCandidates: 30,
        maxScanned: 300,
        maxAttributeLength: 150
    });

});


test('TC_AI_LEC_025 | Enforce maximum candidate count', async () => {

    const page = createMockPage({

        evaluate: async () =>
            Array.from(
                { length: 50 },
                () => createCandidate()
            )

    });

    const result = await collectCandidateElements(page);

    assert.equal(
        result.length,
        MAX_CANDIDATE_ELEMENTS
    );

});


test('TC_AI_LEC_026 | Enforce maximum attribute length', async () => {

    const page = createMockPage({

        evaluate: async () => [
            createCandidate({
                attributes: {
                    id: 'a'.repeat(500)
                }
            })
        ]

    });

    const result = await collectCandidateElements(page);

    assert.equal(
        result[0].attributes.id.length,
        150
    );

});


test('TC_AI_LEC_027 | Normalize candidate state and attribute values', async () => {

    const page = createMockPage({

        evaluate: async () => [
            createCandidate({
                attributes: {
                    id: 123,
                    name: null,
                    type: 'submit'
                },
                visible: 'true',
                enabled: false
            })
        ]

    });

    const result = await collectCandidateElements(page);

    assert.deepEqual(
        result[0].attributes,
        {
            id: null,
            name: null,
            type: 'submit'
        }
    );

    assert.equal(result[0].visible, false);
    assert.equal(result[0].enabled, false);

});


test('TC_AI_LEC_028 | Handle empty candidate collection', async () => {

    const page = createMockPage({

        evaluate: async () => []

    });

    assert.deepEqual(
        await collectCandidateElements(page),
        []
    );

});


// ==========================================
// 7. Failure Collection Workflow
// ==========================================

test('TC_AI_LEC_029 | Collect locator failure evidence', async () => {

    const result = await collectLocatorEvidence({

        page: createMockPage(),

        testInfo: createTestInfo()

    });

    assert.equal(result.testCaseId, 'TC_LOGIN_001');
    assert.equal(result.collectionStatus, 'COLLECTED');
    assert.equal(result.detection.isLocatorFailure, true);
    assert.equal(result.candidateCount, 1);
    assert.equal(result.pageContext.pathname, '/login');
    assert.equal(result.reason, null);

    assert.equal(
        result.originalLocator,
        'locator(\'[data-qa="login-button"]\')'
    );

});


test('TC_AI_LEC_030 | Skip successful test execution', async () => {

    const result = await collectLocatorEvidence({

        page: createMockPage(),

        testInfo: createTestInfo({
            status: 'passed'
        })

    });

    assert.equal(result.collectionStatus, 'SKIPPED');
    assert.equal(result.reason, 'NO_UNEXPECTED_FAILURE');
    assert.equal(result.candidateCount, 0);

});


test('TC_AI_LEC_031 | Skip expected test failure', async () => {

    const result = await collectLocatorEvidence({

        page: createMockPage(),

        testInfo: createTestInfo({
            expectedStatus: 'failed'
        })

    });

    assert.equal(result.collectionStatus, 'SKIPPED');
    assert.equal(result.reason, 'NO_UNEXPECTED_FAILURE');

});


test('TC_AI_LEC_032 | Skip non-locator failure', async () => {

    const result = await collectLocatorEvidence({

        page: createMockPage(),

        testInfo: createTestInfo({
            errors: [
                { message: 'Unexpected application error' }
            ]
        })

    });

    assert.equal(result.collectionStatus, 'SKIPPED');
    assert.equal(result.detection.isLocatorFailure, false);
    assert.equal(result.reason, 'NO_LOCATOR_CONTEXT');

});


test('TC_AI_LEC_033 | Exclude environment failure', async () => {

    const result = await collectLocatorEvidence({

        page: createMockPage(),

        testInfo: createTestInfo(),

        primaryFailureType: 'ENVIRONMENT_FAILURE'

    });

    assert.equal(result.collectionStatus, 'SKIPPED');
    assert.equal(result.reason, 'EXCLUDED_PRIMARY_FAILURE');

});


test('TC_AI_LEC_034 | Avoid browser access for skipped collection', async () => {

    let browserCalls = 0;

    const page = createMockPage({

        isClosed: () => {
            browserCalls++;
            return false;
        },

        url: () => {
            browserCalls++;
            return 'https://automationexercise.com/login';
        },

        evaluate: async () => {
            browserCalls++;
            return [];
        }

    });

    const result = await collectLocatorEvidence({

        page,

        testInfo: createTestInfo({
            status: 'passed'
        })

    });

    assert.equal(result.collectionStatus, 'SKIPPED');
    assert.equal(browserCalls, 0);

});


test('TC_AI_LEC_035 | Handle unavailable browser page', async () => {

    const result = await collectLocatorEvidence({

        testInfo: createTestInfo()

    });

    assert.equal(result.collectionStatus, 'UNAVAILABLE');
    assert.equal(result.reason, 'PAGE_UNAVAILABLE');
    assert.equal(result.detection.isLocatorFailure, true);
    assert.equal(result.candidateCount, 0);

});


test('TC_AI_LEC_036 | Handle closed browser page', async () => {

    const result = await collectLocatorEvidence({

        page: createMockPage({
            isClosed: () => true
        }),

        testInfo: createTestInfo()

    });

    assert.equal(result.collectionStatus, 'UNAVAILABLE');
    assert.equal(result.reason, 'PAGE_CLOSED');

});


// ==========================================
// 8. Timeout and Error Handling
// ==========================================

test('TC_AI_LEC_037 | Handle invalid test information', async () => {

    const result = await collectLocatorEvidence({

        testInfo: null

    });

    assert.equal(result.collectionStatus, 'UNAVAILABLE');
    assert.equal(result.reason, 'INVALID_TEST_INFO');

});


test('TC_AI_LEC_038 | Handle successful and rejected operations', async () => {

    assert.equal(
        await withCollectionTimeout(
            async () => 'SUCCESS'
        ),
        'SUCCESS'
    );

    await assert.rejects(

        withCollectionTimeout(async () => {

            throw new Error('OPERATION_FAILED');

        }),

        /OPERATION_FAILED/

    );

});


test('TC_AI_LEC_039 | Enforce browser evidence collection timeout', async () => {

    const page = createMockPage({

        evaluate: () => new Promise(() => {})

    });

    const result = await collectLocatorEvidence({

        page,

        testInfo: createTestInfo()

    });

    assert.equal(result.collectionStatus, 'UNAVAILABLE');
    assert.equal(result.reason, 'COLLECTION_TIMEOUT');
    assert.equal(result.candidateCount, 0);

});


test('TC_AI_LEC_040 | Handle browser errors and invalid candidate evidence', async () => {

    const invalidPage = createMockPage({

        evaluate: async () => null

    });

    await assert.rejects(
        collectCandidateElements(invalidPage),
        /INVALID_CANDIDATE_EVIDENCE/
    );

    const failingPage = createMockPage({

        evaluate: async () => {

            throw new Error('Browser evaluation failed');

        }

    });

    const result = await collectLocatorEvidence({

        page: failingPage,

        testInfo: createTestInfo()

    });

    assert.equal(result.collectionStatus, 'UNAVAILABLE');

    assert.equal(
        result.reason,
        'BROWSER_EVIDENCE_UNAVAILABLE'
    );

});


// ==========================================
// 9. Sensitive Data Protection
// ==========================================

test('TC_AI_LEC_041 | Mask sensitive original locator data', () => {

    const result = extractOriginalLocator([
        {
            message:
                "Locator: getByText('dummy@example.com')"
        }
    ]);

    assert.ok(
        result.includes('[REDACTED_EMAIL]')
    );

    assert.equal(
        result.includes('dummy@example.com'),
        false
    );

});


test('TC_AI_LEC_042 | Exclude URL credentials and sensitive query data', () => {

    const result = extractPageContext(

        'https://dummyuser:dummypassword@' +
        'automationexercise.com/login' +
        '?token=dummy-token#dummy-fragment'

    );

    const serialized = JSON.stringify(result);

    for (const sensitiveValue of [
        'dummyuser',
        'dummypassword',
        'dummy-token',
        'dummy-fragment'
    ]) {

        assert.equal(
            serialized.includes(sensitiveValue),
            false
        );

    }

    assert.equal(
        result.origin,
        'https://automationexercise.com'
    );

});


test('TC_AI_LEC_043 | Mask candidate attributes and exclude extra fields', async () => {

    const page = createMockPage({

        evaluate: async () => [
            createCandidate({
                attributes: {
                    id: 'dummy@example.com',
                    ariaLabel: 'password=DummyPassword123'
                },
                value: 'DummyInputValue123',
                innerHTML: 'DummyPrivateHTML',
                textContent: 'DummyPrivateText'
            })
        ]

    });

    const result = await collectCandidateElements(page);

    const serialized = JSON.stringify(result);

    for (const sensitiveValue of [
        'dummy@example.com',
        'DummyPassword123',
        'DummyInputValue123',
        'DummyPrivateHTML',
        'DummyPrivateText'
    ]) {

        assert.equal(
            serialized.includes(sensitiveValue),
            false
        );

    }

    assert.equal(
        result[0].attributes.id,
        '[REDACTED_EMAIL]'
    );

});


test('TC_AI_LEC_044 | Exclude raw browser error details', async () => {

    const page = createMockPage({

        evaluate: async () => {

            throw new Error(
                'password=DummySecretPassword123'
            );

        }

    });

    const result = await collectLocatorEvidence({

        page,

        testInfo: createTestInfo()

    });

    assert.equal(
        result.reason,
        'BROWSER_EVIDENCE_UNAVAILABLE'
    );

    assert.equal(
        JSON.stringify(result)
            .includes('DummySecretPassword123'),
        false
    );

});
