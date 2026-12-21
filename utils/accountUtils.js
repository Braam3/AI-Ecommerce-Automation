
// Import Playwright assertions
const { expect } = require('@playwright/test');

// Import centralized environment utilities
const {
    checkEnvironment,
    navigateSafely
} = require('./environmentUtils');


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
// Reusable user registration
// ==========================================

async function registerUser({
    page,
    homePage,
    signupPage,
    user,
    navigateToSignup = true,
    logger = fallbackLogger
}) {

    logger.info(
        '[REGISTRATION] Starting user registration'
    );

    // Navigate to signup page if required
    if (navigateToSignup) {

        logger.debug(
            '[REGISTRATION] Navigating to signup page'
        );

        await homePage.navigate();

        await homePage.clickSignupLogin();

    }

    // Enter signup details
    await signupPage.signup(user);

    await checkEnvironment(page, 'Signup');

    // Fill account information
    await signupPage.fillAccountInformation(user);

    // Fill address information
    await signupPage.fillAddressInformation(user);

    // Create account
    await signupPage.createAccount();

    await checkEnvironment(page, 'Account creation');

    // Verify successful account creation
    await expect(signupPage.accountCreatedMessage)
        .toBeVisible();

    logger.info(
        '[REGISTRATION] Account created successfully'
    );

}


// ==========================================
// Reusable account cleanup
// ==========================================

async function cleanupAccount({
    page,
    signupPage,
    loginPage,
    user,
    logger = fallbackLogger
}) {

    logger.info(
        '[CLEANUP] Starting test account cleanup'
    );

    // Check current session visibility
    let isLoggedIn = await loginPage.loggedInUser.isVisible();

    // Recover application page if session state is unknown
    if (!isLoggedIn) {

        logger.debug(
            '[CLEANUP] Session state unknown'
        );

        await navigateSafely(
            page,
            '/login',
            'Cleanup login navigation',
            {},
            logger
        );

        // Wait for authenticated UI or login form
        await expect(
            loginPage.loggedInUser
                .or(loginPage.loginHeading)
                .first()
        ).toBeVisible();

        // Recheck session after navigation
        isLoggedIn = await loginPage.loggedInUser.isVisible();

        if (isLoggedIn) {

            logger.debug(
                '[CLEANUP] Existing active session detected'
            );

        } else {

            logger.info(
                '[CLEANUP] User is logged out'
            );

            await expect(loginPage.loginHeading)
                .toBeVisible();

            // Login using generated test credentials
            await loginPage.login(
                user.email,
                user.password
            );

            await checkEnvironment(page, 'Cleanup login');

        }

    }

    // Verify expected test user before deleting account
    await expect(loginPage.loggedInUser)
        .toHaveText(`Logged in as ${user.name}`);

    logger.info(
        '[CLEANUP] Test user identity verified'
    );

    // Verify Delete Account link
    await expect(signupPage.deleteAccountLink)
        .toBeVisible();

    // Capture account deletion URL
    const href = await signupPage.deleteAccountLink
        .getAttribute('href');

    // Validate deletion path
    if (href !== '/delete_account') {

        throw new Error(
            `[CLEANUP_FAILURE] Invalid account deletion URL: ${href}`
        );

    }

    // Validate application origin
    const applicationOrigin = new URL(page.url()).origin;

    if (applicationOrigin !== 'https://automationexercise.com') {

        throw new Error(
            '[CLEANUP_FAILURE] Unexpected application origin'
        );

    }

    logger.info(
        '[CLEANUP] Opening account deletion endpoint'
    );

    // Navigate safely to account deletion endpoint
    await navigateSafely(
        page,
        href,
        'Account deletion',
        {
            timeout: 15000
        },
        logger
    );

    // Verify deletion URL
    await expect(page).toHaveURL(/\/delete_account\/?$/);

    // Verify deletion confirmation
    await expect(signupPage.accountDeletedMessage)
        .toHaveText(/account deleted/i);

    logger.info(
        '[CLEANUP] Test account deleted successfully'
    );

}


// ==========================================
// Safe cleanup and failure preservation
// ==========================================

async function safeCleanupAccount({
    page,
    signupPage,
    loginPage,
    user,
    testInfo,
    originalError = null,
    logger = fallbackLogger
}) {

    try {

        await cleanupAccount({
            page,
            signupPage,
            loginPage,
            user,
            logger
        });

    } catch (cleanupError) {

        logger.error(
            `[CLEANUP_FAILURE] ${cleanupError.message}`
        );

        // Add cleanup failure annotation
        testInfo.annotations.push({
            type: 'cleanup',
            description: 'Account cleanup failed'
        });

        try {

            // Attach cleanup error to report
            await testInfo.attach('Account Cleanup Error', {
                body: cleanupError.stack || cleanupError.message,
                contentType: 'text/plain'
            });

        } catch (attachmentError) {

            logger.error(
                `[REPORTING_FAILURE] ${attachmentError.message}`
            );

        }

        // Preserve original test failure
        if (!originalError) {

            throw cleanupError;

        }

    }

}


// ==========================================
// Export reusable account utilities
// ==========================================

module.exports = {
    registerUser,
    cleanupAccount,
    safeCleanupAccount
};
