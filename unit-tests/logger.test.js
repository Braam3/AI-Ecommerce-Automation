
// Import Node.js built-in modules
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

// Import actual framework logger
const { Logger } = require('../utils/logger');


// ==========================================
// Reusable logger test setup
// ==========================================

function createTestLogger(t) {

    // Create isolated temporary directory
    const tempDir = fs.mkdtempSync(
        path.join(os.tmpdir(), 'logger-test-')
    );

    // Automatically remove temporary files
    t.after(() => {

        fs.rmSync(tempDir, {
            recursive: true,
            force: true
        });

    });

    // Simulate Playwright testInfo
    const testInfo = {

        title: 'TC_UNIT_LOG_001 | Logger validation',

        retry: 0,

        outputPath: (fileName) =>
            path.join(tempDir, fileName)

    };

    return new Logger(testInfo);

}


// ==========================================
// Reusable JSONL reader
// ==========================================

function readLogEntries(logger) {

    return fs.readFileSync(
        logger.getLogFile(),
        'utf8'
    )
        .trim()
        .split('\n')
        .filter(Boolean)
        .map(line => JSON.parse(line));

}


// ==========================================
// TC_UNIT_LOG_001
// Verify console sensitive data masking
// ==========================================

test('TC_UNIT_LOG_001 | Verify console sensitive data masking', (t) => {

    const logger = createTestLogger(t);

    // Capture console output
    const consoleMock = t.mock.method(
        console,
        'log',
        () => {}
    );

    // Pass dummy sensitive data
    logger.info(
        'Email: test@example.com Password: Demo@123'
    );

    assert.equal(consoleMock.mock.calls.length, 1);

    const output =
        consoleMock.mock.calls[0].arguments[0];

    // Verify original sensitive values are absent
    assert.equal(output.includes('test@example.com'), false);

    assert.equal(output.includes('Demo@123'), false);

    // Verify masked values are present
    assert.ok(output.includes('[REDACTED_EMAIL]'));

    assert.ok(output.includes('[REDACTED]'));

});


// ==========================================
// TC_UNIT_LOG_002
// Verify JSONL sensitive data masking
// ==========================================

test('TC_UNIT_LOG_002 | Verify JSONL sensitive data masking', (t) => {

    const logger = createTestLogger(t);

    t.mock.method(console, 'log', () => {});

    logger.info(
        'Card: 4111111111111111 CVV: 123'
    );

    const entries = readLogEntries(logger);

    assert.equal(entries.length, 1);

    assert.equal(
        entries[0].message,
        'Card: [REDACTED_CARD] CVV: [REDACTED]'
    );

    const rawLog = fs.readFileSync(
        logger.getLogFile(),
        'utf8'
    );

    // Verify original payment details are absent
    assert.equal(
        rawLog.includes('4111111111111111'),
        false
    );

    assert.equal(
        rawLog.includes('CVV: 123'),
        false
    );

});


// ==========================================
// TC_UNIT_LOG_003
// Verify all logging levels
// ==========================================

test('TC_UNIT_LOG_003 | Verify masking across all logging levels', (t) => {

    const logger = createTestLogger(t);

    const infoMock =
        t.mock.method(console, 'log', () => {});

    const warnMock =
        t.mock.method(console, 'warn', () => {});

    const errorMock =
        t.mock.method(console, 'error', () => {});

    const debugMock =
        t.mock.method(console, 'debug', () => {});

    // Log dummy token using all four levels
    logger.info('token=demoSecret123');

    logger.warn('token=demoSecret123');

    logger.error('token=demoSecret123');

    logger.debug('token=demoSecret123');

    const entries = readLogEntries(logger);

    assert.equal(entries.length, 4);

    // Verify JSONL logging levels
    assert.deepEqual(
        entries.map(entry => entry.level),
        ['INFO', 'WARN', 'ERROR', 'DEBUG']
    );

    // Verify every JSONL message is masked
    for (const entry of entries) {

        assert.equal(
            entry.message,
            'token=[REDACTED]'
        );

    }

    // Verify every console method is masked
    for (const mock of [
        infoMock,
        warnMock,
        errorMock,
        debugMock
    ]) {

        assert.equal(mock.mock.calls.length, 1);

        const output =
            mock.mock.calls[0].arguments[0];

        assert.equal(
            output.includes('demoSecret123'),
            false
        );

        assert.ok(
            output.includes('token=[REDACTED]')
        );

    }

});


// ==========================================
// TC_UNIT_LOG_004
// Verify sensitive test title masking
// ==========================================

test('TC_UNIT_LOG_004 | Verify sensitive test title masking', (t) => {

    const tempDir = fs.mkdtempSync(
        path.join(os.tmpdir(), 'logger-title-test-')
    );

    t.after(() => {

        fs.rmSync(tempDir, {
            recursive: true,
            force: true
        });

    });

    t.mock.method(console, 'log', () => {});

    const logger = new Logger({

        title: 'TC_UNIT_LOG_004 | Email: test@example.com',

        retry: 0,

        outputPath: (fileName) =>
            path.join(tempDir, fileName)

    });

    logger.info('Test execution started');

    const entries = readLogEntries(logger);

    assert.equal(
        entries[0].testCaseId,
        'TC_UNIT_LOG_004'
    );

    assert.equal(
        entries[0].testTitle,
        'TC_UNIT_LOG_004 | Email: [REDACTED_EMAIL]'
    );

});


// ==========================================
// TC_UNIT_LOG_005
// Verify normal execution log preservation
// ==========================================

test('TC_UNIT_LOG_005 | Verify normal execution log preservation', (t) => {

    const logger = createTestLogger(t);

    t.mock.method(console, 'log', () => {});

    const message =
        '[NAVIGATION] HTTP 200 | 2194ms';

    logger.info(message);

    const entries = readLogEntries(logger);

    assert.equal(entries.length, 1);

    assert.equal(entries[0].message, message);

    assert.equal(entries[0].level, 'INFO');

    assert.equal(entries[0].retry, 0);

    assert.equal(
        entries[0].testCaseId,
        'TC_UNIT_LOG_001'
    );

    assert.ok(
        Number.isFinite(
            Date.parse(entries[0].timestamp)
        )
    );

});


// ==========================================
// TC_UNIT_LOG_006
// Verify failure classification preservation
// ==========================================

test('TC_UNIT_LOG_006 | Verify failure classification preservation', (t) => {

    const logger = createTestLogger(t);

    t.mock.method(console, 'error', () => {});

    const message =
        'Failure classification: ENVIRONMENT_FAILURE';

    logger.error(message);

    const entries = readLogEntries(logger);

    assert.equal(entries.length, 1);

    assert.equal(entries[0].level, 'ERROR');

    assert.equal(entries[0].message, message);

});
