
// Import Playwright error types
const { errors } = require('@playwright/test');


// ==========================================
// Fallback logger for backward compatibility
// ==========================================

const fallbackLogger = {

    info: message => console.log(message),

    debug: message => console.debug(message),

    warn: message => console.warn(message),

    error: message => console.error(message)

};


// ==========================================
// Custom error class for environment failures
// ==========================================

class EnvironmentError extends Error {

    constructor(message, details = {}) {

        super(message);

        this.name = 'EnvironmentError';

        this.details = details;

    }

}


// ==========================================
// Validate HTTP server response
// ==========================================

function checkServerResponse(response, stage = 'Navigation') {

    if (!response) {
        return;
    }

    const status = response.status();

    const url = response.url();

    // Handle all HTTP 5xx server errors
    if (status >= 500 && status < 600) {

        throw new EnvironmentError(
            `[ENVIRONMENT_FAILURE] HTTP ${status} at ${stage}: ${url}`,
            {
                status,
                url,
                stage
            }
        );

    }

}


// ==========================================
// Check visible environment error messages
// ==========================================

async function checkEnvironment(page, stage = 'Page validation') {

    const errorMessages = [

        'This website is under heavy load',
        'Web server is returning an unknown error',
        'Web server is down',
        'Connection timed out',
        'Bad gateway',
        'Gateway time-out',
        'Service unavailable',
        'Internal server error'

    ];

    for (const message of errorMessages) {

        const errorLocator = page.getByText(message, {
            exact: false
        }).first();

        if (await errorLocator.isVisible()) {

            throw new EnvironmentError(
                `[ENVIRONMENT_FAILURE] ${message} at ${stage}`,
                {
                    url: page.url(),
                    stage,
                    message
                }
            );

        }

    }

}


// ==========================================
// Centralized safe page navigation
// ==========================================

async function navigateSafely(
    page,
    path,
    stage = 'Page navigation',
    options = {},
    logger = fallbackLogger
) {

    // Prepare navigation options
    const navigationOptions = {

        waitUntil: 'domcontentloaded',

        ...options

    };


    // Log navigation details
    logger.info(
        `[NAVIGATION] ${stage}: ${path}`
    );

    logger.debug(
        `[NAVIGATION] Wait strategy: ${navigationOptions.waitUntil}`
    );


    // Track navigation duration
    const startTime = Date.now();

    let response;

    try {

        // Navigate to requested page
        response = await page.goto(
            path,
            navigationOptions
        );

    } catch (error) {

        // Classify navigation timeout separately
        if (error instanceof errors.TimeoutError) {

            const duration = Date.now() - startTime;

            const navigationError = new Error(

                `[NAVIGATION_TIMEOUT] ${stage}: ${path}`,

                {
                    cause: error
                }

            );

            navigationError.name = 'NavigationTimeoutError';

            navigationError.details = {

                stage,

                requestedPath: path,

                currentUrl: page.url(),

                waitUntil: navigationOptions.waitUntil,

                durationMs: duration,

                originalMessage: error.message

            };


            // Record navigation timeout
            logger.error(
                navigationError.message
            );

            logger.debug(
                JSON.stringify(navigationError.details)
            );

            throw navigationError;

        }


        // Record other navigation failures
        logger.error(
            `[NAVIGATION_FAILURE] ${stage}: ${error.message}`
        );

        // Preserve original navigation failure
        throw error;

    }


    // Verify HTTP response is available
    if (!response) {

        const message =
            `[NAVIGATION_FAILURE] No HTTP response at ${stage}`;

        logger.error(message);

        throw new Error(message);

    }


    // Immediately detect server errors
    checkServerResponse(response, stage);


    // Validate unsuccessful HTTP responses
    if (!response.ok()) {

        const message =
            `[NAVIGATION_FAILURE] HTTP ${response.status()} at ${stage}`;

        logger.error(message);

        throw new Error(message);

    }


    // Check visible environment errors
    await checkEnvironment(page, stage);


    // Log successful navigation
    logger.info(
        `[NAVIGATION] HTTP ${response.status()} | ${Date.now() - startTime}ms`
    );


    // Return response for additional validation
    return response;

}


// ==========================================
// Export reusable environment utilities
// ==========================================

module.exports = {

    EnvironmentError,

    checkServerResponse,

    checkEnvironment,

    navigateSafely

};