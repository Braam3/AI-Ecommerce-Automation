
// Import custom fixtures and assertions
const { test, expect } = require('../fixtures/testFixtures');

// Import Allure metadata API
const allure = require('allure-js-commons');

// Import dynamic user data generator
const { generateUserData } = require('../test-data/userData');

// Import environment utility
const { checkEnvironment } = require('../utils/environmentUtils');

// Import centralized account utilities
const {
    registerUser,
    safeCleanupAccount
} = require('../utils/accountUtils');


// ==========================================
// TC_REG_001 - Successful user registration
// ==========================================

test('TC_REG_001 | Verify successful user registration', {

    tag: ['@smoke', '@sanity', '@regression', '@positive']

}, async ({
    page,
    homePage,
    signupPage,
    loginPage,
    logger
}, testInfo) => {

    // ==========================================
    // Allure metadata configuration
    // ==========================================

    await allure.epic('E-Commerce');

    await allure.feature('User Management');

    await allure.story('User Registration');

    await allure.severity('critical');

    await allure.description(
        'Verify that a new user can successfully register using ' +
        'dynamically generated test data, receive account creation ' +
        'confirmation and access the application as a logged-in user. ' +
        'Delete the test account after execution.'
    );


    // ==========================================
    // Test execution
    // ==========================================

    logger.info(
        '[REGISTRATION] Starting successful registration validation'
    );

    const user = generateUserData();

    logger.debug(
        '[TEST_DATA] Dynamic user data generated'
    );

    let accountCreated = false;

    let originalError = null;

    try {

        await test.step('Navigate to signup page', async () => {

            logger.info(
                '[REGISTRATION] Navigating to signup page'
            );

            await homePage.navigate();

            await expect(page).toHaveTitle('Automation Exercise');

            logger.info(
                '[VALIDATION] Application title verified'
            );

            await homePage.clickSignupLogin();

        });


        await test.step('Register a new user account', async () => {

            logger.info(
                '[REGISTRATION] Starting new account registration'
            );

            // Use centralized registration utility
            await registerUser({
                page,
                signupPage,
                user,
                navigateToSignup: false,
                logger
            });

            accountCreated = true;

        });


        await test.step('Verify successful account creation', async () => {

            logger.debug(
                '[VALIDATION] Verifying account creation message'
            );

            await expect(signupPage.accountCreatedMessage)
                .toHaveText(/account created/i);

            logger.info(
                '[VALIDATION] Account creation message verified'
            );

            await signupPage.continueToHomePage();

            logger.debug(
                '[VALIDATION] Verifying logged-in user identity'
            );

            await expect(loginPage.loggedInUser)
                .toContainText(user.name);

            logger.info(
                '[VALIDATION] Logged-in user identity verified'
            );

            logger.info(
                '[REGISTRATION] User registration successful'
            );

        });

    } catch (error) {

        // Preserve original test failure
        originalError = error;

        logger.error(
            '[REGISTRATION] Registration test execution failed'
        );

        throw error;

    } finally {

        if (accountCreated) {

            await test.step('Cleanup test account', async () => {

                logger.info(
                    '[CLEANUP] Starting registration test account cleanup'
                );

                // Use centralized safe cleanup utility
                await safeCleanupAccount({
                    page,
                    signupPage,
                    loginPage,
                    user,
                    testInfo,
                    originalError,
                    logger
                });

            });

        } else {

            logger.debug(
                '[CLEANUP] Cleanup skipped because account creation was not confirmed'
            );

        }

    }

});


// ==========================================
// TC_REG_002 - Registration with existing email
// ==========================================

test('TC_REG_002 | Verify registration with existing email', {

    tag: ['@regression', '@negative']

}, async ({
    page,
    homePage,
    signupPage,
    loginPage,
    logger
}, testInfo) => {

    // ==========================================
    // Allure metadata configuration
    // ==========================================

    await allure.epic('E-Commerce');

    await allure.feature('User Management');

    await allure.story('User Registration');

    await allure.severity('normal');

    await allure.description(
        'Verify that the application prevents duplicate user registration ' +
        'using an already registered email address and displays the ' +
        'expected validation error. Delete the prerequisite test ' +
        'account after execution.'
    );


    // ==========================================
    // Test execution
    // ==========================================

    logger.info(
        '[REGISTRATION] Starting duplicate email validation'
    );

    const user = generateUserData();

    logger.debug(
        '[TEST_DATA] Dynamic user data generated'
    );

    let accountCreated = false;

    let originalError = null;

    try {

        await test.step('Create a new user account', async () => {

            logger.info(
                '[REGISTRATION] Creating prerequisite user account'
            );

            // Use centralized registration utility
            await registerUser({
                page,
                homePage,
                signupPage,
                user,
                logger
            });

            accountCreated = true;

            await signupPage.continueToHomePage();

            await expect(loginPage.loggedInUser)
                .toContainText(user.name);

            logger.info(
                '[VALIDATION] Prerequisite user account verified'
            );

        });


        await test.step('Logout from application', async () => {

            logger.info(
                '[REGISTRATION] Logging out prerequisite user'
            );

            await loginPage.logout();

            // Check environment before functional assertion
            await checkEnvironment(page, 'Logout navigation');

            logger.debug(
                '[VALIDATION] Verifying logout navigation'
            );

            await expect(page).toHaveURL(/\/login\/?$/);

            await expect(loginPage.loginHeading).toBeVisible();

            logger.info(
                '[VALIDATION] Logout verified successfully'
            );

        });


        await test.step('Register using existing email address', async () => {

            logger.info(
                '[REGISTRATION] Attempting signup with existing email'
            );

            // Attempt signup using the same registered email
            await signupPage.signup(user);

            await checkEnvironment(page, 'Duplicate registration');

        });


        await test.step('Verify duplicate email error message', async () => {

            logger.debug(
                '[VALIDATION] Verifying duplicate email error message'
            );

            await expect(signupPage.existingEmailError)
                .toBeVisible();

            logger.info(
                '[VALIDATION] Expected duplicate email error displayed'
            );

            logger.info(
                '[REGISTRATION] Duplicate email validation successful'
            );

        });

    } catch (error) {

        // Preserve original test failure
        originalError = error;

        logger.error(
            '[REGISTRATION] Duplicate email test execution failed'
        );

        throw error;

    } finally {

        if (accountCreated) {

            await test.step('Cleanup test account', async () => {

                logger.info(
                    '[CLEANUP] Starting duplicate registration test account cleanup'
                );

                // Use centralized safe cleanup utility
                await safeCleanupAccount({
                    page,
                    signupPage,
                    loginPage,
                    user,
                    testInfo,
                    originalError,
                    logger
                });

            });

        } else {

            logger.debug(
                '[CLEANUP] Cleanup skipped because account creation was not confirmed'
            );

        }

    }

});
