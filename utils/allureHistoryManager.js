// ==========================================
// Centralized Allure History Manager
// ==========================================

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


// Expected full-suite test case IDs
const fullSuiteIds = [

    ...generateIds('TC_HOME', 1),
    ...generateIds('TC_REG', 2),
    ...generateIds('TC_LOGIN', 5),
    ...generateIds('TC_PROD', 5),
    ...generateIds('TC_CART', 5),
    ...generateIds('TC_CHK', 6),
    ...generateIds('TC_CONTACT', 4),
    ...generateIds('TC_SUB', 3),
    ...generateIds('TC_UTIL_AD', 2),
    ...generateIds('TC_UTIL_ENV', 1),
    ...generateIds('TC_UTIL_ACC', 1)

];


// Expected diagnostic test case IDs
const diagnosticIds = [

    'TC_DIAG_FC_001',
    'TC_DIAG_FC_002',
    'TC_DIAG_FC_003'

];


// ==========================================
// Execution Scope Configuration
// ==========================================

const scopeConfiguration = {

    homepage: {

        resultsDir: 'allure-results',
        reportDir: 'allure-report',
        expectedIds: ['TC_HOME_001']

    },

    'full-suite': {

        resultsDir: 'allure-results',
        reportDir: 'allure-report',
        expectedIds: fullSuiteIds

    },

    diagnostic: {

        resultsDir: 'diagnostic-results/allure-results',
        reportDir: 'diagnostic-results/allure-report',
        expectedIds: diagnosticIds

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

const expectedIds = configuration.expectedIds;

const expectedTests = expectedIds.length;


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

        if (
            !fs.existsSync(filePath) ||
            !fs.statSync(filePath).isFile()
        ) {

            throw new Error(
                `Required history file missing: ${file}`
            );

        }

        // Verify that history contains valid JSON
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

        entry?.data?.total === expectedTests

    );

    if (!validScope) {

        throw new Error(

            `History scope mismatch. Expected ` +
            `${expectedTests} tests per execution.`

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


    // Extract test case IDs from Allure results
    const testIds = results.map(result => {

        if (typeof result.name !== 'string') {

            throw new Error('Invalid Allure result name');

        }

        return result.name.split(' | ')[0];

    });


    const uniqueIds = new Set(testIds);


    // Detect duplicate results
    const duplicateIds = [

        ...new Set(

            testIds.filter(
                (id, index) => testIds.indexOf(id) !== index
            )

        )

    ];


    // Detect missing expected test cases
    const missingIds = expectedIds.filter(

        id => !uniqueIds.has(id)

    );


    // Detect unexpected test cases
    const unexpectedIds = [...uniqueIds].filter(

        id => !expectedIds.includes(id)

    );


    console.log('Expected results:', expectedTests);
    console.log('Actual results:', results.length);
    console.log('Unique test IDs:', uniqueIds.size);


    if (duplicateIds.length > 0) {

        console.error(
            '[ERROR] Duplicate test IDs:',
            duplicateIds.join(', ')
        );

    }


    if (missingIds.length > 0) {

        console.error(
            '[ERROR] Missing test IDs:',
            missingIds.join(', ')
        );

    }


    if (unexpectedIds.length > 0) {

        console.error(
            '[ERROR] Unexpected test IDs:',
            unexpectedIds.join(', ')
        );

    }


    // Require exact execution scope
    if (

        results.length !== expectedTests ||

        uniqueIds.size !== expectedTests ||

        duplicateIds.length > 0 ||

        missingIds.length > 0 ||

        unexpectedIds.length > 0

    ) {

        throw new Error(

            `Current execution scope mismatch. ` +
            `Expected exactly ${expectedTests} test cases.`

        );

    }


    console.log(

        '[PASS] Current execution scope validated:',

        uniqueIds.size,

        'exact test case IDs'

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
// Backup Generated Allure History
// ==========================================

function backupHistory() {

    console.log('\n[HISTORY BACKUP]');


    // Ensure current results match the selected scope
    validateCurrentResults();


    if (!fs.existsSync(reportHistoryPath)) {

        throw new Error(
            'Generated report history unavailable'
        );

    }


    // Validate source before replacing existing backup
    validateHistory(reportHistoryPath);

    validateHistoryScope(reportHistoryPath);


    fs.mkdirSync(historyRoot, {

        recursive: true

    });


    // Prepare a temporary backup directory
    const temporaryBackup = fs.mkdtempSync(

        path.join(historyRoot, `${scope}-temp-`)

    );

    const previousBackup = path.join(
        temporaryBackup,
        'previous'
    );

    const newBackup = path.join(
        temporaryBackup,
        'new'
    );

    let previousMoved = false;
    let newInstalled = false;


    try {

        // Copy and validate new history first
        fs.cpSync(

            reportHistoryPath,

            newBackup,

            { recursive: true }

        );

        validateHistory(newBackup);

        validateHistoryScope(newBackup);


        // Preserve existing backup until replacement succeeds
        if (fs.existsSync(backupHistoryPath)) {

            fs.renameSync(
                backupHistoryPath,
                previousBackup
            );

            previousMoved = true;

        }


        // Install validated history
        fs.renameSync(

            newBackup,

            backupHistoryPath

        );

        newInstalled = true;

        validateHistory(backupHistoryPath);

        validateHistoryScope(backupHistoryPath);

    } catch (error) {

        // Remove unsuccessful replacement
        if (newInstalled) {

            fs.rmSync(backupHistoryPath, {

                recursive: true,
                force: true

            });

        }

        // Restore previous backup if replacement fails
        if (previousMoved) {

            fs.renameSync(

                previousBackup,

                backupHistoryPath

            );

        }

        throw error;

    }


    // Remove temporary files after successful replacement
    fs.rmSync(temporaryBackup, {

        recursive: true,
        force: true

    });


    console.log('[PASS] History backup completed');

    console.log('Backup location:', backupHistoryPath);

    displayHistory(backupHistoryPath);

}


// ==========================================
// Restore Previous Allure History
// ==========================================

function restoreHistory() {

    console.log('\n[HISTORY RESTORE]');


    // Ensure current results match selected scope
    validateCurrentResults();


    if (!fs.existsSync(backupHistoryPath)) {

        // Remove stale history before creating a new baseline
        fs.rmSync(resultsHistoryPath, {

            recursive: true,
            force: true

        });

        console.log('[INFO] No previous history for this scope');

        console.log('[INFO] New history baseline will be created');

        return;

    }


    // Validate backup before restoring
    validateHistory(backupHistoryPath);

    validateHistoryScope(backupHistoryPath);


    // Remove old history from current results
    fs.rmSync(resultsHistoryPath, {

        recursive: true,
        force: true

    });


    // Restore previous history
    fs.cpSync(

        backupHistoryPath,

        resultsHistoryPath,

        { recursive: true }

    );


    validateHistory(resultsHistoryPath);

    validateHistoryScope(resultsHistoryPath);


    console.log('[PASS] Previous history restored');

    console.log('Restore location:', resultsHistoryPath);

    displayHistory(resultsHistoryPath);

}


// ==========================================
// Display History Status
// ==========================================

function showStatus() {

    console.log('\n[HISTORY STATUS]');

    console.log('Expected test cases:', expectedTests);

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

    } else {

        console.log(

            '[INFO] No previous history for this scope'

        );

    }

}


// ==========================================
// Execute Requested History Action
// ==========================================

console.log('==========================================');
console.log('ALLURE HISTORY MANAGER');
console.log('Action:', action.toUpperCase());
console.log('Scope:', scope.toUpperCase());
console.log('Expected tests:', expectedTests);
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