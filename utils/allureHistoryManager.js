
// ==========================================
// Centralized Allure History Manager
// ==========================================

// Import Node.js built-in modules
const fs = require('node:fs');
const path = require('node:path');


// ==========================================
// Project Directory Configuration
// ==========================================

const projectRoot = path.resolve(__dirname, '..');

const historyRoot = path.join(
    projectRoot,
    'reports',
    'allure-history'
);


// ==========================================
// Execution Scope Configuration
// ==========================================

const scopeConfiguration = {

    homepage: {

        resultsDir: 'allure-results',
        reportDir: 'allure-report',
        expectedTests: 1

    },

    'full-suite': {

        resultsDir: 'allure-results',
        reportDir: 'allure-report',
        expectedTests: 34

    },

    diagnostic: {

        resultsDir: 'diagnostic-results/allure-results',
        reportDir: 'diagnostic-results/allure-report',
        expectedTests: 3

    }

};


// ==========================================
// Command Line Arguments
// ==========================================

const action = process.argv[2];

const scope = process.argv[3];

const validActions = [

    'backup',
    'restore',
    'status'

];


// Validate requested action
if (!validActions.includes(action)) {

    console.error('[ERROR] Invalid history action');

    console.error(
        'Available actions:',
        validActions.join(', ')
    );

    process.exit(1);

}


// Validate requested execution scope
if (!Object.hasOwn(scopeConfiguration, scope)) {

    console.error('[ERROR] Invalid execution scope');

    console.error(
        'Available scopes:',
        Object.keys(scopeConfiguration).join(', ')
    );

    process.exit(1);

}


// ==========================================
// Resolve History Paths
// ==========================================

const configuration = scopeConfiguration[scope];

const reportHistoryPath = path.join(

    projectRoot,
    configuration.reportDir,
    'history'

);

const resultsHistoryPath = path.join(

    projectRoot,
    configuration.resultsDir,
    'history'

);

const backupHistoryPath = path.join(

    historyRoot,
    scope

);

const resultsDirectory = path.join(

    projectRoot,
    configuration.resultsDir

);


// ==========================================
// Expected Allure History Files
// ==========================================

const expectedHistoryFiles = [

    'history.json',
    'history-trend.json',
    'duration-trend.json',
    'retry-trend.json',
    'categories-trend.json'

];


// ==========================================
// Validate History Directory
// ==========================================

function validateHistory(directory) {

    if (!fs.existsSync(directory)) {

        throw new Error('History directory does not exist');

    }

    for (const file of expectedHistoryFiles) {

        const filePath = path.join(directory, file);

        if (!fs.existsSync(filePath)) {

            throw new Error(
                `Required history file missing: ${file}`
            );

        }

        // Verify that history file contains valid JSON
        JSON.parse(
            fs.readFileSync(filePath, 'utf8')
        );

    }

}


// ==========================================
// Read Execution Trend
// ==========================================

function readTrend(directory) {

    const trendFile = path.join(

        directory,
        'history-trend.json'

    );

    const trend = JSON.parse(
        fs.readFileSync(trendFile, 'utf8')
    );

    if (!Array.isArray(trend) || trend.length === 0) {

        throw new Error('Invalid or empty history trend');

    }

    return trend;

}


// ==========================================
// Validate Historical Execution Scope
// ==========================================

function validateHistoryScope(directory) {

    const trend = readTrend(directory);

    const validScope = trend.every(entry =>

        entry.data?.total === configuration.expectedTests

    );

    if (!validScope) {

        throw new Error(

            `History scope mismatch. Expected ` +
            `${configuration.expectedTests} tests per execution.`

        );

    }

    return trend;

}


// ==========================================
// Validate Current Execution Scope
// ==========================================

function validateCurrentResults() {

    if (!fs.existsSync(resultsDirectory)) {

        throw new Error('Current result directory missing');

    }

    const resultFiles = fs.readdirSync(resultsDirectory)
        .filter(file => file.endsWith('-result.json'));

    const results = resultFiles.map(file =>

        JSON.parse(

            fs.readFileSync(

                path.join(resultsDirectory, file),

                'utf8'

            )

        )

    );

    const testIds = results.map(result =>
        result.name.split(' | ')[0]
    );

    const uniqueIds = new Set(testIds);

    if (

        results.length !== configuration.expectedTests ||

        uniqueIds.size !== configuration.expectedTests

    ) {

        throw new Error(

            `Current execution scope mismatch. ` +
            `Expected ${configuration.expectedTests} unique tests.`

        );

    }

    if (

        scope === 'homepage' &&

        !uniqueIds.has('TC_HOME_001')

    ) {

        throw new Error('Homepage test case ID mismatch');

    }

    if (

        scope === 'diagnostic' &&

        ![

            'TC_DIAG_FC_001',
            'TC_DIAG_FC_002',
            'TC_DIAG_FC_003'

        ].every(id => uniqueIds.has(id))

    ) {

        throw new Error('Diagnostic test case ID mismatch');

    }

    if (

        scope === 'full-suite' &&

        testIds.some(id => id.startsWith('TC_DIAG_'))

    ) {

        throw new Error(
            'Diagnostic results found in normal execution'
        );

    }

    console.log(

        '[PASS] Current execution scope validated:',

        uniqueIds.size,

        'unique tests'

    );

}


