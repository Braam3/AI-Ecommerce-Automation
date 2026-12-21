
// Import Playwright base test and assertions
const { test: base, expect } = require('@playwright/test');


// ==========================================
// Import Page Object classes
// ==========================================

const { HomePage } = require('../pages/HomePage');
const { SignupPage } = require('../pages/SignupPage');
const { LoginPage } = require('../pages/LoginPage');
const { ProductsPage } = require('../pages/ProductsPage');
const { CartPage } = require('../pages/CartPage');
const { CheckoutPage } = require('../pages/CheckoutPage');
const { PaymentPage } = require('../pages/PaymentPage');
const { ContactUsPage } = require('../pages/ContactUsPage');
const { SubscriptionPage } = require('../pages/SubscriptionPage');


// ==========================================
// Import framework utilities
// ==========================================

// Automatic advertisement dismissal
const { registerAdHandler } = require('../utils/adUtils');

// Advertisement network blocking
const { registerAdBlocking } = require('../utils/adNetworkUtils');

// Environment monitoring
const { checkServerResponse } = require('../utils/environmentUtils');

// Centralized logging utility
const { Logger } = require('../utils/logger');

// Centralized failure classification utility
const { classifyFailure } = require('../utils/failureClassifier');

// ==========================================
// Extend Playwright base test
// ==========================================

