
// Import custom fixtures
const { test, expect } = require('../fixtures/testFixtures');

// Import Allure metadata API
const allure = require('allure-js-commons');


// ==========================================
// Test Case ID: TC_HOME_001
// Verify Automation Exercise homepage
// ==========================================

test('TC_HOME_001 | Verify Automation Exercise homepage', {

    // Test categorization
    tag: ['@smoke', '@sanity', '@regression', '@positive']

}, async ({ page, homePage, logger }) => {

    // ==========================================
    // Allure metadata configuration
    // ==========================================

    await allure.epic('E-Commerce');

    await allure.feature('Application Availability');

    await allure.story('Homepage Validation');

    await allure.severity('blocker');

    await allure.description(
        'Verify that the Automation Exercise homepage loads successfully, ' +
        'displays the expected application title and provides access ' +
        'to the Products navigation link.'
    );


    // ==========================================
    // Test execution
    // ==========================================

    logger.info(
        '[HOME] Starting homepage validation'
    );

    // Navigate to application homepage
    await homePage.navigate();

    // Verify application title
    logger.debug(
        '[VALIDATION] Verifying application title'
    );

    await expect(page).toHaveTitle('Automation Exercise');

    logger.info(
        '[VALIDATION] Application title verified successfully'
    );

    // Verify Products navigation link
    logger.debug(
        '[VALIDATION] Verifying Products navigation link'
    );

    await expect(homePage.productsLink).toBeVisible();

    logger.info(
        '[VALIDATION] Products navigation link is visible'
    );

    logger.info(
        '[HOME] Application homepage verified successfully'
    );

});
