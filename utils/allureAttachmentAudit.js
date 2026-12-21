
// ==========================================
// Centralized Allure Attachment Audit Utility
// ==========================================

const fs = require('node:fs');
const path = require('node:path');


// ==========================================
// Execution Scope Configuration
// ==========================================

const scope = process.argv[2] || 'combined';

const validScopes = [
    'smoke',
    'regression',
    'diagnostic',
    'combined'
];

if (!validScopes.includes(scope)) {

    console.error('Invalid audit scope:', scope);
    console.error('Available scopes:', validScopes.join(', '));

    process.exit(1);

}


// ==========================================
// Expected Test Case Configuration
// ==========================================

// Generate sequential test case IDs
function generateIds(prefix, count) {

    return Array.from(
        { length: count },
        (_, index) =>
            `${prefix}_${String(index + 1).padStart(3, '0')}`
    );

}


// Expected normal regression test cases
const regressionIds = [

    ...generateIds('TC_HOME', 1),
    ...generateIds('TC_REG', 2),
    ...generateIds('TC_LOGIN', 4),
    ...generateIds('TC_PROD', 5),
    ...generateIds('TC_CART', 5),
    ...generateIds('TC_CHK', 6),
    ...generateIds('TC_CONTACT', 4),
    ...generateIds('TC_SUB', 3),
    ...generateIds('TC_UTIL_AD', 2),
    ...generateIds('TC_UTIL_ENV', 1),
    ...generateIds('TC_UTIL_ACC', 1)

];


// Expected diagnostic failure classifications
const diagnosticClassifications = {

    TC_DIAG_FC_001: 'CONFIGURATION_FAILURE',

    TC_DIAG_FC_002: 'ENVIRONMENT_FAILURE',

    TC_DIAG_FC_003: 'ASSERTION_FAILURE'

};

const diagnosticIds = Object.keys(
    diagnosticClassifications
);


// Advertisement ALLOW mode test cases
const allowAdvertisementIds = new Set([

    'TC_UTIL_AD_001',
    'TC_UTIL_AD_002'

]);


// Expected simulated environment errors
const expectedEnvironmentIds = new Set([

    'TC_DIAG_FC_002',
    'TC_UTIL_ENV_001',
    'TC_UTIL_ACC_001'

]);


// Supported failure classifications
const validClassifications = new Set([

    'CONFIGURATION_FAILURE',
    'ENVIRONMENT_FAILURE',
    'ADVERTISEMENT_FAILURE',
    'NAVIGATION_TIMEOUT',
    'NAVIGATION_FAILURE',
    'TEST_TIMEOUT',
    'EXECUTION_INTERRUPTED',
    'ASSERTION_FAILURE',
    'UNCLASSIFIED_FAILURE'

]);


// ==========================================
// Audit Counters
// ==========================================

const summary = {

    auditedTests: 0,
    passedAudits: 0,
    failedAudits: 0,
    auditFailures: 0,
    attachments: 0,
    logEntries: 0,
    normalTestFailures: 0,
    diagnosticFailures: 0,
    environmentErrors: 0,
    blockedRequests: 0,
    invoices: 0,
    maskingWarnings: 0

};


// ==========================================
// Common Validation Utility
// ==========================================

function validate(condition, message) {

    console.log(
        condition ? '[PASS]' : '[FAIL]',
        message
    );

    if (!condition) {

        summary.auditFailures++;

    }

    return condition;

}


// ==========================================
// Collect Attachments Recursively
// ==========================================

function collectAttachments(node) {

    const attachments = [
        ...(node.attachments || [])
    ];

    for (const step of node.steps || []) {

        attachments.push(
            ...collectAttachments(step)
        );

    }

    return attachments;

}


// ==========================================
// Read Attachment Content
// ==========================================

function getAttachmentPath(directory, attachment) {

    if (
        typeof attachment.source !== 'string' ||
        !attachment.source ||
        path.basename(attachment.source) !== attachment.source
    ) {

        throw new Error('Invalid attachment source');

    }

    return path.join(directory, attachment.source);

}


