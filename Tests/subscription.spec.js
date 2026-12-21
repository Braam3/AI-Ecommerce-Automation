
// Import custom fixtures and assertions
const { test, expect } = require('../fixtures/testFixtures');

// Import Allure metadata API
const allure = require('allure-js-commons');

// Import Faker for dynamic email generation
const { faker } = require('@faker-js/faker');


// ==========================================
// TC_SUB_001 - Subscription from homepage
// ==========================================

test('TC_SUB_001 | Verify subscription from homepage', {

    tag: ['@regression', '@positive']

}, async ({
    homePage,
    subscriptionPage,
    logger
}) => {

    // Allure metadata configuration
    await allure.epic('E-Commerce');
    await allure.feature('Subscription');
    await allure.story('Homepage Subscription');
    await allure.severity('normal');

    await allure.description(
        'Verify that the homepage subscription section is visible, ' +
        'accepts a dynamically generated valid email address and ' +
        'displays the expected subscription success message.'
    );


    // Test execution
    logger.info(
        '[SUBSCRIPTION] Starting homepage subscription validation'
    );

    // Generate unique email address
    const email = `qa_${faker.string.uuid()}@example.com`;

    // Do not log actual email address
    logger.debug(
        '[TEST_DATA] Unique subscription email generated'
    );


    await test.step('Navigate to homepage', async () => {

        logger.info(
            '[SUBSCRIPTION] Navigating to homepage'
        );

        await homePage.navigate();

    });


    await test.step('Verify subscription section', async () => {

        logger.info(
            '[SUBSCRIPTION] Locating subscription section'
        );

        await subscriptionPage.scrollToSubscription();

        logger.debug(
            '[VALIDATION] Verifying subscription heading'
        );

        await expect(subscriptionPage.subscriptionHeading)
            .toBeVisible();

        logger.info(
            '[VALIDATION] Subscription heading is visible'
        );

        await expect(subscriptionPage.emailInput)
            .toBeVisible();

        logger.info(
            '[VALIDATION] Subscription email input is visible'
        );

    });


    await test.step('Subscribe using valid email', async () => {

        logger.info(
            '[SUBSCRIPTION] Attempting subscription using valid email'
        );

        await subscriptionPage.subscribe(email);

        logger.debug(
            '[SUBSCRIPTION] Subscription actions completed'
        );

    });


    await test.step('Verify subscription success message', async () => {

        logger.debug(
            '[VALIDATION] Verifying subscription success message'
        );

        await expect(subscriptionPage.successMessage)
            .toBeVisible();

        logger.info(
            '[VALIDATION] Subscription success message is visible'
        );

        await expect(subscriptionPage.successMessage)
            .toHaveText('You have been successfully subscribed!');

        logger.info(
            '[VALIDATION] Expected subscription success message verified'
        );

    });

    logger.info(
        '[SUBSCRIPTION] Homepage subscription verified successfully'
    );

});


// ==========================================
// TC_SUB_002 - Subscription from cart page
// ==========================================

