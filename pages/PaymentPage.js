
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
// Payment Page Object Model
// ==========================================

class PaymentPage {

    // Constructor receives page and logger objects
    constructor(page, logger = fallbackLogger) {

        this.page = page;

        this.logger = logger;


        // ==========================================
        // Payment form locators
        // ==========================================

        this.nameOnCardInput = page.locator(
            '[data-qa="name-on-card"]'
        );

        this.cardNumberInput = page.locator(
            '[data-qa="card-number"]'
        );

        this.cvcInput = page.locator(
            '[data-qa="cvc"]'
        );

        this.expiryMonthInput = page.locator(
            '[data-qa="expiry-month"]'
        );

        this.expiryYearInput = page.locator(
            '[data-qa="expiry-year"]'
        );

        this.payButton = page.locator(
            '[data-qa="pay-button"]'
        );


        // ==========================================
        // Order confirmation locators
        // ==========================================

        this.orderPlacedMessage = page.locator(
            '[data-qa="order-placed"]'
        );

        this.orderConfirmationMessage = page.getByText(
            'Congratulations! Your order has been confirmed!',
            { exact: true }
        );


        // ==========================================
        // Invoice and navigation locators
        // ==========================================

        this.downloadInvoiceLink = page.getByRole('link', {
            name: 'Download Invoice',
            exact: true
        });

        this.continueButton = page.locator(
            '[data-qa="continue-button"]'
        );

    }


    // ==========================================
    // Fill payment information
    // ==========================================

    async fillPaymentDetails(paymentData) {

        this.logger.debug(
            '[PAYMENT] Filling payment form'
        );

        // Never log sensitive payment values
        await this.nameOnCardInput.fill(paymentData.nameOnCard);

        await this.cardNumberInput.fill(paymentData.cardNumber);

        await this.cvcInput.fill(paymentData.cvc);

        await this.expiryMonthInput.fill(paymentData.expiryMonth);

        await this.expiryYearInput.fill(paymentData.expiryYear);

        this.logger.debug(
            '[PAYMENT] Payment form populated'
        );

    }


    // ==========================================
    // Confirm payment
    // ==========================================

    async confirmPayment() {

        this.logger.info(
            '[PAYMENT] Clicking payment confirmation button'
        );

        await this.payButton.click();

        this.logger.debug(
            '[PAYMENT] Payment button click completed'
        );

    }


    // ==========================================
    // Download invoice
    // ==========================================

    async downloadInvoice() {

        this.logger.info(
            '[INVOICE] Clicking Download Invoice link'
        );

        await this.downloadInvoiceLink.click();

        this.logger.debug(
            '[INVOICE] Download Invoice link click completed'
        );

    }


    // ==========================================
    // Continue to homepage
    // ==========================================

    async continueToHomePage() {

        this.logger.info(
            '[PAYMENT] Clicking Continue button'
        );

        await this.continueButton.click();

        this.logger.debug(
            '[PAYMENT] Continue button click completed'
        );

    }

}


// ==========================================
// Export PaymentPage class
// ==========================================

module.exports = { PaymentPage };
