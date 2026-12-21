
// Import custom fixtures and assertions
const { test, expect } = require('../fixtures/testFixtures');

// Import Allure metadata API
const allure = require('allure-js-commons');

// Import reusable account cleanup utility
const { cleanupAccount } = require('../utils/accountUtils');


// ==========================================
// TC_UTIL_ACC_001
// Validate account cleanup after environment failure
// ==========================================

test(
    'TC_UTIL_ACC_001 | Verify account cleanup with active session after environment failure',

    {
        tag: ['@utility', '@negative']
    },

    async ({ page, signupPage, loginPage, logger }) => {

        // Allure metadata configuration
        await allure.epic('Automation Framework');
        await allure.feature('Account Cleanup');
        await allure.story('Active Session Recovery');
        await allure.severity('critical');

        await allure.description(
            'Verify that the reusable account cleanup utility ' +
            'recovers an active authenticated session after a ' +
            'simulated checkout HTTP 503 environment failure, ' +
            'completes the mocked account deletion workflow, ' +
            'verifies the account deletion confirmation and URL, ' +
            'and performs exactly one recovery request and one ' +
            'deletion request without unexpected network requests.'
        );


        // Test execution
        logger.info(
            '[ACCOUNT_VALIDATION] Starting account cleanup validation'
        );

        // Simulated test user
        const user = {
            name: 'Mock Test User',
            email: 'mock@example.com',
            password: 'MockPassword123'
        };

        // Do not log actual user credentials
        logger.debug(
            '[TEST_DATA] Mock test user prepared'
        );

        // Track mock requests
        let recoveryRequests = 0;
        let deletionRequests = 0;
        let unexpectedRequests = 0;

        logger.debug(
            '[MOCK] Network request counters initialized'
        );

        logger.info(
            '[MOCK] Registering centralized network interception'
        );


        // Centralized network mocking
        await page.route('**/*', async route => {

            const request = route.request();
            const url = new URL(request.url());
            const method = request.method();


            // Block external network requests
            if (
                url.origin !== 'https://automationexercise.com'
            ) {

                unexpectedRequests++;

                logger.warn(
                    `[MOCK] Blocking external request to origin: ${url.origin}`
                );

                await route.abort();

                return;

            }


            // Simulate checkout HTTP 503 failure
            if (
                url.pathname === '/checkout' &&
                method === 'GET'
            ) {

                logger.warn(
                    '[MOCK] Intentionally simulating checkout HTTP 503 failure'
                );

                await route.fulfill({
                    status: 503,
                    contentType: 'text/html',
                    body: `
                        <html>
                            <body>
                                <h1>
                                    This website is under heavy load
                                </h1>
                            </body>
                        </html>
                    `
                });

                return;

            }


            // Simulate authenticated session recovery
            if (
                url.pathname === '/login' &&
                method === 'GET'
            ) {

                recoveryRequests++;

                logger.info(
                    '[MOCK] Returning authenticated session'
                );

                logger.debug(
                    `[MOCK] Session recovery request count: ${recoveryRequests}`
                );

                await route.fulfill({
                    status: 200,
                    contentType: 'text/html',
                    body: `
                        <html>
                            <body>

                                <a href="/logout">
                                    Logout
                                </a>

                                <a href="/delete_account">
                                    Delete Account
                                </a>

                                <a>
                                    Logged in as <b>${user.name}</b>
                                </a>

                            </body>
                        </html>
                    `
                });

                return;

            }


            // Simulate account deletion
            if (
                url.pathname === '/delete_account' &&
                method === 'GET'
            ) {

                deletionRequests++;

                logger.info(
                    '[MOCK] Account deletion requested'
                );

                logger.debug(
                    `[MOCK] Account deletion request count: ${deletionRequests}`
                );

                await route.fulfill({
                    status: 200,
                    contentType: 'text/html',
                    body: `
                        <html>
                            <body>

                                <h2 data-qa="account-deleted">
                                    Account Deleted!
                                </h2>

                            </body>
                        </html>
                    `
                });

                return;

            }


            // Handle favicon requests
            if (url.pathname === '/favicon.ico') {

                await route.fulfill({
                    status: 204,
                    body: ''
                });

                return;

            }


            // Block unexpected requests
            unexpectedRequests++;

            // Avoid logging query parameters
            logger.error(
                `[MOCK] Unexpected request: ${method} ${url.origin}${url.pathname}`
            );

            logger.debug(
                `[MOCK] Unexpected request count: ${unexpectedRequests}`
            );

            await route.abort();

        });

        logger.info(
            '[MOCK] Network interception registered successfully'
        );


        // ==========================================
        // Step 1: Simulate environment failure
        // ==========================================

        await test.step(
            'Simulate checkout environment failure',
            async () => {

                logger.info(
                    '[ACCOUNT_VALIDATION] Navigating to simulated checkout failure'
                );

                const response = await page.goto('/checkout');

                logger.debug(
                    '[VALIDATION] Expected checkout HTTP status: 503'
                );

                logger.debug(
                    `[VALIDATION] Actual checkout HTTP status: ${response.status()}`
                );

                expect(response.status()).toBe(503);

                logger.info(
                    '[VALIDATION] Expected checkout HTTP 503 verified'
                );

                logger.debug(
                    '[VALIDATION] Checking logged-in user visibility'
                );

                await expect(
                    loginPage.loggedInUser
                ).not.toBeVisible();

                logger.info(
                    '[VALIDATION] Logged-in user indicator is not visible on error page'
                );

                logger.info(
                    '[ACCOUNT_VALIDATION] Environment failure simulated successfully'
                );

            }
        );


        // ==========================================
        // Step 2: Execute account cleanup utility
        // ==========================================

        await test.step(
            'Recover active session and cleanup account',
            async () => {

                logger.info(
                    '[ACCOUNT_VALIDATION] Starting centralized account cleanup utility'
                );

                logger.debug(
                    '[ACCOUNT_VALIDATION] Attempting active session recovery'
                );

                // Pass the same centralized logger
                await cleanupAccount({
                    page,
                    signupPage,
                    loginPage,
                    user,
                    logger
                });

                logger.info(
                    '[ACCOUNT_VALIDATION] Account cleanup utility completed'
                );

            }
        );


        // ==========================================
        // Step 3: Verify successful cleanup
        // ==========================================

        await test.step(
            'Verify session recovery and account cleanup',
            async () => {

                logger.debug(
                    '[VALIDATION] Verifying account deletion confirmation'
                );

                await expect(
                    signupPage.accountDeletedMessage
                ).toHaveText(/account deleted/i);

                logger.info(
                    '[VALIDATION] Account deletion confirmation verified'
                );


                logger.debug(
                    '[VALIDATION] Verifying account deletion URL'
                );

                await expect(page).toHaveURL(
                    /\/delete_account\/?$/
                );

                logger.info(
                    '[VALIDATION] Account deletion URL verified'
                );


                // Verify recovery occurred exactly once
                logger.debug(
                    '[VALIDATION] Expected recovery requests: 1'
                );

                logger.debug(
                    `[VALIDATION] Actual recovery requests: ${recoveryRequests}`
                );

                expect(recoveryRequests).toBe(1);

                logger.info(
                    '[VALIDATION] Active session recovery executed exactly once'
                );


                // Verify deletion occurred exactly once
                logger.debug(
                    '[VALIDATION] Expected deletion requests: 1'
                );

                logger.debug(
                    `[VALIDATION] Actual deletion requests: ${deletionRequests}`
                );

                expect(deletionRequests).toBe(1);

                logger.info(
                    '[VALIDATION] Account deletion executed exactly once'
                );


                // Verify no unexpected requests occurred
                logger.debug(
                    '[VALIDATION] Expected unexpected requests: 0'
                );

                logger.debug(
                    `[VALIDATION] Actual unexpected requests: ${unexpectedRequests}`
                );

                expect(unexpectedRequests).toBe(0);

                logger.info(
                    '[VALIDATION] No unexpected network requests detected'
                );

                logger.info(
                    '[ACCOUNT_VALIDATION] Active session recovery verified successfully'
                );

            }
        );

        logger.info(
            '[ACCOUNT_VALIDATION] Account cleanup validation completed successfully'
        );

    }
);