function readAttachment(directory, attachment) {

    return fs.readFileSync(
        getAttachmentPath(directory, attachment),
        'utf8'
    );

}


// ==========================================
// Basic Sensitive Data Leakage Detection
// ==========================================

function hasPotentialSensitiveData(message) {

    const text = String(message);

    // Detect recognizable email addresses
    const emailPattern =
        /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;

    // Detect potential payment card numbers
    const cardPattern =
        /(?<!\d)(?:\d[ -]?){12,18}\d(?!\d)/;

    // Detect unmasked authorization credentials
    const authorizationPattern =
        /\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+\/=-]+/i;

    return (

        emailPattern.test(text) ||

        cardPattern.test(text) ||

        authorizationPattern.test(text)

    );

}


// ==========================================
// Structured Execution Log Audit
// ==========================================

function auditExecutionLog(directory, attachment, result, id) {

    const logs = readAttachment(directory, attachment)
        .split(/\r?\n/)
        .filter(line => line.trim())
        .map(line => JSON.parse(line));

    summary.logEntries += logs.length;

    console.log('\n[EXECUTION LOG AUDIT]');
    console.log('Total log entries:', logs.length);

    const requiredFields = [

        'timestamp',
        'level',
        'testCaseId',
        'testTitle',
        'retry',
        'message'

    ];

    // Validate log structure and field types
    validate(

        logs.length > 0 &&

        logs.every(log =>

            log !== null &&

            typeof log === 'object' &&

            requiredFields.every(field =>
                Object.hasOwn(log, field)
            ) &&

            typeof log.timestamp === 'string' &&

            Number.isFinite(Date.parse(log.timestamp)) &&

            ['INFO', 'WARN', 'ERROR', 'DEBUG']
                .includes(log.level) &&

            typeof log.testTitle === 'string' &&

            typeof log.message === 'string' &&

            Number.isInteger(log.retry) &&

            log.retry >= 0

        ),

        'Valid structured log schema'

    );

    // Validate test case association
    validate(

        logs.length > 0 &&

        logs.every(log => log.testCaseId === id),

        'Correct test case ID'

    );

    // Validate execution lifecycle
    validate(

        logs.some(log =>
            log.message === 'Test execution started'
        ),

        'Execution started'

    );

    validate(

        logs.some(log =>
            log.message === 'Test execution finished'
        ),

        'Execution finished'

    );

    // Extract recorded execution status
    const executionStatus = logs.find(log =>
        log.message.startsWith('Execution status:')
    )?.message.split(':').pop().trim().toLowerCase();

    const statusMapping = {

        passed: ['passed'],
        failed: ['failed', 'timedout', 'interrupted'],
        broken: ['failed', 'timedout', 'interrupted'],
        skipped: ['skipped', 'interrupted']

    };

    validate(

        statusMapping[result.status]
            ?.includes(executionStatus) === true,

        'Execution status matches Allure result'

    );

    // Extract recorded failure classification
    const classification = logs.find(log =>
        log.message.startsWith('Failure classification:')
    )?.message.split(':').pop().trim();

    const expectedClassification =
        diagnosticClassifications[id];

    if (expectedClassification) {

        validate(

            classification === expectedClassification,

            `Expected classification: ${expectedClassification}`

        );

    } else if (['failed', 'broken'].includes(result.status)) {

        validate(

            validClassifications.has(classification),

            'Valid failure classification recorded'

        );

    } else if (result.status === 'passed') {

        validate(

            !classification,

            'Passed test has no failure classification'

        );

    }

    // Count error logs without assuming every error is a failure
    const errorLogs = logs.filter(
        log => log.level === 'ERROR'
    ).length;

    console.log('Error log entries:', errorLogs);

    if (id === 'TC_HOME_001' && result.status === 'passed') {

        validate(

            errorLogs === 0,

            'Homepage has no error logs'

        );

    }

    // Extract actual advertisement execution mode
    const advertisementMode = logs.find(log =>
        log.message.startsWith(
            '[ADVERTISEMENT] Execution mode:'
        )
    )?.message.split(':').pop().trim().toLowerCase();

    // Extract monitored environment error count
    const environmentCountMessage = logs.find(log =>
        log.message.startsWith(
            '[ENVIRONMENT] Server errors detected:'
        )
    )?.message;

    const environmentCount = environmentCountMessage
        ? Number(environmentCountMessage.split(':').pop().trim())
        : 0;

    // Check for recognizable sensitive data
    const potentialLeaks = logs.filter(log =>

        hasPotentialSensitiveData(log.message) ||

        hasPotentialSensitiveData(log.testTitle)

    ).length;

    summary.maskingWarnings += potentialLeaks;

    if (potentialLeaks > 0) {

        console.warn(

            '[WARN] Potential sensitive data in log entries:',

            potentialLeaks

        );

    } else {

        console.log(
            '[PASS] No recognizable sensitive data detected'
        );

    }

    // Do not print raw sensitive log content
    return {

        advertisementMode,
        environmentCount,
        classification

    };

}


