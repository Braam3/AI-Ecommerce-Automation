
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
// Subscription Page Object Model
// ==========================================

class SubscriptionPage {

    // Constructor receives page and logger objects
    constructor(page, logger = fallbackLogger) {

        this.page = page;

        this.logger = logger;


        // ==========================================
        // Subscription locators
        // ==========================================

        // Subscription section heading
        this.subscriptionHeading = page.getByRole('heading', {
            name: 'Subscription',
            exact: true
        });

        // Subscription email input
        this.emailInput = page.locator('#susbscribe_email');

        // Subscribe button
        this.subscribeButton = page.locator('#subscribe');

        // Subscription success message
        this.successMessage = page.locator('#success-subscribe');

    }


    // ==========================================
    // Scroll to subscription section
    // ==========================================

    async scrollToSubscription() {

        this.logger.debug(
            '[SUBSCRIPTION] Scrolling to subscription section'
        );

        await this.subscriptionHeading.scrollIntoViewIfNeeded();

        this.logger.debug(
            '[SUBSCRIPTION] Scroll action completed'
        );

    }


    // ==========================================
    // Enter subscription email
    // ==========================================

    async enterEmail(email) {

        this.logger.debug(
            '[SUBSCRIPTION] Entering subscription email'
        );

        // Do not log actual email address
        await this.emailInput.fill(email);

        this.logger.debug(
            '[SUBSCRIPTION] Email input populated'
        );

    }


    // ==========================================
    // Click subscribe button
    // ==========================================

    async clickSubscribe() {

        this.logger.info(
            '[SUBSCRIPTION] Clicking Subscribe button'
        );

        await this.subscribeButton.click();

        this.logger.debug(
            '[SUBSCRIPTION] Subscribe button click completed'
        );

    }


    // ==========================================
    // Reusable subscription method
    // ==========================================

    async subscribe(email) {

        this.logger.info(
            '[SUBSCRIPTION] Starting subscription flow'
        );

        await this.scrollToSubscription();

        await this.enterEmail(email);

        await this.clickSubscribe();

        this.logger.debug(
            '[SUBSCRIPTION] Subscription actions completed'
        );

    }

}


// ==========================================
// Export SubscriptionPage class
// ==========================================

module.exports = { SubscriptionPage };
