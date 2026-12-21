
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
// Checkout Page Object Model
// ==========================================

class CheckoutPage {

    // Constructor receives page and logger objects
    constructor(page, logger = fallbackLogger) {

        this.page = page;

        this.logger = logger;


        // ==========================================
        // Guest checkout modal
        // ==========================================

        this.checkoutModal = page.locator('#checkoutModal');

        this.registerLoginLink = page.locator(
            '#checkoutModal a[href="/login"]'
        );


        // ==========================================
        // Address details
        // ==========================================

        this.addressDetailsHeading = page.getByRole('heading', {
            name: 'Address Details',
            exact: true
        });

        this.deliveryAddress = page.locator('#address_delivery');

        this.billingAddress = page.locator('#address_invoice');


        // ==========================================
        // Order review section
        // ==========================================

        this.reviewOrderHeading = page.getByRole('heading', {
            name: 'Review Your Order',
            exact: true
        });

        // Checkout table - verified from actual DOM
        this.orderTable = page.locator('table.table-condensed');

        // Identify only product rows
        this.orderRows = this.orderTable.locator(
            'tbody tr[id^="product-"]'
        );


        // ==========================================
        // Product-level locators
        // ==========================================

        this.productName = this.orderRows.locator(
            '.cart_description h4 a'
        );

        this.productPrice = this.orderRows.locator(
            '.cart_price p'
        );

        this.productQuantity = this.orderRows.locator(
            '.cart_quantity button'
        );

        this.productTotal = this.orderRows.locator(
            '.cart_total_price'
        );


        // ==========================================
        // Final order total
        // ==========================================

        this.orderTotalRow = this.orderTable
            .locator('tbody tr')
            .filter({
                hasText: 'Total Amount'
            });

        this.orderTotal = this.orderTotalRow.locator(
            '.cart_total_price'
        );


        // ==========================================
        // Order comment and payment navigation
        // ==========================================

        this.commentInput = page.locator(
            'textarea[name="message"]'
        );

        this.placeOrderButton = page.locator(
            'a[href="/payment"]'
        );

    }


    // ==========================================
    // Navigate to registration or login
    // ==========================================

    async clickRegisterLogin() {

        this.logger.info(
            '[CHECKOUT] Clicking Register/Login link'
        );

        await this.registerLoginLink.click();

        this.logger.debug(
            '[CHECKOUT] Register/Login link click completed'
        );

    }


    // ==========================================
    // Enter order comment
    // ==========================================

    async enterComment(comment) {

        this.logger.debug(
            '[CHECKOUT] Entering order comment'
        );

        // Do not log actual comment content
        await this.commentInput.fill(comment);

        this.logger.debug(
            '[CHECKOUT] Order comment entered'
        );

    }


    // ==========================================
    // Proceed to payment page
    // ==========================================

    async placeOrder() {

        this.logger.info(
            '[CHECKOUT] Clicking Place Order button'
        );

        await this.placeOrderButton.click();

        this.logger.debug(
            '[CHECKOUT] Place Order button click completed'
        );

    }

}


// ==========================================
// Export CheckoutPage class
// ==========================================

module.exports = { CheckoutPage };