// ==========================================
// Environment Error Attachment Audit
// ==========================================

function auditEnvironmentErrors(

    directory,
    attachment,
    id,
    expectedCount

) {

    const errors = JSON.parse(
        readAttachment(directory, attachment)
    );

    console.log('\n[ENVIRONMENT ERROR AUDIT]');

    const requiredFields = [

        'message',
        'status',
        'url',
        'method',
        'resourceType',
        'requestType',
        'timestamp'

    ];

    const validSchema =

        Array.isArray(errors) &&

        errors.length > 0 &&

        errors.every(error =>

            error !== null &&

            typeof error === 'object' &&

            requiredFields.every(field =>
                Object.hasOwn(error, field)
            ) &&

            Number.isInteger(error.status) &&

            error.status >= 500 &&

            error.status <= 599 &&

            Number.isFinite(Date.parse(error.timestamp))

        );

    validate(

        validSchema,

        'Valid HTTP 5xx environment error schema'

    );

    if (!Array.isArray(errors)) {

        return;

    }

    summary.environmentErrors += errors.length;

    console.log('Total environment errors:', errors.length);

    console.log(

        'HTTP statuses:',

        errors.map(error => error.status).join(', ')

    );

    validate(

        errors.length === expectedCount,

        'Environment attachment count matches execution log'

    );

    if (expectedEnvironmentIds.has(id)) {

        validate(

            errors.some(error => error.status === 503),

            'Expected simulated HTTP 503 detected'

        );

    }

}


// ==========================================
// Advertisement Network Summary Audit
// ==========================================

function auditAdvertisementSummary(

    directory,
    attachment,
    actualMode

) {

    const data = JSON.parse(
        readAttachment(directory, attachment)
    );

    console.log('\n[ADVERTISEMENT SUMMARY AUDIT]');

    validate(

        data.mode === 'block' && actualMode === 'block',

        'Advertisement BLOCK mode verified'

    );

    const validRequestCount =

        Number.isInteger(data.totalBlockedRequests) &&

        data.totalBlockedRequests >= 0 &&

        Array.isArray(data.requests) &&

        data.totalBlockedRequests === data.requests.length;

    validate(

        validRequestCount,

        'Blocked request count matches request list'

    );

    validate(

        Array.isArray(data.requests) &&

        data.requests.every(request =>

            typeof request.hostname === 'string' &&

            typeof request.resourceType === 'string' &&

            typeof request.method === 'string'

        ),

        'Valid blocked request details'

    );

    if (validRequestCount) {

        summary.blockedRequests += data.totalBlockedRequests;

    }

    console.log(

        'Blocked requests:',

        data.totalBlockedRequests

    );

}


// ==========================================
// Downloaded Invoice Attachment Audit
// ==========================================

function auditInvoice(directory, attachment) {

    console.log('\n[INVOICE ATTACHMENT AUDIT]');

    const content = readAttachment(
        directory,
        attachment
    );

    validate(

        attachment.type === 'text/plain',

        'Correct invoice content type'

    );

    validate(

        content.trim().length > 0,

        'Downloaded invoice is not empty'

    );

    console.log(

        'Invoice size:',

        Buffer.byteLength(content, 'utf8'),

        'bytes'

    );

    summary.invoices++;

    // Never print raw invoice content

}