// ==========================================
// Display History Summary
// ==========================================

function displayHistory(directory) {

    const trend = readTrend(directory);

    console.log('Historical executions:', trend.length);

    trend.forEach((entry, index) => {

        const data = entry.data || {};

        console.log(

            `Execution ${index + 1} | ` +

            `Total: ${data.total || 0} | ` +

            `Passed: ${data.passed || 0} | ` +

            `Failed: ${data.failed || 0} | ` +

            `Broken: ${data.broken || 0} | ` +

            `Skipped: ${data.skipped || 0}`

        );

    });

}


// ==========================================
// Backup Previous Allure History
// ==========================================

function backupHistory() {

    console.log('\n[HISTORY BACKUP]');

    if (!fs.existsSync(reportHistoryPath)) {

        console.log('[INFO] Previous report history unavailable');

        console.log('[INFO] First execution may not have history');

        return;

    }

    // Validate source before replacing existing backup
    validateHistory(reportHistoryPath);

    validateHistoryScope(reportHistoryPath);

    fs.mkdirSync(historyRoot, {
        recursive: true
    });

    // Remove previous backup for this scope only
    fs.rmSync(backupHistoryPath, {

        recursive: true,

        force: true

    });

    // Preserve generated report history
    fs.cpSync(

        reportHistoryPath,

        backupHistoryPath,

        { recursive: true }

    );

    validateHistory(backupHistoryPath);

    console.log('[PASS] History backup completed');

    console.log('Backup location:', backupHistoryPath);

    displayHistory(backupHistoryPath);

}


// ==========================================
// Restore Previous Allure History
// ==========================================

function restoreHistory() {

    console.log('\n[HISTORY RESTORE]');

    // Ensure current results match the selected scope
    validateCurrentResults();

    if (!fs.existsSync(backupHistoryPath)) {

        console.log('[INFO] No previous history for this scope');

        console.log('[INFO] New history baseline will be created');

        return;

    }

    validateHistory(backupHistoryPath);

    validateHistoryScope(backupHistoryPath);

    // Remove old history from current results
    fs.rmSync(resultsHistoryPath, {

        recursive: true,

        force: true

    });

    // Restore previous history into current results
    fs.cpSync(

        backupHistoryPath,

        resultsHistoryPath,

        { recursive: true }

    );

    validateHistory(resultsHistoryPath);

    console.log('[PASS] Previous history restored');

    console.log('Restore location:', resultsHistoryPath);

    displayHistory(resultsHistoryPath);

}


// ==========================================
// Display History Status
// ==========================================

function showStatus() {

    console.log('\n[HISTORY STATUS]');

    console.log(

        'Report history available:',

        fs.existsSync(reportHistoryPath)

    );

    console.log(

        'Backup history available:',

        fs.existsSync(backupHistoryPath)

    );

    console.log(

        'Results history available:',

        fs.existsSync(resultsHistoryPath)

    );

    if (fs.existsSync(backupHistoryPath)) {

        validateHistory(backupHistoryPath);

        validateHistoryScope(backupHistoryPath);

        displayHistory(backupHistoryPath);

    }

}


// ==========================================
// Execute Requested History Action
// ==========================================

console.log('==========================================');
console.log('ALLURE HISTORY MANAGER');
console.log('Action:', action.toUpperCase());
console.log('Scope:', scope.toUpperCase());
console.log('==========================================');

try {

    switch (action) {

        case 'backup':

            backupHistory();

            break;

        case 'restore':

            restoreHistory();

            break;

        case 'status':

            showStatus();

            break;

    }

    console.log('\n==========================================');
    console.log('History operation: SUCCESS');
    console.log('==========================================');

    process.exitCode = 0;

} catch (error) {

    console.error('\n[ERROR]', error.message);

    console.log('==========================================');
    console.log('History operation: FAILED');
    console.log('==========================================');

    process.exitCode = 1;

}
