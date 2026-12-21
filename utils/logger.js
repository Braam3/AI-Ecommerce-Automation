
// Import Node.js built-in modules
const fs = require('node:fs');
const path = require('node:path');

// Import sensitive data masking utility
const { maskSensitiveData } = require('./sensitiveDataMasker');


// Centralized logging utility
class Logger {

    constructor(testInfo) {

        // Extract test case ID from test title
        this.testCaseId =
            testInfo.title.match(/^TC_[A-Z0-9_]+/)?.[0]
            || 'UNKNOWN_TC';

        // Store sanitized test title
        this.testTitle = maskSensitiveData(testInfo.title);

        // Store retry information
        this.retry = testInfo.retry;

        // Generate unique test-specific log file path
        this.logFile = testInfo.outputPath('execution.jsonl');

        // Ensure log directory exists
        fs.mkdirSync(
            path.dirname(this.logFile),
            { recursive: true }
        );

        // Initialize execution log file
        fs.writeFileSync(this.logFile, '', 'utf8');

    }


    // Centralized log generation
    log(level, message) {

        // Mask sensitive information before logging
        const sanitizedMessage = maskSensitiveData(message);


        // Generate structured log entry
        const logEntry = {

            timestamp: new Date().toISOString(),

            level,

            testCaseId: this.testCaseId,

            testTitle: this.testTitle,

            retry: this.retry,

            message: sanitizedMessage

        };


        // Generate readable console output
        const consoleMessage =
            `[${logEntry.timestamp}] ` +
            `[${level}] ` +
            `[${this.testCaseId}] ` +
            `${logEntry.message}`;


        // Print sanitized message according to logging level
        switch (level) {

            case 'ERROR':
                console.error(consoleMessage);
                break;

            case 'WARN':
                console.warn(consoleMessage);
                break;

            case 'DEBUG':
                console.debug(consoleMessage);
                break;

            default:
                console.log(consoleMessage);

        }


        // Write sanitized structured log to execution file
        fs.appendFileSync(
            this.logFile,
            JSON.stringify(logEntry) + '\n',
            'utf8'
        );

    }


    // Information logging
    info(message) {

        this.log('INFO', message);

    }


    // Warning logging
    warn(message) {

        this.log('WARN', message);

    }


    // Error logging
    error(message) {

        this.log('ERROR', message);

    }


    // Debug logging
    debug(message) {

        this.log('DEBUG', message);

    }


    // Return execution log file path
    getLogFile() {

        return this.logFile;

    }

}


// Export centralized logger
module.exports = { Logger };
