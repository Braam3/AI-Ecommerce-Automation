
// Import custom fixtures and assertions
const { test, expect } = require('../fixtures/testFixtures');

// Import Allure metadata API
const allure = require('allure-js-commons');

// Import contact form test data
const contactData = require('../test-data/contactData.json');

// Import Node.js path module for file upload
const path = require('node:path');


// ==========================================
// Common setup before each test case
// ==========================================

test.beforeEach(async ({ page, contactUsPage, logger }) => {

    logger.info(
        '[SETUP] Starting Contact Us test setup'
    );

    await contactUsPage.navigate();

    logger.debug(
        '[VALIDATION] Verifying Contact Us page URL'
    );

    await expect(page).toHaveURL(/\/contact_us/);

    logger.info(
        '[VALIDATION] Contact Us page URL verified'
    );

    await expect(contactUsPage.contactHeading).toBeVisible();

    logger.info(
        '[VALIDATION] Contact Us heading is visible'
    );

    logger.info(
        '[SETUP] Contact Us test setup completed'
    );

});


// ==========================================
// TC_CONTACT_001 - Verify Contact Us page
// ==========================================

test('TC_CONTACT_001 | Verify Contact Us page', {

    tag: ['@regression', '@positive']

}, async ({
    contactUsPage,
    logger
}) => {

    // Allure metadata configuration
    await allure.epic('E-Commerce');
    await allure.feature('Contact Us');
    await allure.story('Contact Form Availability');
    await allure.severity('normal');

    await allure.description(
        'Verify that the Contact Us page displays the expected ' +
        'name, email, subject, message and file upload fields, ' +
        'and that the Submit button is enabled.'
    );


    // Test execution
    logger.info(
        '[CONTACT] Starting Contact Us page validation'
    );


    await test.step('Verify contact form elements', async () => {

        logger.debug(
            '[VALIDATION] Verifying contact form elements'
        );

        await expect(contactUsPage.nameInput).toBeVisible();

        logger.info(
            '[VALIDATION] Name input is visible'
        );

        await expect(contactUsPage.emailInput).toBeVisible();

        logger.info(
            '[VALIDATION] Email input is visible'
        );

        await expect(contactUsPage.subjectInput).toBeVisible();

        logger.info(
            '[VALIDATION] Subject input is visible'
        );

        await expect(contactUsPage.messageInput).toBeVisible();

        logger.info(
            '[VALIDATION] Message input is visible'
        );

        await expect(contactUsPage.uploadInput).toBeVisible();

        logger.info(
            '[VALIDATION] File upload input is visible'
        );

        await expect(contactUsPage.submitButton).toBeEnabled();

        logger.info(
            '[VALIDATION] Submit button is enabled'
        );

    });

    logger.info(
        '[CONTACT] Contact Us page verified successfully'
    );

});


// ==========================================
// TC_CONTACT_002 - Successful form submission
// ==========================================

test('TC_CONTACT_002 | Verify successful form submission', {

    tag: ['@sanity', '@regression', '@positive']

}, async ({
    contactUsPage,
    logger
}) => {

    // Allure metadata configuration
    await allure.epic('E-Commerce');
    await allure.feature('Contact Us');
    await allure.story('Contact Form Submission');
    await allure.severity('critical');

    await allure.description(
        'Verify that the Contact Us form can be submitted ' +
        'using valid contact test data and that the application ' +
        'displays the expected success confirmation message.'
    );


    // Test execution
    logger.info(
        '[CONTACT] Starting successful form submission validation'
    );


    await test.step('Enter valid contact details', async () => {

        logger.debug(
            '[TEST_DATA] Using valid contact form test data'
        );

        // Do not log actual contact details
        await contactUsPage.fillContactForm(contactData);

        logger.debug(
            '[CONTACT] Contact form populated'
        );

    });


    await test.step('Submit contact form', async () => {

        logger.info(
            '[CONTACT] Submitting contact form'
        );

        await contactUsPage.submitForm();

    });


    await test.step('Verify success message', async () => {

        logger.debug(
            '[VALIDATION] Verifying contact form success message'
        );

        await expect(contactUsPage.successMessage)
            .toHaveText(contactData.expectedSuccessMessage);

        logger.info(
            '[VALIDATION] Expected success message verified'
        );

    });

    logger.info(
        '[CONTACT] Contact form submitted successfully'
    );

});


// ==========================================
// TC_CONTACT_003 - Mandatory field validation
// ==========================================

