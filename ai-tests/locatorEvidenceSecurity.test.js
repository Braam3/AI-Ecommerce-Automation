
'use strict';

// ==========================================
// Locator Evidence Security Regression Tests
// ==========================================

const test = require('node:test');
const assert = require('node:assert/strict');

const {
    collectCandidateElements,
    collectLocatorEvidence,
    extractOriginalLocator
} = require('../ai/collectors/locatorEvidenceCollector');


// ==========================================
// Reusable Test Data
// ==========================================

function createCandidate(overrides = {}) {

    return {

        tagName: 'button',

        attributes: {

            id: 'login-button',
            name: 'login',
            type: 'submit',
            role: 'button',
            dataQa: 'login-button',
            dataTestId: 'login-submit',
            ariaLabel: 'Login',
            placeholder: null

        },

        visible: true,

        enabled: true,

        ...overrides

    };

}


function createMockPage(elements) {

    return {

        isClosed: () => false,

        url: () =>
            'https://automationexercise.com/login',

        evaluate: async () => elements

    };

}


function createTestInfo() {

    return {

        title: 'TC_LOGIN_001 | Verify login',

        status: 'failed',

        expectedStatus: 'passed',

        errors: [

            {

                message:
                    'locator.click: Timeout 1000ms exceeded\n' +
                    "Locator: locator('#login-button')"

            }

        ]

    };

}


async function collectCandidates(elements) {

    return collectCandidateElements(
        createMockPage(elements)
    );

}


// ==========================================
// 1. Attribute Allowlist Validation
// ==========================================

test('TC_AI_LEC_045 | Preserve approved attributes', async () => {

    const candidate = createCandidate();

    const result = await collectCandidates([
        candidate
    ]);

    assert.deepEqual(
        result[0],
        candidate
    );

    assert.equal(
        Object.keys(result[0].attributes).length,
        8
    );

});


test('TC_AI_LEC_046 | Exclude prohibited attributes', async () => {

    const candidate = createCandidate({

        attributes: {

            id: 'login-button',

            value: 'DummyInputValue',

            password: 'DummyPassword',

            token: 'DummyToken',

            href: 'https://example.com/private',

            innerHTML: 'DummyHTML',

            outerHTML: 'DummyOuterHTML',

            textContent: 'DummyPrivateText',

            unknownAttribute: 'DummyUnknownValue'

        }

    });

    const result = await collectCandidates([
        candidate
    ]);

    assert.deepEqual(

        result[0].attributes,

        {
            id: 'login-button'
        }

    );

});


test('TC_AI_LEC_047 | Exclude unknown candidate fields', async () => {

    const candidate = createCandidate({

        value: 'DummyValue',

        innerHTML: 'DummyHTML',

        textContent: 'DummyText',

        unknownField: 'DummyUnknown'

    });

    const result = await collectCandidates([
        candidate
    ]);

    assert.deepEqual(

        Object.keys(result[0]).sort(),

        [
            'tagName',
            'attributes',
            'visible',
            'enabled'
        ].sort()

    );

});


// ==========================================
// 2. Candidate Structure Validation
// ==========================================

test('TC_AI_LEC_048 | Reject invalid tag names', async () => {

    const invalidTags = [

        null,

        123,

        '',

        'BUTTON',

        '<button>',

        'button name',

        'a'.repeat(65),

        'button\n'

    ];

    for (const tagName of invalidTags) {

        await assert.rejects(

            collectCandidates([

                createCandidate({
                    tagName
                })

            ]),

            /INVALID_CANDIDATE_EVIDENCE/

        );

    }

});


test('TC_AI_LEC_049 | Reject invalid candidate structures', async () => {

    for (const candidate of [

        null,

        undefined,

        123,

        'invalid',

        [],

        {}

    ]) {

        await assert.rejects(

            collectCandidates([candidate]),

            /INVALID_CANDIDATE_EVIDENCE/

        );

    }

});


test('TC_AI_LEC_050 | Reject invalid attribute structures', async () => {

    for (const attributes of [

        null,

        undefined,

        [],

        123,

        'invalid'

    ]) {

        await assert.rejects(

            collectCandidates([

                createCandidate({
                    attributes
                })

            ]),

            /INVALID_CANDIDATE_EVIDENCE/

        );

    }

});


test('TC_AI_LEC_051 | Reject inherited attribute properties', async () => {

    const attributes = Object.create({

        id: 'inherited-private-value'

    });

    attributes.name = 'login';

    await assert.rejects(

        collectCandidates([

            createCandidate({
                attributes
            })

        ]),

        /INVALID_CANDIDATE_EVIDENCE/

    );

});


// ==========================================
// 3. Accessor Property Protection
// ==========================================

test('TC_AI_LEC_052 | Do not execute attribute getters', async () => {

    let getterCalls = 0;

    const attributes = {

        name: 'login'

    };

    Object.defineProperty(

        attributes,

        'id',

        {

            enumerable: true,

            get() {

                getterCalls++;

                return 'DummyPrivateValue';

            }

        }

    );

    const result = await collectCandidates([

        createCandidate({
            attributes
        })

    ]);

    assert.equal(getterCalls, 0);

    assert.equal(
        result[0].attributes.id,
        null
    );

    assert.equal(
        result[0].attributes.name,
        'login'
    );

});