// ==========================================
// Audit Individual Test Result
// ==========================================

function auditTest(directory, result, isDiagnostic) {

    const id = result.name.split(' | ')[0];

    const initialFailures = summary.auditFailures;

    summary.auditedTests++;

    console.log('\n------------------------------------------');
    console.log('TEST:', id);
    console.log('STATUS:', result.status);
    console.log('------------------------------------------');

    const attachments = collectAttachments(result);

    summary.attachments += attachments.length;

    const findAttachment = name =>
        attachments.find(item => item.name === name);

    // Validate physical attachment files
    for (const attachment of attachments) {

        const filePath = getAttachmentPath(
            directory,
            attachment
        );

        const exists =

            fs.existsSync(filePath) &&

            fs.statSync(filePath).isFile();

        validate(

            exists,

            `Attachment available: ${attachment.name}`

        );

    }

    // Validate expected diagnostic status
    if (isDiagnostic) {

        const expectedFailure = ['failed', 'broken']
            .includes(result.status);

        validate(

            expectedFailure,

            'Diagnostic test failed intentionally'

        );

        if (expectedFailure) {

            summary.diagnosticFailures++;

        }

    } else if (result.status !== 'passed') {

        summary.normalTestFailures++;

        console.warn(

            '[WARN] Normal test did not pass:',

            result.status

        );

    }

    // Require execution log
    const executionLog = findAttachment('Execution Log');

    validate(

        Boolean(executionLog),

        'Execution Log attachment present'

    );

    let logDetails = {};

    if (executionLog) {

        logDetails = auditExecutionLog(

            directory,
            executionLog,
            result,
            id

        );

    }

    // ======================================
    // Advertisement mode validation
    // ======================================

    const adSummary = findAttachment(
        'Advertisement Network Summary'
    );

    const expectedMode = allowAdvertisementIds.has(id)
        ? 'allow'
        : 'block';

    if (id !== 'TC_DIAG_FC_001') {

        validate(

            logDetails.advertisementMode === expectedMode,

            `Expected advertisement mode: ${expectedMode}`

        );

    }

    if (logDetails.advertisementMode === 'block') {

        validate(

            Boolean(adSummary),

            'BLOCK mode network summary present'

        );

    }

    if (logDetails.advertisementMode === 'allow') {

        validate(

            !adSummary,

            'ALLOW mode does not require blocking summary'

        );

    }

    if (adSummary) {

        auditAdvertisementSummary(

            directory,
            adSummary,
            logDetails.advertisementMode

        );

    }

    // ======================================
    // Environment error validation
    // ======================================

    const environmentAttachment = findAttachment(
        'Environment Errors'
    );

    const environmentExpected =

        (logDetails.environmentCount || 0) > 0 ||

        (

            expectedEnvironmentIds.has(id) &&

            (isDiagnostic || result.status === 'passed')

        );

    if (environmentExpected) {

        validate(

            Boolean(environmentAttachment),

            'Environment Errors attachment present'

        );

    }

    if (environmentAttachment) {

        auditEnvironmentErrors(

            directory,
            environmentAttachment,
            id,
            logDetails.environmentCount

        );

    }

    // ======================================
    // Failure evidence validation
    // ======================================

    if (['failed', 'broken'].includes(result.status)) {

        const failureAttachments = [

            'screenshot',
            'video',
            'trace',
            'error-context'

        ];

        for (const name of failureAttachments) {

            validate(

                Boolean(findAttachment(name)),

                `Failure evidence present: ${name}`

            );

        }

    }

    // ======================================
    // Invoice attachment validation
    // ======================================

    const invoice = findAttachment('Downloaded Invoice');

    if (id === 'TC_CHK_006' && result.status === 'passed') {

        validate(

            Boolean(invoice),

            'Downloaded Invoice attachment present'

        );

    }

    if (invoice) {

        auditInvoice(directory, invoice);

    }

    // ======================================
    // Individual audit status
    // ======================================

    const auditPassed =
        summary.auditFailures === initialFailures;

    if (auditPassed) {

        summary.passedAudits++;

    } else {

        summary.failedAudits++;

    }

    console.log(

        '\nTEST AUDIT:',

        auditPassed ? 'PASSED' : 'FAILED'

    );

}


