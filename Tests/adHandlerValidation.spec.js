
// Import custom fixtures and assertions
const { test, expect } = require('../fixtures/testFixtures');

// Import Allure metadata API
const allure = require('allure-js-commons');

// Allow advertisement requests for controlled validation
test.use({ adMode: 'allow' });


// ==========================================
// TC_UTIL_AD_001
// Validate automatic advertisement dismissal
// ==========================================

test('TC_UTIL_AD_001 | Verify automatic advertisement dismissal', {

    tag: ['@utility', '@positive']

}, async ({ page, logger }, testInfo) => {

    // Allure metadata configuration
    await allure.epic('Automation Framework');
    await allure.feature('Advertisement Handling');
    await allure.story('Automatic Advertisement Dismissal');
    await allure.severity('critical');

    await allure.description(
        'Verify that the automatic advertisement handler dismisses ' +
        'a simulated Google vignette advertisement, removes the ' +
        'advertisement iframe and URL fragment, restores the application ' +
        'body state, completes the original application action and ' +
        'records the expected advertisement annotation.'
    );


    logger.info(
        '[AD_VALIDATION] Starting automatic advertisement dismissal validation'
    );

    logger.debug(
        '[MOCK] Registering mock application route'
    );

    // Mock application page
    await page.route(
        'https://mock-app.example.com/',
        async route => {

            await route.fulfill({
                status: 200,
                contentType: 'text/html',
                body: `
                    <html>
                        <body aria-hidden="true">

                            <button id="category">
                                Women
                            </button>

                            <iframe
                                id="aswift_3"
                                title="Advertisement"
                                src="https://googleads.g.doubleclick.net/mock-ad"
                                style="
                                    position: fixed;
                                    inset: 0;
                                    width: 100%;
                                    height: 100%;
                                    background: white;
                                    z-index: 9999;
                                ">
                            </iframe>

                            <script>

                                window.addEventListener(
                                    'message',
                                    event => {

                                        if (event.data === 'close-ad') {

                                            document
                                                .getElementById('aswift_3')
                                                .remove();

                                            document.body
                                                .removeAttribute('aria-hidden');

                                            history.replaceState(
                                                null, '', '/'
                                            );

                                        }

                                    }
                                );

                                document
                                    .getElementById('category')
                                    .addEventListener('click', () => {

                                        document.body.insertAdjacentHTML(
                                            'beforeend',
                                            '<h2>Category selected</h2>'
                                        );

                                    });

                            </script>

                        </body>
                    </html>
                `
            });

        }
    );


    logger.debug(
        '[MOCK] Registering mock advertisement iframe route'
    );

    // Mock Google advertisement iframe
    await page.route(
        'https://googleads.g.doubleclick.net/mock-ad',
        async route => {

            await route.fulfill({
                status: 200,
                contentType: 'text/html',
                body: `
                    <html>
                        <body>

                            <h2>Mock Advertisement</h2>

                            <button
                                id="dismiss-button"
                                aria-label="Close ad"
                                onclick="parent.postMessage(
                                    'close-ad', '*'
                                )">
                                Close
                            </button>

                        </body>
                    </html>
                `
            });

        }
    );

    logger.info(
        '[MOCK] Application and advertisement routes registered'
    );


    await test.step('Load simulated advertisement', async () => {

        logger.info(
            '[AD_VALIDATION] Loading simulated advertisement'
        );

        await page.goto(
            'https://mock-app.example.com/#google_vignette',
            { waitUntil: 'load' }
        );

        logger.info(
            '[VALIDATION] Mock advertisement page loaded'
        );

    });


    await test.step('Trigger automatic advertisement handler', async () => {

        logger.info(
            '[AD_VALIDATION] Triggering original application action'
        );

        logger.debug(
            '[AD_VALIDATION] Expecting automatic advertisement dismissal'
        );

        // Handler should dismiss advertisement before clicking
        await page.getByRole('button', {
            name: 'Women',
            exact: true
        }).click();

        logger.debug(
            '[AD_VALIDATION] Women category click completed'
        );

    });


    await test.step('Verify advertisement dismissal', async () => {

        logger.debug(
            '[VALIDATION] Verifying advertisement iframe removal'
        );

        await expect(
            page.locator('#aswift_3')
        ).toHaveCount(0);

        logger.info(
            '[VALIDATION] Advertisement iframe removed'
        );


        await expect(
            page.locator('body')
        ).not.toHaveAttribute('aria-hidden', 'true');

        logger.info(
            '[VALIDATION] Application body is no longer marked aria-hidden'
        );


        await expect(page).not.toHaveURL(
            /#google_vignette/
        );

        logger.info(
            '[VALIDATION] Advertisement URL fragment removed'
        );


        await expect(
            page.getByRole('heading', {
                name: 'Category selected'
            })
        ).toBeVisible();

        logger.info(
            '[VALIDATION] Original category action completed successfully'
        );


        // Verify handler annotation was recorded
        expect(testInfo.annotations).toContainEqual({
            type: 'advertisement',
            description: 'Google vignette dismissed'
        });

        logger.info(
            '[VALIDATION] Advertisement handler annotation verified'
        );

        logger.info(
            '[AD_VALIDATION] Advertisement handler verified successfully'
        );

    });

});


