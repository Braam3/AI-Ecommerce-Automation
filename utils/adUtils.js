
// Import Playwright assertions
const { expect } = require('@playwright/test');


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
// Identify Google advertisement frames
// ==========================================

function getAdvertisementFrames(page) {

    return page.frames().filter(frame => {

        try {

            return new URL(frame.url()).hostname ===
                'googleads.g.doubleclick.net';

        } catch {

            return false;

        }

    });

}


// ==========================================
// Register automatic advertisement handler
// ==========================================

async function registerAdHandler(
    page,
    testInfo,
    logger = fallbackLogger
) {

    // Detect when advertisement hides the main page
    const adOverlay = page.locator(
        'body[aria-hidden="true"]'
    );

    // Register Playwright locator handler
    await page.addLocatorHandler(adOverlay, async () => {

        // Verify Google vignette advertisement
        if (!page.url().includes('#google_vignette')) {

            return;

        }

        logger.info(
            '[ADVERTISEMENT] Google vignette detected'
        );

        // Identify available advertisement frames
        const adFrames = getAdvertisementFrames(page);

        logger.debug(
            `[ADVERTISEMENT] Frames detected: ${adFrames.length}`
        );

        // Store diagnostics for unsuccessful candidates
        const diagnostics = [];

        // Search all advertisement frames
        for (const [index, frame] of adFrames.entries()) {

            const closeButtons = frame.locator(
                '#dismiss-button[aria-label="Close ad"]'
            );

            const buttonCount = await closeButtons.count();

            logger.debug(
                `[ADVERTISEMENT] Frame ${index + 1}: ${buttonCount} close button(s)`
            );

            // Check every matching Close button
            for (let buttonIndex = 0;
                buttonIndex < buttonCount;
                buttonIndex++) {

                const closeButton = closeButtons.nth(
                    buttonIndex
                );

                try {

                    // Skip hidden buttons
                    if (!(await closeButton.isVisible())) {

                        diagnostics.push({
                            frame: index + 1,
                            button: buttonIndex + 1,
                            reason: 'Button not visible'
                        });

                        logger.debug(
                            `[ADVERTISEMENT] Hidden button skipped: Frame ${index + 1}, Button ${buttonIndex + 1}`
                        );

                        continue;

                    }

                    // Verify button intersects the viewport
                    await expect(closeButton).toBeInViewport({
                        timeout: 1000
                    });

                    logger.debug(
                        '[ADVERTISEMENT] Close button is inside viewport'
                    );

                    // Validate click actionability without clicking
                    await closeButton.click({
                        trial: true,
                        timeout: 1500
                    });

                    logger.debug(
                        '[ADVERTISEMENT] Close button is actionable'
                    );

                } catch (error) {

                    // Record rejected candidate
                    diagnostics.push({
                        frame: index + 1,
                        button: buttonIndex + 1,
                        reason: error.message
                    });

                    logger.warn(
                        `[ADVERTISEMENT] Skipping frame ${index + 1}, button ${buttonIndex + 1}`
                    );

                    // Continue checking other candidates
                    continue;

                }

                // Perform actual user interaction
                await closeButton.click({
                    timeout: 3000
                });

                // Verify application is accessible again
                await expect(adOverlay).toBeHidden({
                    timeout: 5000
                });

                // Verify advertisement URL fragment is removed
                await expect(page).not.toHaveURL(
                    /#google_vignette/,
                    {
                        timeout: 5000
                    }
                );

                logger.info(
                    '[ADVERTISEMENT] Advertisement dismissed successfully'
                );

                // Record advertisement handling in report
                testInfo.annotations.push({
                    type: 'advertisement',
                    description: 'Google vignette dismissed'
                });

                return;

            }

        }

        // Attach failure diagnostics to test report
        await testInfo.attach(
            'Advertisement Diagnostics',
            {
                body: JSON.stringify({
                    url: page.url(),
                    framesDetected: adFrames.length,
                    candidates: diagnostics
                }, null, 2),
                contentType: 'application/json'
            }
        );

        // Record advertisement dismissal failure
        const failureMessage =
            '[ADVERTISEMENT_FAILURE] No actionable Close button found';

        logger.error(failureMessage);

        // Preserve existing failure behavior
        throw new Error(failureMessage);

    }, {
        noWaitAfter: true
    });

}


// ==========================================
// Export advertisement utility
// ==========================================

module.exports = {

    registerAdHandler

};
