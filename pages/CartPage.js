
// Import Playwright assertions
const { expect } = require('@playwright/test');

// Import centralized environment utilities
const {
    navigateSafely,
    checkEnvironment
} = require('../utils/environmentUtils');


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
// Cart Page Object Model
// ==========================================

class CartPage {

    // Constructor receives page and logger objects
    constructor(page, logger = fallbackLogger) {

        this.page = page;

        this.logger = logger;

        // Cart page locators
        this.cartTable = page.locator('#cart_info_table');

        this.cartRows = page.locator('#cart_info_table tbody tr');

        this.productName = page.locator('.cart_description h4 a');

        this.productPrice = page.locator('.cart_price p');

        this.productQuantity = page.locator('.cart_quantity button');

        this.productTotal = page.locator('.cart_total_price');

        this.removeProductButton = page.locator('.cart_quantity_delete');

        this.emptyCartMessage = page.getByText('Cart is empty!', {
            exact: true
        });

        this.checkoutButton = page.getByText('Proceed To Checkout', {
            exact: true
        });

    }


    // ==========================================
    // Navigate directly to cart page
    // ==========================================

    async navigate() {

        await navigateSafely(
            this.page,
            '/view_cart',
            'Cart page navigation',
            {},
            this.logger
        );

        await expect(this.page).toHaveURL(/\/view_cart\/?$/);

        this.logger.info(
            '[CART] Cart page loaded successfully'
        );

    }


    // ==========================================
    // Remove first product from cart
    // ==========================================

    async removeProduct() {

        this.logger.info(
            '[CART] Clicking Remove Product button'
        );

        await this.removeProductButton.first().click();

        this.logger.debug(
            '[CART] Remove Product click completed'
        );

    }


    // ==========================================
    // Proceed to checkout
    // ==========================================

    async proceedToCheckout() {

        this.logger.info(
            '[CHECKOUT] Preparing cart page'
        );

        // Verify current page
        await expect(this.page).toHaveURL(/\/view_cart\/?$/);

        // Wait for document readiness
        await this.page.waitForLoadState('domcontentloaded');

        // Verify application environment
        await checkEnvironment(
            this.page,
            'Cart page readiness'
        );

        // Verify cart and checkout button
        await expect(this.cartTable).toBeVisible();

        await expect(this.cartRows.first()).toBeVisible();

        await expect(this.checkoutButton).toBeVisible();

        await expect(this.checkoutButton).toBeEnabled();

        this.logger.debug(
            '[CHECKOUT] Cart and checkout button readiness verified'
        );

        // Capture button diagnostics
        const buttonDetails = await this.checkoutButton.evaluate(
            element => ({
                tagName: element.tagName,
                href: element.getAttribute('href'),
                className: element.className,
                onclick: element.getAttribute('onclick'),
                documentReadyState: document.readyState
            })
        );

        this.logger.debug(
            `[CHECKOUT] Button details: ${JSON.stringify(buttonDetails)}`
        );


        // Monitor checkout network requests
        const requestHandler = request => {

            const requestUrl = new URL(request.url());

            if (
                requestUrl.origin === new URL(this.page.url()).origin &&
                /^\/checkout\/?$/.test(requestUrl.pathname)
            ) {

                this.logger.debug(
                    `[CHECKOUT] Request initiated: ${request.method()} ${request.url()}`
                );

            }

        };

        // Register network request listener
        this.page.on('request', requestHandler);

        try {

            this.logger.debug(
                `[CHECKOUT] URL before click: ${this.page.url()}`
            );

            // Perform actual UI click
            this.logger.info(
                '[CHECKOUT] Clicking Proceed To Checkout button'
            );

            await this.checkoutButton.click();

            this.logger.debug(
                '[CHECKOUT] Button click completed'
            );

            // Wait for either checkout navigation or guest modal
            await expect(
                this.page.getByRole('heading', {
                    name: 'Address Details',
                    exact: true
                }).or(
                    this.page.locator('#checkoutModal')
                ).first()
            ).toBeVisible();

            this.logger.debug(
                `[CHECKOUT] URL after click: ${this.page.url()}`
            );

            this.logger.info(
                '[CHECKOUT] Checkout page or guest modal displayed'
            );

        } catch (error) {

            // Record failure diagnostics
            this.logger.error(
                `[CHECKOUT_FAILURE] Current URL: ${this.page.url()}`
            );

            this.logger.error(
                `[CHECKOUT_FAILURE] ${error.message}`
            );

            // Preserve original error
            throw error;

        } finally {

            // Remove listener to prevent duplicate logging
            this.page.off('request', requestHandler);

            this.logger.debug(
                '[CHECKOUT] Network request listener removed'
            );

        }

    }

}


// ==========================================
// Export CartPage class
// ==========================================

module.exports = { CartPage };