// ==========================================
// TC_UTIL_AD_002
// Validate multiple advertisement frames
// ==========================================

test('TC_UTIL_AD_002 | Verify advertisement dismissal with off-screen close button', {

    tag: ['@utility', '@negative']

}, async ({ page, logger }, testInfo) => {

    // Allure metadata configuration
    await allure.epic('Automation Framework');
    await allure.feature('Advertisement Handling');
    await allure.story('Multiple Advertisement Frame Handling');
    await allure.severity('critical');

    await allure.description(
        'Verify that the automatic advertisement handler identifies ' +
        'multiple simulated advertisement frames, skips an off-screen ' +
        'Close button, clicks the actionable Close button exactly once, ' +
        'removes both advertisement frames, restores the application ' +
        'body state, completes the original application action and ' +
        'records the expected advertisement annotation.'
    );


    logger.info(
        '[AD_VALIDATION] Starting multiple advertisement frame validation'
    );

    logger.debug(
        '[MOCK] Registering application with two advertisement frames'
    );

    // Mock application containing two advertisement frames
    await page.route(
        'https://mock-app.example.com/',
        async route => {

            await route.fulfill({
                status: 200,
                contentType: 'text/html',
                body: `
                    <!DOCTYPE html>
                    <html>

                        <head>

                            <style>

                                html, body {
                                    margin: 0;
                                    padding: 0;
                                    width: 100%;
                                    height: 100%;
                                    overflow: hidden;
                                }

                            </style>

                        </head>

                        <body aria-hidden="true">

                            <button id="category">
                                Women
                            </button>

                            <!-- First advertisement frame -->
                            <iframe
                                id="aswift_1"
                                title="Off-screen Advertisement"
                                src="https://googleads.g.doubleclick.net/mock-offscreen"
                                style="
                                    position: fixed;
                                    top: 0;
                                    left: 0;
                                    width: 300px;
                                    height: 200px;
                                    border: 0;
                                    z-index: 9998;
                                ">
                            </iframe>

                            <!-- Second advertisement frame -->
                            <iframe
                                id="aswift_2"
                                title="Actionable Advertisement"
                                src="https://googleads.g.doubleclick.net/mock-actionable"
                                style="
                                    position: fixed;
                                    top: 0;
                                    left: 0;
                                    width: 100vw;
                                    height: 100vh;
                                    border: 0;
                                    margin: 0;
                                    padding: 0;
                                    box-sizing: border-box;
                                    background: white;
                                    z-index: 9999;
                                ">
                            </iframe>

                            <script>

                                window.offscreenClicks = 0;
                                window.actionableClicks = 0;

                                window.addEventListener(
                                    'message',
                                    event => {

                                        if (
                                            event.data ===
                                            'offscreen-clicked'
                                        ) {

                                            window.offscreenClicks++;

                                        }

                                        if (
                                            event.data ===
                                            'actionable-clicked'
                                        ) {

                                            window.actionableClicks++;

                                            document
                                                .getElementById('aswift_1')
                                                .remove();

                                            document
                                                .getElementById('aswift_2')
                                                .remove();

                                            document.body
                                                .removeAttribute('aria-hidden');

                                            history.replaceState(
                                                null, '', '/'
                                            );

                                        }

                                    }
                                );

                                document
                                    .getElementById('category')
                                    .addEventListener('click', () => {

                                        document.body.insertAdjacentHTML(
                                            'beforeend',
                                            '<h2>Category selected</h2>'
                                        );

                                    });

                            </script>

                        </body>
                    </html>
                `
            });

        }
    );


    logger.debug(
        '[MOCK] Registering advertisement with off-screen Close button'
    );

    // Mock first advertisement with off-screen Close button
    await page.route(
        'https://googleads.g.doubleclick.net/mock-offscreen',
        async route => {

            await route.fulfill({
                status: 200,
                contentType: 'text/html',
                body: `
                    <!DOCTYPE html>
                    <html>

                        <body style="overflow: hidden;">

                            <h2>Off-screen Advertisement</h2>

                            <button
                                id="dismiss-button"
                                aria-label="Close ad"
                                style="
                                    position: fixed;
                                    left: -5000px;
                                    top: 20px;
                                "
                                onclick="parent.postMessage(
                                    'offscreen-clicked', '*'
                                )">
                                Close
                            </button>

                        </body>

                    </html>
                `
            });

        }
    );


    logger.debug(
        '[MOCK] Registering advertisement with actionable Close button'
    );

    // Mock second advertisement with actionable Close button
    await page.route(
        'https://googleads.g.doubleclick.net/mock-actionable',
        async route => {

            await route.fulfill({
                status: 200,
                contentType: 'text/html',
                body: `
                    <!DOCTYPE html>
                    <html>

                        <head>

                            <style>

                                html, body {
                                    margin: 0;
                                    padding: 0;
                                    width: 100%;
                                    height: 100%;
                                    overflow: hidden;
                                }

                            </style>

                        </head>

                        <body>

                            <h2>Actionable Advertisement</h2>

                            <button
                                id="dismiss-button"
                                aria-label="Close ad"
                                style="
                                    position: fixed;
                                    top: 50px;
                                    left: 100px;
                                    width: 100px;
                                    height: 40px;
                                "
                                onclick="parent.postMessage(
                                    'actionable-clicked', '*'
                                )">
                                Close
                            </button>

                        </body>

                    </html>
                `
            });

        }
    );

    logger.info(
        '[MOCK] All advertisement simulation routes registered'
    );


    await test.step('Load multiple simulated advertisement frames',
        async () => {

            logger.info(
                '[AD_VALIDATION] Loading multiple simulated advertisement frames'
            );

            await page.goto(
                'https://mock-app.example.com/#google_vignette',
                { waitUntil: 'load' }
            );

            logger.debug(
                '[VALIDATION] Identifying advertisement frames'
            );

            // Identify advertisement frames
            const offscreenFrame = page.frame({
                url: 'https://googleads.g.doubleclick.net/mock-offscreen'
            });

            const actionableFrame = page.frame({
                url: 'https://googleads.g.doubleclick.net/mock-actionable'
            });

            expect(offscreenFrame).not.toBeNull();
            expect(actionableFrame).not.toBeNull();

            logger.info(
                '[VALIDATION] Both advertisement frames identified'
            );


            // Capture viewport dimensions
            const viewport = page.viewportSize();

            // Capture iframe coordinates without triggering handler
            const iframeBox = await page.evaluate(() => {

                const iframe = document.getElementById('aswift_2');

                return iframe
                    ? iframe.getBoundingClientRect().toJSON()
                    : null;

            });


            // Capture off-screen button coordinates
            const offscreenBox = await offscreenFrame.evaluate(() => {

                const button = document.querySelector('#dismiss-button');

                return button
                    ? button.getBoundingClientRect().toJSON()
                    : null;

            });


            // Capture actionable button coordinates
            const actionableBox = await actionableFrame.evaluate(() => {

                const button = document.querySelector('#dismiss-button');

                return button
                    ? button.getBoundingClientRect().toJSON()
                    : null;

            });


            // Capture diagnostic data
            logger.debug(
                `[VIEWPORT] Browser viewport: ${JSON.stringify(viewport)}`
            );

            logger.debug(
                `[VIEWPORT] Actionable iframe: ${JSON.stringify(iframeBox)}`
            );

            logger.debug(
                `[VIEWPORT] Actionable button: ${JSON.stringify(actionableBox)}`
            );

            logger.debug(
                `[VIEWPORT] Off-screen button: ${JSON.stringify(offscreenBox)}`
            );


            // Verify coordinates are available
            expect(viewport).not.toBeNull();
            expect(iframeBox).not.toBeNull();
            expect(offscreenBox).not.toBeNull();
            expect(actionableBox).not.toBeNull();

            logger.info(
                '[VALIDATION] Viewport and element coordinates are available'
            );


            // Verify both buttons have valid dimensions
            expect(offscreenBox.width).toBeGreaterThan(0);
            expect(offscreenBox.height).toBeGreaterThan(0);

            expect(actionableBox.width).toBeGreaterThan(0);
            expect(actionableBox.height).toBeGreaterThan(0);

            logger.info(
                '[VALIDATION] Both Close buttons have valid dimensions'
            );


            // Verify first button is outside its iframe viewport
            expect(
                offscreenBox.x + offscreenBox.width
            ).toBeLessThan(0);

            logger.info(
                '[VALIDATION] First Close button is outside its iframe viewport'
            );


            // Verify second button is inside its iframe viewport
            expect(actionableBox.x).toBeGreaterThanOrEqual(0);
            expect(actionableBox.y).toBeGreaterThanOrEqual(0);

            expect(
                actionableBox.x + actionableBox.width
            ).toBeLessThanOrEqual(iframeBox.width);

            expect(
                actionableBox.y + actionableBox.height
            ).toBeLessThanOrEqual(iframeBox.height);

            logger.info(
                '[VALIDATION] Second Close button is inside its iframe viewport'
            );


            // Verify actionable iframe is inside browser viewport
            expect(iframeBox.x).toBeGreaterThanOrEqual(0);
            expect(iframeBox.y).toBeGreaterThanOrEqual(0);

            expect(
                iframeBox.x + iframeBox.width
            ).toBeLessThanOrEqual(viewport.width);

            expect(
                iframeBox.y + iframeBox.height
            ).toBeLessThanOrEqual(viewport.height);

            logger.info(
                '[VALIDATION] Actionable iframe is inside browser viewport'
            );


            // Verify advertisement is still active
            const advertisementActive = await page.evaluate(() => {

                return document.body.getAttribute('aria-hidden') === 'true'
                    && location.hash === '#google_vignette';

            });

            logger.debug(
                `[VALIDATION] Advertisement active state: ${advertisementActive}`
            );

            expect(advertisementActive).toBe(true);

            logger.info(
                '[VALIDATION] Advertisement remains active before handler execution'
            );

        }
    );


    await test.step('Trigger automatic advertisement handler',
        async () => {

            logger.info(
                '[AD_VALIDATION] Triggering automatic advertisement handler'
            );

            logger.debug(
                '[AD_VALIDATION] Expecting off-screen button to be skipped'
            );

            logger.debug(
                '[AD_VALIDATION] Expecting actionable button to be selected'
            );

            // Handler should skip the off-screen button
            // and dismiss the actionable advertisement
            await page.getByRole('button', {
                name: 'Women',
                exact: true
            }).click();

            logger.debug(
                '[AD_VALIDATION] Original category click completed'
            );

        }
    );


    await test.step('Verify correct advertisement button selection',
        async () => {

            logger.info(
                '[VALIDATION] Verifying advertisement button click counters'
            );

            // Retrieve click counters from mock application
            const clickResults = await page.evaluate(() => ({

                offscreenClicks: window.offscreenClicks,

                actionableClicks: window.actionableClicks

            }));


            logger.debug(
                '[VALIDATION] Expected off-screen button clicks: 0'
            );

            logger.debug(
                `[VALIDATION] Actual off-screen button clicks: ${clickResults.offscreenClicks}`
            );

            // Verify incorrect button was never clicked
            expect(clickResults.offscreenClicks).toBe(0);

            logger.info(
                '[VALIDATION] Off-screen Close button was not clicked'
            );


            logger.debug(
                '[VALIDATION] Expected actionable button clicks: 1'
            );

            logger.debug(
                `[VALIDATION] Actual actionable button clicks: ${clickResults.actionableClicks}`
            );

            // Verify correct button was clicked exactly once
            expect(clickResults.actionableClicks).toBe(1);

            logger.info(
                '[VALIDATION] Actionable Close button clicked exactly once'
            );

        }
    );


    await test.step('Verify application accessibility restored',
        async () => {

            logger.info(
                '[VALIDATION] Verifying application state after advertisement dismissal'
            );

            // Verify both advertisement frames are removed
            await expect(
                page.locator('#aswift_1')
            ).toHaveCount(0);

            logger.info(
                '[VALIDATION] First advertisement iframe removed'
            );


            await expect(
                page.locator('#aswift_2')
            ).toHaveCount(0);

            logger.info(
                '[VALIDATION] Second advertisement iframe removed'
            );


            // Verify application is accessible
            await expect(
                page.locator('body')
            ).not.toHaveAttribute('aria-hidden', 'true');

            logger.info(
                '[VALIDATION] Application body is no longer marked aria-hidden'
            );


            // Verify advertisement URL fragment removed
            await expect(page).not.toHaveURL(
                /#google_vignette/
            );

            logger.info(
                '[VALIDATION] Advertisement URL fragment removed'
            );


            // Verify original functional action completed
            await expect(
                page.getByRole('heading', {
                    name: 'Category selected'
                })
            ).toBeVisible();

            logger.info(
                '[VALIDATION] Original functional action completed successfully'
            );


            // Verify advertisement annotation
            expect(testInfo.annotations).toContainEqual({

                type: 'advertisement',

                description: 'Google vignette dismissed'

            });

            logger.info(
                '[VALIDATION] Advertisement handler annotation verified'
            );

            logger.info(
                '[AD_VALIDATION] Multiple advertisement frames handled successfully'
            );

        }
    );

});
