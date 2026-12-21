
// ==========================================
// Centralized Allure Failure Categories
// ==========================================

const allureCategories = [

    // 1. Configuration Failure
    {
        name: 'Configuration Failure',
        matchedStatuses: ['failed', 'broken'],
        messageRegex: '(?s).*\\[CONFIGURATION_FAILURE\\].*'
    },

    // 2. Environment Failure
    {
        name: 'Environment Failure',
        matchedStatuses: ['failed', 'broken'],
        messageRegex: '(?s).*\\[ENVIRONMENT_FAILURE\\].*'
    },

    // 3. Advertisement Failure
    {
        name: 'Advertisement Failure',
        matchedStatuses: ['failed', 'broken'],
        messageRegex: '(?s).*\\[ADVERTISEMENT_FAILURE\\].*'
    },

    // 4. Navigation Timeout
    {
        name: 'Navigation Timeout',
        matchedStatuses: ['failed', 'broken'],
        messageRegex: '(?s).*\\[NAVIGATION_TIMEOUT\\].*'
    },

    // 5. Navigation Failure
    {
        name: 'Navigation Failure',
        matchedStatuses: ['failed', 'broken'],
        messageRegex: '(?s).*\\[NAVIGATION_FAILURE\\].*'
    },

    // 6. Test Execution Timeout
    {
        name: 'Test Execution Timeout',
        matchedStatuses: ['failed', 'broken'],
        messageRegex:
            '(?is).*(Test timeout|Test exceeded timeout).*'
    },

    // 7. Execution Interrupted
    {
        name: 'Execution Interrupted',
        matchedStatuses: ['failed', 'broken', 'skipped'],
        messageRegex:
            '(?is).*(Test was interrupted|Execution interrupted).*'
    },

    // 8. Assertion Failure
    {
        name: 'Assertion Failure',
        matchedStatuses: ['failed', 'broken'],
        messageRegex: '(?s).*expect\\(.*'
    },

    // 9. Unclassified Failure
    {
        name: 'Unclassified Failure',
        matchedStatuses: ['failed', 'broken']
    }

];

// Export reusable Allure category configuration
module.exports = { allureCategories };