const test = base.extend({

    // ==========================================
    // Automatic centralized logger
    // ==========================================

    logger: [async ({ }, use, testInfo) => {

        const logger = new Logger(testInfo);

        const startTime = Date.now();

        logger.info('Test execution started');

        logger.info(
            `Test title: ${testInfo.title}`
        );

        logger.info(
            `Tags: ${testInfo.tags.join(', ')}`
        );

        logger.info(
            `Retry attempt: ${testInfo.retry}`
        );

        logger.debug(
            `Worker index: ${testInfo.workerIndex}`
        );

        try {

            // Make logger available to dependent fixtures
            // and individual test cases
            await use(logger);

        } finally {

            const duration = Date.now() - startTime;

            const status = testInfo.status;

            logger.info(
                `Execution status: ${status.toUpperCase()}`
            );

            logger.info(
                `Expected status: ${testInfo.expectedStatus}`
            );

            logger.info(
                `Execution duration: ${duration} ms`
            );

            // Classify unexpected execution failures
            if (
                status !== testInfo.expectedStatus &&
                status !== 'skipped'
            ) {

                const failureType =
                    classifyFailure(testInfo);

                logger.error(
                    `Failure classification: ${failureType}`
                );

                testInfo.annotations.push({

                    type: 'failure-classification',

                    description: failureType

                });

                // Record available error details
                for (const error of testInfo.errors) {

                    logger.error(
                        error.message || 'Unknown execution error'
                    );

                }

            } else if (status === 'skipped') {

                logger.warn('Test execution skipped');

            } else {

                logger.info(
                    'Test completed with expected status'
                );

            }

            logger.info('Test execution finished');

            // Attach structured execution logs
            // to the Playwright HTML report
            await testInfo.attach(
                'Execution Log',
                {

                    path: logger.getLogFile(),

                    contentType: 'application/x-ndjson'

                }
            );

        }

    }, { auto: true }],


    // ==========================================
    // Configurable advertisement execution mode
    // ==========================================

    adMode: [

        process.env.AD_MODE || 'block',

        { option: true }

    ],


    // ==========================================
    // Automatic advertisement management
    // ==========================================

    advertisementHandler: [async (
        { page, baseURL, adMode, logger },
        use,
        testInfo
    ) => {

        // Validate advertisement configuration
        if (!['block', 'allow'].includes(adMode)) {

            throw new Error(
                `[CONFIGURATION_FAILURE] Invalid AD_MODE: ${adMode}`
            );

        }

        logger.info(
            `[ADVERTISEMENT] Execution mode: ${adMode.toUpperCase()}`
        );


        // Store network blocking controller
        let adBlocking = null;


        // Register network blocking when enabled
        if (adMode === 'block') {

            adBlocking = await registerAdBlocking(
                page,
                baseURL,
                logger
            );

        }


        // Record advertisement execution mode
        testInfo.annotations.push({

            type: 'advertisement-mode',

            description: adMode.toUpperCase()

        });


        try {

            // Register automatic advertisement dismissal
            // Also acts as fallback in BLOCK mode
            await registerAdHandler(page, testInfo, logger);

            logger.debug(
                '[ADVERTISEMENT] Automatic handler registered'
            );


            // Execute test case
            await use();

        } finally {

            // Generate advertisement blocking report
            if (adBlocking) {

                const blockedRequests =
                    adBlocking.blockedRequests;

                logger.info(
                    `[ADVERTISEMENT] Blocked requests: ${blockedRequests.length}`
                );

                try {

                    await testInfo.attach(
                        'Advertisement Network Summary',
                        {

                            body: JSON.stringify({

                                mode: adMode,

                                totalBlockedRequests:
                                    blockedRequests.length,

                                requests: blockedRequests

                            }, null, 2),

                            contentType: 'application/json'

                        }
                    );

                } finally {

                    // Remove network interception
                    await adBlocking.dispose();

                    logger.debug(
                        '[ADVERTISEMENT] Network interception removed'
                    );

                }

            }

        }

    }, { auto: true }],


    // ==========================================
    // Automatic HTTP response monitoring
    // ==========================================

    environmentMonitor: [async (
        { page, baseURL, logger },
        use,
        testInfo
    ) => {

        const environmentErrors = [];

        const applicationOrigin =
            new URL(baseURL).origin;


        // Monitor HTTP responses
        const responseHandler = response => {

            const request = response.request();


            // Ignore third-party responses
            if (
                new URL(response.url()).origin !==
                applicationOrigin
            ) {

                return;

            }


            // Identify navigation requests
            const isNavigation =
                request.isNavigationRequest();


            // Identify AJAX and Fetch requests
            const isAjaxRequest = [
                'xhr',
                'fetch'
            ].includes(request.resourceType());


            // Ignore unrelated resource requests
            if (!isNavigation && !isAjaxRequest) {

                return;

            }


            // Monitor only main frame requests
            try {

                if (request.frame() !== page.mainFrame()) {

                    return;

                }

            } catch {

                // Ignore requests without an available frame
                return;

            }


            // Identify request category
            const requestType = isNavigation
                ? 'Page navigation'
                : 'AJAX request';


            try {

                checkServerResponse(
                    response,
                    requestType
                );

            } catch (error) {

                // Capture environment failure details
                environmentErrors.push({

                    message: error.message,

                    status: response.status(),

                    url: response.url(),

                    method: request.method(),

                    resourceType: request.resourceType(),

                    requestType: requestType,

                    timestamp: new Date().toISOString()

                });

                logger.error(error.message);

            }

        };


        // Start monitoring before test execution
        page.on(
            'response',
            responseHandler
        );

        logger.debug(
            '[ENVIRONMENT] HTTP response monitoring started'
        );


        try {

            // Execute test case
            await use();

        } finally {

            // Stop monitoring after test execution
            page.off(
                'response',
                responseHandler
            );

            logger.debug(
                '[ENVIRONMENT] HTTP response monitoring stopped'
            );


            if (environmentErrors.length > 0) {

                logger.warn(
                    `[ENVIRONMENT] Server errors detected: ${environmentErrors.length}`
                );

                // Attach environment errors to test report
                await testInfo.attach(
                    'Environment Errors',
                    {

                        body: JSON.stringify(
                            environmentErrors,
                            null,
                            2
                        ),

                        contentType: 'application/json'

                    }
                );


                // Add annotation to test report
                testInfo.annotations.push({

                    type: 'environment',

                    description:
                        'Server errors detected during execution'

                });

            } else {

                logger.info(
                    '[ENVIRONMENT] No monitored server errors detected'
                );

            }

        }

    }, { auto: true }],


    // ==========================================
    // Page Object fixtures
    // ==========================================

    homePage: async ({ page, logger }, use) => {

        await use(new HomePage(page, logger));

    },

    signupPage: async ({ page, logger }, use) => {

        await use(new SignupPage(page, logger));

    },

    loginPage: async ({ page, logger }, use) => {

        await use(new LoginPage(page, logger));

    },

    productsPage: async ({ page, logger }, use) => {

        await use(new ProductsPage(page, logger));

    },


    cartPage: async ({ page, logger }, use) => {

        await use(new CartPage(page, logger));

    },


    checkoutPage: async ({ page, logger }, use) => {

        await use(new CheckoutPage(page, logger));

    },


    paymentPage: async ({ page, logger }, use) => {

        await use(new PaymentPage(page, logger));

    },


    contactUsPage: async ({ page, logger }, use) => {

        await use(new ContactUsPage(page, logger));

    },


    subscriptionPage: async ({ page, logger }, use) => {

        await use(new SubscriptionPage(page, logger));

    }

});


// ==========================================
// Export custom test and assertions
// ==========================================

module.exports = { test, expect };