test('TC_CONTACT_003 | Verify mandatory field validation', {

    tag: ['@regression', '@negative']

}, async ({
    contactUsPage,
    logger
}) => {

    // Allure metadata configuration
    await allure.epic('E-Commerce');
    await allure.feature('Contact Us');
    await allure.story('Mandatory Field Validation');
    await allure.severity('normal');

    await allure.description(
        'Verify that submitting the Contact Us form with an ' +
        'empty mandatory email field triggers browser-side ' +
        'required field validation and does not display ' +
        'the form submission success message.'
    );


    // Test execution
    logger.info(
        '[CONTACT] Starting mandatory email field validation'
    );


    await test.step('Keep mandatory email field empty', async () => {

        logger.debug(
            '[TEST_DATA] Preparing contact data with empty email'
        );

        await contactUsPage.fillContactForm({
            ...contactData,
            email: ''
        });

        logger.debug(
            '[CONTACT] Contact form populated with empty email field'
        );

    });


    await test.step('Submit form without email', async () => {

        logger.info(
            '[CONTACT] Attempting form submission without email'
        );

        // Direct click for browser-side validation
        await contactUsPage.submitButton.click();

        logger.debug(
            '[CONTACT] Submit button click completed'
        );

    });


    await test.step('Verify mandatory email validation', async () => {

        logger.debug(
            '[VALIDATION] Checking browser mandatory email validation'
        );

        const isEmailMissing = await contactUsPage.emailInput
            .evaluate(element => element.validity.valueMissing);

        logger.debug(
            `[VALIDATION] Email valueMissing state: ${isEmailMissing}`
        );

        expect(isEmailMissing).toBe(true);

        logger.info(
            '[VALIDATION] Mandatory email field validation verified'
        );

        await expect(contactUsPage.successMessage)
            .not.toBeVisible();

        logger.info(
            '[VALIDATION] Success message is not displayed'
        );

    });

    logger.info(
        '[CONTACT] Mandatory field validation verified successfully'
    );

});


// ==========================================
// TC_CONTACT_004 - Form submission with upload
// ==========================================

test('TC_CONTACT_004 | Verify form submission with file upload', {

    tag: ['@regression', '@positive']

}, async ({
    contactUsPage,
    logger
}) => {

    // Allure metadata configuration
    await allure.epic('E-Commerce');
    await allure.feature('Contact Us');
    await allure.story('File Upload');
    await allure.severity('normal');

    await allure.description(
        'Verify that a sample text file can be selected as ' +
        'an attachment in the Contact Us form, that the selected ' +
        'filename matches the expected filename and that submitting ' +
        'the form displays the expected success confirmation message.'
    );


    // Test execution
    logger.info(
        '[CONTACT] Starting form submission with file upload validation'
    );

    // Generate absolute file path
    const filePath = path.join(
        __dirname,
        '../test-data/upload/sample.txt'
    );

    // Log only filename, not local system path
    logger.debug(
        `[TEST_DATA] Sample attachment: ${path.basename(filePath)}`
    );


    await test.step('Enter valid contact details', async () => {

        logger.debug(
            '[TEST_DATA] Using valid contact form test data'
        );

        await contactUsPage.fillContactForm(contactData);

        logger.debug(
            '[CONTACT] Contact form populated'
        );

    });


    await test.step('Upload sample attachment', async () => {

        logger.info(
            '[UPLOAD] Selecting sample attachment'
        );

        await contactUsPage.uploadFile(filePath);

        logger.debug(
            '[VALIDATION] Verifying selected attachment filename'
        );

        // Verify selected file name
        const uploadedFileName = await contactUsPage.uploadInput
            .evaluate(element => element.files[0]?.name);

        logger.debug(
            `[UPLOAD] Expected filename: sample.txt`
        );

        logger.debug(
            `[UPLOAD] Actual selected filename: ${uploadedFileName}`
        );

        expect(uploadedFileName).toBe('sample.txt');

        logger.info(
            '[VALIDATION] Selected attachment filename verified'
        );

    });


    await test.step('Submit contact form with attachment', async () => {

        logger.info(
            '[CONTACT] Submitting contact form with attachment'
        );

        await contactUsPage.submitForm();

    });


    await test.step('Verify successful form submission', async () => {

        logger.debug(
            '[VALIDATION] Verifying form submission success message'
        );

        await expect(contactUsPage.successMessage)
            .toHaveText(contactData.expectedSuccessMessage);

        logger.info(
            '[VALIDATION] Expected success message verified'
        );

    });

    logger.info(
        '[CONTACT] Contact form submitted with attachment successfully'
    );

});
