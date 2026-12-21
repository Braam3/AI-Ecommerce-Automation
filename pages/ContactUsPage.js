
// Import centralized navigation utility
const { navigateSafely } = require('../utils/environmentUtils');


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
// Contact Us Page Object Model
// ==========================================

class ContactUsPage {

    // Constructor receives page and logger objects
    constructor(page, logger = fallbackLogger) {

        this.page = page;

        this.logger = logger;


        // ==========================================
        // Contact Us page locators
        // ==========================================

        // Page heading
        this.contactHeading = page.getByRole('heading', {
            name: 'Get In Touch',
            exact: true
        });

        // Contact form locators
        this.nameInput = page.locator('[data-qa="name"]');

        this.emailInput = page.locator('[data-qa="email"]');

        this.subjectInput = page.locator('[data-qa="subject"]');

        this.messageInput = page.locator('[data-qa="message"]');

        // File upload locator
        this.uploadInput = page.locator(
            'input[name="upload_file"]'
        );

        // Submit button
        this.submitButton = page.locator(
            '[data-qa="submit-button"]'
        );

        // Success message
        this.successMessage = page.locator(
            '.status.alert-success'
        );

        // Home button
        this.homeButton = page.locator(
            '#form-section a.btn-success'
        );

    }


    // ==========================================
    // Navigate safely to Contact Us page
    // ==========================================

    async navigate() {

        await navigateSafely(
            this.page,
            '/contact_us',
            'Contact Us page navigation',
            {},
            this.logger
        );

    }


    // ==========================================
    // Fill contact form details
    // ==========================================

    async fillContactForm(contactData) {

        this.logger.debug(
            '[CONTACT] Filling contact form'
        );

        // Do not log personal information or message content
        await this.nameInput.fill(contactData.name);

        await this.emailInput.fill(contactData.email);

        await this.subjectInput.fill(contactData.subject);

        await this.messageInput.fill(contactData.message);

        this.logger.debug(
            '[CONTACT] Contact form populated'
        );

    }


    // ==========================================
    // Upload attachment
    // ==========================================

    async uploadFile(filePath) {

        this.logger.info(
            '[CONTACT] Selecting attachment for upload'
        );

        await this.uploadInput.setInputFiles(filePath);

        this.logger.debug(
            '[CONTACT] Attachment selected successfully'
        );

    }


    // ==========================================
    // Submit contact form and handle dialog
    // ==========================================

    async submitForm() {

        this.logger.debug(
            '[CONTACT] Registering confirmation dialog handler'
        );

        this.page.once('dialog', async dialog => {

            this.logger.info(
                `[CONTACT] Browser dialog detected: ${dialog.type()}`
            );

            await dialog.accept();

            this.logger.debug(
                '[CONTACT] Browser dialog accepted'
            );

        });

        this.logger.info(
            '[CONTACT] Clicking Submit button'
        );

        await this.submitButton.click();

        this.logger.debug(
            '[CONTACT] Submit button click completed'
        );

    }


    // ==========================================
    // Navigate back to homepage
    // ==========================================

    async clickHome() {

        this.logger.info(
            '[CONTACT] Clicking Home button'
        );

        await this.homeButton.click();

        this.logger.debug(
            '[CONTACT] Home button click completed'
        );

    }

}


// ==========================================
// Export ContactUsPage class
// ==========================================

module.exports = { ContactUsPage };