test('TC_SUB_002 | Verify subscription from cart page', {

    tag: ['@regression', '@positive']

}, async ({
    page,
    cartPage,
    subscriptionPage,
    logger
}) => {

    // Allure metadata configuration
    await allure.epic('E-Commerce');
    await allure.feature('Subscription');
    await allure.story('Cart Page Subscription');
    await allure.severity('normal');

    await allure.description(
        'Verify that the cart page provides a visible subscription ' +
        'section, accepts a dynamically generated valid email address ' +
        'and displays the expected subscription success message.'
    );


    // Test execution
    logger.info(
        '[SUBSCRIPTION] Starting cart page subscription validation'
    );

    // Generate unique email address
    const email = `qa_${faker.string.uuid()}@example.com`;

    logger.debug(
        '[TEST_DATA] Unique subscription email generated'
    );


    await test.step('Navigate to cart page', async () => {

        logger.info(
            '[SUBSCRIPTION] Navigating to cart page'
        );

        await cartPage.navigate();

        logger.debug(
            '[VALIDATION] Verifying cart page URL'
        );

        await expect(page).toHaveURL(/\/view_cart\/?$/);

        logger.info(
            '[VALIDATION] Cart page URL verified'
        );

    });


    await test.step('Verify subscription section', async () => {

        logger.info(
            '[SUBSCRIPTION] Locating cart page subscription section'
        );

        await subscriptionPage.scrollToSubscription();

        await expect(subscriptionPage.subscriptionHeading)
            .toBeVisible();

        logger.info(
            '[VALIDATION] Subscription heading is visible'
        );

        await expect(subscriptionPage.emailInput)
            .toBeVisible();

        logger.info(
            '[VALIDATION] Subscription email input is visible'
        );

    });


    await test.step('Subscribe using valid email', async () => {

        logger.info(
            '[SUBSCRIPTION] Attempting subscription using valid email'
        );

        await subscriptionPage.subscribe(email);

        logger.debug(
            '[SUBSCRIPTION] Subscription actions completed'
        );

    });


    await test.step('Verify subscription success message', async () => {

        logger.debug(
            '[VALIDATION] Verifying subscription success message'
        );

        await expect(subscriptionPage.successMessage)
            .toBeVisible();

        logger.info(
            '[VALIDATION] Subscription success message is visible'
        );

        await expect(subscriptionPage.successMessage)
            .toHaveText('You have been successfully subscribed!');

        logger.info(
            '[VALIDATION] Expected subscription success message verified'
        );

    });

    logger.info(
        '[SUBSCRIPTION] Cart page subscription verified successfully'
    );

});


// ==========================================
// TC_SUB_003 - Invalid email validation
// ==========================================

test('TC_SUB_003 | Verify invalid email validation', {

    tag: ['@regression', '@negative']

}, async ({
    homePage,
    subscriptionPage,
    logger
}) => {

    // Allure metadata configuration
    await allure.epic('E-Commerce');
    await allure.feature('Subscription');
    await allure.story('Invalid Email Validation');
    await allure.severity('normal');

    await allure.description(
        'Verify that attempting subscription with an invalid email ' +
        'format triggers browser-native email validation and does ' +
        'not display the subscription success message.'
    );


    // Test execution
    logger.info(
        '[SUBSCRIPTION] Starting invalid email validation'
    );


    await test.step('Navigate to homepage', async () => {

        logger.info(
            '[SUBSCRIPTION] Navigating to homepage'
        );

        await homePage.navigate();

        await subscriptionPage.scrollToSubscription();

        logger.debug(
            '[SUBSCRIPTION] Subscription section scroll completed'
        );

    });


    await test.step('Enter invalid email address', async () => {

        logger.debug(
            '[TEST_DATA] Using invalid email format'
        );

        await subscriptionPage.enterEmail('invalid-email');

        logger.info(
            '[SUBSCRIPTION] Attempting subscription using invalid email'
        );

        await subscriptionPage.clickSubscribe();

        logger.debug(
            '[SUBSCRIPTION] Subscribe button click completed'
        );

    });


    await test.step('Verify invalid email validation', async () => {

        logger.debug(
            '[VALIDATION] Checking browser native email validation'
        );

        // Check browser native email validation
        const isInvalidEmail = await subscriptionPage.emailInput
            .evaluate(element => element.validity.typeMismatch);

        logger.debug(
            `[VALIDATION] Email typeMismatch state: ${isInvalidEmail}`
        );

        expect(isInvalidEmail).toBe(true);

        logger.info(
            '[VALIDATION] Invalid email format detected by browser'
        );

        // Verify subscription was not successful
        await expect(subscriptionPage.successMessage)
            .not.toBeVisible();

        logger.info(
            '[VALIDATION] Subscription success message is not displayed'
        );

    });

    logger.info(
        '[SUBSCRIPTION] Invalid email validation verified successfully'
    );

});
