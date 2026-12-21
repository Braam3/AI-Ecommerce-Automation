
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
// HomePage Page Object Model
// ==========================================

class HomePage {

    // Constructor receives page and logger objects
    constructor(page, logger = fallbackLogger) {

        this.page = page;

        this.logger = logger;

        // Page locators
        this.productsLink = page.locator('a[href="/products"]');

        this.signupLoginLink = page.locator('a[href="/login"]');

        this.cartLink = page.locator('a[href="/view_cart"]');

    }


    // Navigate safely to application homepage
    async navigate() {

        await navigateSafely(
            this.page,
            '/',
            'Homepage navigation',
            {},
            this.logger
        );

    }


    // Navigate to products page
    async clickProducts() {

        this.logger.info(
            '[HOME] Clicking Products link'
        );

        await this.productsLink.click();

    }


    // Navigate to signup/login page
    async clickSignupLogin() {

        this.logger.info(
            '[HOME] Clicking Signup/Login link'
        );

        await this.signupLoginLink.click();

    }


    // Navigate to cart page
    async clickCart() {

        this.logger.info(
            '[HOME] Clicking Cart link'
        );

        await this.cartLink.click();

    }

}


// ==========================================
// Export HomePage class
// ==========================================

module.exports = { HomePage };
