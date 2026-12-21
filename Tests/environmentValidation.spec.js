
// Import custom fixtures and assertions
const { test, expect } = require('../fixtures/testFixtures');

// Import Allure metadata API
const allure = require('allure-js-commons');


// ==========================================
// TC_UTIL_ENV_001
// Validate AJAX HTTP 503 error detection
// ==========================================

test(
    'TC_UTIL_ENV_001 | Verify AJAX HTTP 503 error detection',

    {
        tag: ['@utility', '@negative']
    },

    async ({ page, baseURL, logger }, testInfo) => {

        // Allure metadata configuration
        await allure.epic('Automation Framework');
        await allure.feature('Environment Monitoring');
        await allure.story('AJAX Server Error Detection');
        await allure.severity('critical');

        await allure.description(
            'Verify that a mocked application loads successfully ' +
            'with HTTP 200, triggers a simulated AJAX HTTP 503 ' +
            'Service Unavailable response through a fetch request, ' +
            'displays the expected HTTP status on the application UI ' +
            'and executes the AJAX request exactly once while ' +
            'framework environment monitoring is active.'
        );


        // Test execution
        logger.info(
            '[ENV_VALIDATION] Starting AJAX server error validation'
        );

        const origin = new URL(baseURL).origin;

        let ajaxRequests = 0;

        logger.debug(
            `[CONFIGURATION] Application origin: ${origin}`
        );

        logger.debug(
            '[MOCK] Initial AJAX request count: 0'
        );

        logger.info(
            '[MOCK] Registering network interception'
        );

        // Mock all network requests
        await page.route('**/*', async route => {

            const url = new URL(route.request().url());

            // Block external requests
            if (url.origin !== origin) {

                await route.abort();
                return;

            }

            // Simulate application homepage
            if (url.pathname === '/') {

                logger.debug(
                    '[MOCK] Returning simulated homepage with HTTP 200'
                );

                await route.fulfill({
                    status: 200,
                    contentType: 'text/html',
                    body: `
                        <html>
                            <body>

                                <button id="add-to-cart">
                                    Add to Cart
                                </button>

                                <p id="status"></p>

                                <script>
                                    document
                                        .getElementById('add-to-cart')
                                        .addEventListener('click', async () => {

                                            const response = await fetch(
                                                '/api/mock-cart'
                                            );

                                            document
                                                .getElementById('status')
                                                .textContent =
                                                'HTTP Status: ' + response.status;

                                        });
                                </script>

                            </body>
                        </html>
                    `
                });

                return;

            }

            // Simulate AJAX HTTP 503 failure
            if (url.pathname === '/api/mock-cart') {

                ajaxRequests++;

                logger.debug(
                    `[MOCK] AJAX request count: ${ajaxRequests}`
                );

                logger.warn(
                    '[MOCK] Intentionally simulating HTTP 503 Service Unavailable'
                );

                await route.fulfill({
                    status: 503,
                    contentType: 'application/json',
                    body: JSON.stringify({
                        error: 'Service unavailable'
                    })
                });

                return;

            }

            // Block remaining requests
            await route.abort();

        });

        logger.info(
            '[MOCK] Network interception registered successfully'
        );


        // ==========================================
        // Step 1: Load mocked application
        // ==========================================

        await test.step(
            'Load mocked application',
            async () => {

                logger.info(
                    '[ENV_VALIDATION] Loading mocked application'
                );

                const response = await page.goto('/');

                logger.debug(
                    '[VALIDATION] Expected homepage HTTP status: 200'
                );

                logger.debug(
                    `[VALIDATION] Actual homepage HTTP status: ${response.status()}`
                );

                expect(response.status()).toBe(200);

                logger.info(
                    '[VALIDATION] Homepage HTTP 200 verified'
                );

                logger.info(
                    '[ENV_VALIDATION] Mock application loaded successfully'
                );

            }
        );


        // ==========================================
        // Step 2: Trigger AJAX request
        // ==========================================

        await test.step(
            'Trigger AJAX HTTP 503 failure',
            async () => {

                logger.info(
                    '[ENV_VALIDATION] Triggering Add to Cart action'
                );

                logger.debug(
                    '[NETWORK] Waiting for mocked AJAX response'
                );

                const [response] = await Promise.all([

                    page.waitForResponse(response =>
                        response.url() === `${origin}/api/mock-cart`
                    ),

                    page.getByRole('button', {
                        name: 'Add to Cart',
                        exact: true
                    }).click()

                ]);

                logger.info(
                    '[NETWORK] AJAX response received'
                );

                // Verify expected HTTP status
                logger.debug(
                    '[VALIDATION] Expected AJAX HTTP status: 503'
                );

                logger.debug(
                    `[VALIDATION] Actual AJAX HTTP status: ${response.status()}`
                );

                expect(response.status()).toBe(503);

                logger.info(
                    '[VALIDATION] Expected HTTP 503 response verified'
                );


                // Verify request resource type
                logger.debug(
                    '[VALIDATION] Expected resource type: fetch'
                );

                logger.debug(
                    `[VALIDATION] Actual resource type: ${response.request().resourceType()}`
                );

                expect(response.request().resourceType())
                    .toBe('fetch');

                logger.info(
                    '[VALIDATION] Fetch request resource type verified'
                );


                // Verify error status displayed on application UI
                logger.debug(
                    '[VALIDATION] Verifying HTTP status displayed on UI'
                );

                await expect(page.locator('#status'))
                    .toHaveText('HTTP Status: 503');

                logger.info(
                    '[VALIDATION] HTTP 503 status displayed correctly on mocked UI'
                );


                // Verify AJAX request count
                logger.debug(
                    '[VALIDATION] Expected AJAX request count: 1'
                );

                logger.debug(
                    `[VALIDATION] Actual AJAX request count: ${ajaxRequests}`
                );

                expect(ajaxRequests).toBe(1);

                logger.info(
                    '[VALIDATION] AJAX request executed exactly once'
                );

                logger.info(
                    '[ENV_VALIDATION] AJAX HTTP 503 successfully simulated and verified'
                );

            }
        );

        logger.info(
            '[ENV_VALIDATION] Environment validation test completed successfully'
        );

    }
);
