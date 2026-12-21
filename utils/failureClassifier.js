
// ==========================================
// Centralized Failure Classification Utility
// ==========================================

function classifyFailure(testInfo) {

    // Collect all available error messages
    const errorMessage = testInfo.errors
        .map(error => error.message || '')
        .join('\n');


    // Configuration failure
    if (errorMessage.includes('[CONFIGURATION_FAILURE]')) {

        return 'CONFIGURATION_FAILURE';

    }


    // Environment or server failure
    if (errorMessage.includes('[ENVIRONMENT_FAILURE]')) {

        return 'ENVIRONMENT_FAILURE';

    }


    // Advertisement handling failure
    if (errorMessage.includes('[ADVERTISEMENT_FAILURE]')) {

        return 'ADVERTISEMENT_FAILURE';

    }


    // Navigation timeout
    if (errorMessage.includes('[NAVIGATION_TIMEOUT]')) {

        return 'NAVIGATION_TIMEOUT';

    }


    // Navigation failure
    if (errorMessage.includes('[NAVIGATION_FAILURE]')) {

        return 'NAVIGATION_FAILURE';

    }


    // Overall test execution timeout
    if (testInfo.status === 'timedOut') {

        return 'TEST_TIMEOUT';

    }


    // Execution interrupted
    if (testInfo.status === 'interrupted') {

        return 'EXECUTION_INTERRUPTED';

    }


    // Assertion failure
    if (errorMessage.includes('expect(')) {

        return 'ASSERTION_FAILURE';

    }


    // Unknown failure category
    return 'UNCLASSIFIED_FAILURE';

}


// Export reusable failure classification utility
module.exports = { classifyFailure };
