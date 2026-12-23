
 // Import custom fixtures and assertions
const { test, expect } = require('../fixtures/testFixtures');

// Import Allure metadata API
const allure = require('allure-js-commons');

// Import dynamic user data generator
const { generateUserData } = require('../test-data/userData');

// Import environment utility
const { checkEnvironment } = require('../utils/environmentUtils');

// Import reusable account utilities
const {
    registerUser,
    safeCleanupAccount
} = require('../utils/accountUtils');


// ==========================================
// Common setup before each test case
// ==========================================

test.beforeEach(async ({ homePage, logger }) => {

    logger.info('[SETUP] Starting login test setup');

    await homePage.navigate();

    await homePage.clickSignupLogin();

    logger.debug('[SETUP] Login test setup actions completed');

});


// ==========================================
// TC_LOGIN_001 - Valid login and logout
// ==========================================

test('TC_LOGIN_001 | Verify login with valid credentials and logout', {

    tag: ['@smoke', '@sanity', '@regression', '@positive']

}, async ({
    page,
    signupPage,
    loginPage,
    logger
}, testInfo) => {

    // Allure metadata configuration
    await allure.epic('E-Commerce');
    await allure.feature('User Management');
    await allure.story('Login and Logout');
    await allure.severity('critical');

    await allure.description(
        'Verify that a registered user can successfully log in ' +
        'using valid credentials, validate the logged-in user identity ' +
        'and successfully log out. Delete the prerequisite test ' +
        'account after execution.'
    );

    // Test execution
    logger.info('[LOGIN] Starting valid login and logout validation');

    const user = generateUserData();

    logger.debug('[TEST_DATA] Dynamic user data generated');

    let accountCreated = false;
    let originalError = null;

    try {

        await test.step('Create test account', async () => {

            logger.info('[LOGIN] Creating prerequisite test account');

            // Register user using centralized utility
            await registerUser({
                page,
                signupPage,
                user,
                navigateToSignup: false,
                logger
            });

            accountCreated = true;

            await signupPage.continueToHomePage();

        });


        await test.step('Logout from application', async () => {

            logger.info('[LOGIN] Logging out prerequisite user');

            await loginPage.logout();

            await checkEnvironment(page, 'Logout navigation');

            await expect(loginPage.loginHeading).toBeVisible();

            logger.info('[VALIDATION] Initial logout verified');

        });


        await test.step('Login with valid credentials', async () => {

            logger.info('[LOGIN] Attempting login with valid credentials');

            await loginPage.login(
                user.email,
                user.password
            );

            await checkEnvironment(page, 'Valid login');

            logger.debug('[VALIDATION] Verifying logged-in user identity');

            await expect(loginPage.loggedInUser)
                .toContainText(user.name);

            logger.info('[VALIDATION] Valid login verified successfully');

        });


        await test.step('Verify logout functionality', async () => {

            logger.info('[LOGIN] Validating logout functionality');

            await loginPage.logout();

            await checkEnvironment(page, 'Logout validation');

            await expect(loginPage.loginHeading).toBeVisible();

            logger.info('[VALIDATION] Logout verified successfully');

            logger.info('[LOGIN] Valid login and logout successful');

        });

    } catch (error) {

        // Preserve original test failure
        originalError = error;

        logger.error('[LOGIN] Valid login and logout test execution failed');

        throw error;

    } finally {

        if (accountCreated) {

            await test.step('Cleanup test account', async () => {

                logger.info('[CLEANUP] Starting login test account cleanup');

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
// TC_LOGIN_002 - Invalid credentials
// ==========================================

test('TC_LOGIN_002 | Verify login with invalid credentials', {

    tag: ['@sanity', '@regression', '@negative']

}, async ({
    page,
    loginPage,
    logger
}) => {

    // Allure metadata configuration
    await allure.epic('E-Commerce');
    await allure.feature('User Management');
    await allure.story('Login Validation');
    await allure.severity('critical');

    await allure.description(
        'Verify that the application displays the expected login ' +
        'error message when a user attempts to authenticate ' +
        'using invalid credentials.'
    );

    // Test execution
    logger.info('[LOGIN] Starting invalid credentials validation');

    const user = generateUserData();

    logger.debug('[TEST_DATA] Dynamic invalid login data generated');

    await test.step('Enter invalid credentials', async () => {

        logger.info('[LOGIN] Attempting login with invalid credentials');

        await loginPage.login(
            user.email,
            user.password
        );

        await checkEnvironment(
            page,
            'Invalid credentials login'
        );

    });


    await test.step('Verify error message', async () => {

        logger.debug('[VALIDATION] Verifying invalid credentials error message');

        await expect(loginPage.errorMessage).toBeVisible();

        logger.info('[VALIDATION] Expected invalid credentials error displayed');

        logger.info('[LOGIN] Invalid credentials validation successful');

    });

});


// ==========================================
// TC_LOGIN_003 - Empty credentials
// ==========================================

test('TC_LOGIN_003 | Verify login with empty credentials', {

    tag: ['@regression', '@negative']

}, async ({
    loginPage,
    logger
}) => {

    // Allure metadata configuration
    await allure.epic('E-Commerce');
    await allure.feature('User Management');
    await allure.story('Login Validation');
    await allure.severity('normal');

    await allure.description(
        'Verify mandatory email field validation when login ' +
        'is attempted with empty credentials and confirm ' +
        'that the login page remains visible.'
    );

    // Test execution
    logger.info('[LOGIN] Starting empty credentials validation');

    await test.step('Submit empty login credentials', async () => {

        logger.info('[LOGIN] Attempting login with empty credentials');

        await loginPage.login('', '');

    });


    await test.step('Verify mandatory field validation', async () => {

        logger.debug('[VALIDATION] Checking mandatory email field validation');

        const isInvalid = await loginPage.emailInput.evaluate(
            element => element.validity.valueMissing
        );

        logger.debug(
            `[VALIDATION] Email valueMissing state: ${isInvalid}`
        );

        expect(isInvalid).toBe(true);

        logger.info('[VALIDATION] Mandatory email field validation verified');

        await expect(loginPage.loginHeading).toBeVisible();

        logger.info('[VALIDATION] Login page remains visible');

        logger.info('[LOGIN] Empty credentials validation successful');

    });

});


// ==========================================
// TC_LOGIN_004 - Incorrect password
// ==========================================

test('TC_LOGIN_004 | Verify login with valid email and incorrect password', {

    tag: ['@regression', '@negative']

}, async ({
    page,
    signupPage,
    loginPage,
    logger
}, testInfo) => {

    // Allure metadata configuration
    await allure.epic('E-Commerce');
    await allure.feature('User Management');
    await allure.story('Login Validation');
    await allure.severity('critical');

    await allure.description(
        'Verify that login with a registered email address and ' +
        'an incorrect password displays the expected error message, ' +
        'does not display an authenticated user in the UI and ' +
        'keeps the login page visible. Delete the prerequisite ' +
        'test account after execution.'
    );

    // Test execution
    logger.info('[LOGIN] Starting incorrect password validation');

    const user = generateUserData();

    const incorrectPassword = `${user.password}_invalid`;

    logger.debug(
        '[TEST_DATA] Dynamic user data and incorrect password generated'
    );

    let accountCreated = false;
    let originalError = null;

    try {

        await test.step('Create a new user account', async () => {

            logger.info('[LOGIN] Creating prerequisite user account');

            // Register user using centralized utility
            await registerUser({
                page,
                signupPage,
                user,
                navigateToSignup: false,
                logger
            });

            accountCreated = true;

            await signupPage.continueToHomePage();

            await expect(loginPage.loggedInUser)
                .toContainText(user.name);

            logger.info('[VALIDATION] Prerequisite user account verified');

        });


        await test.step('Logout from application', async () => {

            logger.info('[LOGIN] Logging out prerequisite user');

            await loginPage.logout();

            await checkEnvironment(page, 'Logout navigation');

            await expect(loginPage.loginHeading).toBeVisible();

            logger.info('[VALIDATION] Logout verified successfully');

        });


        await test.step('Login with valid email and incorrect password', async () => {

            logger.info('[LOGIN] Attempting login with valid email and incorrect password');

            await loginPage.login(
                user.email,
                incorrectPassword
            );

            await checkEnvironment(
                page,
                'Incorrect password login'
            );

        });


        await test.step('Verify incorrect password error message', async () => {

            logger.debug('[VALIDATION] Verifying incorrect password error message');

            await expect(loginPage.errorMessage).toBeVisible();

            logger.info('[VALIDATION] Expected login error displayed');

            await expect(loginPage.loggedInUser).not.toBeVisible();

            logger.info('[VALIDATION] User is not authenticated according to the UI');

            await expect(loginPage.loginHeading).toBeVisible();

            logger.info('[VALIDATION] Login page remains visible');

            logger.info('[LOGIN] Incorrect password validation successful');

        });

    } catch (error) {

        // Preserve original test failure
        originalError = error;

        logger.error('[LOGIN] Incorrect password test execution failed');

        throw error;

    } finally {

        if (accountCreated) {

            await test.step('Cleanup test account', async () => {

                logger.info('[CLEANUP] Starting incorrect password test account cleanup');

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
// TC_LOGIN_005 - Invalid email format
// AI-assisted test generation
// Reviewed before framework integration
// ==========================================

test('TC_LOGIN_005 | Verify login with invalid email format', {

    tag: ['@sanity', '@regression', '@negative']

}, async ({
    page,
    loginPage,
    logger
}) => {

    // Allure metadata configuration
    await allure.epic('E-Commerce');
    await allure.feature('User Management');
    await allure.story('Login Validation');
    await allure.severity('normal');

    await allure.description(
        'Verify that the login form rejects an invalid email format ' +
        'through native browser validation and keeps the user ' +
        'unauthenticated according to the UI.'
    );

    // Test execution
    logger.info('[LOGIN] Starting invalid email format validation');

    // Non-sensitive dummy test data
    const invalidEmail = 'invalid-email';

    const dummyPassword = 'DummyPassword123';

    await test.step('Attempt login with invalid email format', async () => {

        logger.info('[LOGIN] Entering invalid email and dummy password');

        // Reuse existing Page Object method
        await loginPage.login(
            invalidEmail,
            dummyPassword
        );

        await checkEnvironment(
            page,
            'Invalid email format login'
        );

        logger.debug('[LOGIN] Login button click completed');

    });


    await test.step('Verify native email validation', async () => {

        logger.debug('[VALIDATION] Checking email validity.typeMismatch');

        // Verify the email field retains the invalid value
        await expect(loginPage.emailInput)
            .toHaveValue(invalidEmail);

        // Verify native HTML email validation
        const isTypeMismatch = await loginPage.emailInput.evaluate(
            element => element.validity.typeMismatch
        );

        logger.debug(
            `[VALIDATION] Email typeMismatch state: ${isTypeMismatch}`
        );

        expect(isTypeMismatch).toBe(true);

        logger.info('[VALIDATION] Native invalid-email validation verified');

    });


    await test.step('Verify unauthenticated login state', async () => {

        // Verify logged-in user is not displayed
        await expect(loginPage.loggedInUser)
            .not.toBeVisible();

        logger.info('[VALIDATION] User remains unauthenticated according to the UI');

        // Verify server-side invalid credentials message is not displayed
        await expect(loginPage.errorMessage)
            .not.toBeVisible();

        logger.info('[VALIDATION] Invalid credentials error is not displayed');

        // Verify user remains on the login page
        await expect(page).toHaveURL(
            /\/login\/?$/
        );

        await expect(loginPage.loginHeading)
            .toBeVisible();

        logger.info('[VALIDATION] Login page remains visible');

        logger.info('[LOGIN] Invalid email format validation successful');

    });

});