// ==========================================
// Audit Allure Result Directory
// ==========================================

function auditResults(directory, expectedIds, isDiagnostic) {

    console.log('\n==========================================');
    console.log('RESULT DIRECTORY:', directory);
    console.log('==========================================');

    if (!validate(

        fs.existsSync(directory),

        'Result directory available'

    )) {

        return;

    }

    const resultFiles = fs.readdirSync(directory)
        .filter(file => file.endsWith('-result.json'));

    console.log('Expected results:', expectedIds.length);
    console.log('Actual results:', resultFiles.length);

    validate(

        resultFiles.length === expectedIds.length,

        'Expected result count matches actual count'

    );

    const actualIds = new Set();

    for (const file of resultFiles) {

        try {

            const result = JSON.parse(

                fs.readFileSync(

                    path.join(directory, file),

                    'utf8'

                )

            );

            const id = result.name.split(' | ')[0];

            validate(

                !actualIds.has(id),

                `No duplicate result: ${id}`

            );

            actualIds.add(id);

            validate(

                expectedIds.includes(id),

                `Expected test case: ${id}`

            );

            auditTest(

                directory,
                result,
                isDiagnostic

            );

        } catch (error) {

            summary.auditFailures++;
            summary.failedAudits++;

            console.error(

                '[FAIL] Unable to audit result file:',

                file,

                '| Error type:',

                error.name

            );

        }

    }

    // Verify every expected test case is present
    for (const id of expectedIds) {

        if (!actualIds.has(id)) {

            validate(

                false,

                `Expected test case missing: ${id}`

            );

        }

    }

}


// ==========================================
// Execute Selected Audit Scope
// ==========================================

console.log('==========================================');
console.log('ALLURE ATTACHMENT AUDIT');
console.log('AUDIT SCOPE:', scope.toUpperCase());
console.log('==========================================');

switch (scope) {

    case 'smoke':

        auditResults(

            'allure-results',
            ['TC_HOME_001'],
            false

        );

        break;

    case 'regression':

        auditResults(

            'allure-results',
            regressionIds,
            false

        );

        break;

    case 'diagnostic':

        auditResults(

            'diagnostic-results/allure-results',
            diagnosticIds,
            true

        );

        break;

    case 'combined':

        auditResults(

            'allure-results',
            ['TC_HOME_001'],
            false

        );

        auditResults(

            'diagnostic-results/allure-results',
            diagnosticIds,
            true

        );

        break;

}


// ==========================================
// Final Audit Summary
// ==========================================

const auditPassed = summary.auditFailures === 0;

const qualityGatePassed =

    auditPassed &&

    summary.normalTestFailures === 0 &&

    summary.maskingWarnings === 0;

console.log('\n==========================================');
console.log('FINAL ALLURE ATTACHMENT AUDIT');
console.log('==========================================');

console.log('Audit scope:', scope);
console.log('Total audited tests:', summary.auditedTests);
console.log('Passed test audits:', summary.passedAudits);
console.log('Failed test audits:', summary.failedAudits);
console.log('Total audit failures:', summary.auditFailures);
console.log('Total attachments:', summary.attachments);
console.log('Total log entries:', summary.logEntries);
console.log('Normal test failures:', summary.normalTestFailures);
console.log('Expected diagnostic failures:', summary.diagnosticFailures);
console.log('Environment errors:', summary.environmentErrors);
console.log('Blocked requests:', summary.blockedRequests);
console.log('Invoice attachments:', summary.invoices);
console.log('Potential masking warnings:', summary.maskingWarnings);

console.log(

    'Overall audit status:',

    auditPassed ? 'PASSED' : 'FAILED'

);

console.log(

    'Quality gate:',

    qualityGatePassed ? 'PASSED' : 'FAILED'

);

console.log('==========================================');


// CI/CD-compatible exit code
process.exitCode = qualityGatePassed ? 0 : 1;