test('TC_AI_LEC_053 | Do not execute candidate getters', async () => {

    let getterCalls = 0;

    const candidate = createCandidate();

    Object.defineProperty(

        candidate,

        'tagName',

        {

            enumerable: true,

            get() {

                getterCalls++;

                return 'button';

            }

        }

    );

    await assert.rejects(

        collectCandidates([candidate]),

        /INVALID_CANDIDATE_EVIDENCE/

    );

    assert.equal(getterCalls, 0);

});


// ==========================================
// 4. Malformed Metadata Protection
// ==========================================

test('TC_AI_LEC_054 | Reject control characters in attributes', async () => {

    const result = await collectCandidates([

        createCandidate({

            attributes: {

                id: 'login\nbutton',

                name: 'login\rname',

                ariaLabel: 'Login\x00Button',

                placeholder: 'Email\tAddress',

                type: 'submit'

            }

        })

    ]);

    assert.deepEqual(

        result[0].attributes,

        {

            id: null,

            name: null,

            ariaLabel: null,

            placeholder: null,

            type: 'submit'

        }

    );

});


test('TC_AI_LEC_055 | Reject sparse candidate arrays', async () => {

    const candidates = new Array(2);

    candidates[1] = createCandidate();

    await assert.rejects(

        collectCandidates(candidates),

        /INVALID_CANDIDATE_EVIDENCE/

    );

});


// ==========================================
// 5. Input Integrity and Sensitive Data
// ==========================================

test('TC_AI_LEC_056 | Preserve original candidate input', async () => {

    const attributes = Object.freeze({

        id: 'login-button',

        value: 'DummyPrivateValue'

    });

    const candidate = Object.freeze(

        createCandidate({
            attributes
        })

    );

    const candidates = Object.freeze([
        candidate
    ]);

    const before = JSON.stringify(candidates);

    const result = await collectCandidates(
        candidates
    );

    assert.equal(

        JSON.stringify(candidates),

        before

    );

    assert.notEqual(
        result[0],
        candidate
    );

    assert.notEqual(
        result[0].attributes,
        attributes
    );

    assert.equal(

        Object.hasOwn(
            result[0].attributes,
            'value'
        ),

        false

    );

});


test('TC_AI_LEC_057 | Mask sensitive approved attribute values', async () => {

    const result = await collectCandidates([

        createCandidate({

            attributes: {

                id: 'dummy@example.com',

                ariaLabel:
                    'password=DummyPassword123'

            }

        })

    ]);

    const serialized = JSON.stringify(result);

    assert.equal(

        serialized.includes('dummy@example.com'),

        false

    );

    assert.equal(

        serialized.includes('DummyPassword123'),

        false

    );

    assert.equal(

        result[0].attributes.id,

        '[REDACTED_EMAIL]'

    );

});


test('TC_AI_LEC_058 | Exclude prototype pollution properties', async () => {

    const attributes = JSON.parse(

        '{"id":"login-button",' +
        '"__proto__":{"polluted":true},' +
        '"constructor":{"prototype":{"polluted":true}},' +
        '"prototype":{"polluted":true}}'

    );

    const result = await collectCandidates([

        createCandidate({
            attributes
        })

    ]);

    assert.deepEqual(

        result[0].attributes,

        {
            id: 'login-button'
        }

    );

    assert.equal(

        Object.getPrototypeOf(result[0].attributes),

        Object.prototype

    );

    assert.equal(
        Object.prototype.polluted,
        undefined
    );

});


// ==========================================
// 6. Safe Workflow Error Handling
// ==========================================

test('TC_AI_LEC_059 | Safely handle malformed browser evidence', async () => {

    const page = createMockPage([

        createCandidate(),

        createCandidate({

            tagName: 'Invalid<DummyPrivateValue>'

        })

    ]);

    const result = await collectLocatorEvidence({

        page,

        testInfo: createTestInfo()

    });

    assert.equal(

        result.collectionStatus,

        'UNAVAILABLE'

    );

    assert.equal(

        result.reason,

        'BROWSER_EVIDENCE_UNAVAILABLE'

    );

    assert.equal(result.candidateCount, 0);

    assert.deepEqual(
        result.candidateElements,
        []
    );

    assert.equal(

        JSON.stringify(result)
            .includes('DummyPrivateValue'),

        false

    );

});


test('TC_AI_LEC_060 | Prevent multiline locator extraction', () => {

    const result = extractOriginalLocator([

        {

            message:
                'Locator:\n' +
                'Unexpected diagnostic message'

        }

    ]);

    assert.equal(result, null);

    const waitingResult = extractOriginalLocator([

        {

            message:
                '- waiting for\n' +
                'Unexpected diagnostic message'

        }

    ]);

    assert.equal(waitingResult, null);

});
