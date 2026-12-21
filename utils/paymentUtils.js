
// Import Playwright assertions
const { expect } = require('@playwright/test');

// Import environment utility
const { checkEnvironment } = require('./environmentUtils');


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
// Reusable payment and order placement flow
// ==========================================

async function completePayment({
    page,
    checkoutPage,
    paymentPage,
    paymentData,
    logger = fallbackLogger
}) {

    logger.info(
        '[PAYMENT] Starting payment process'
    );

    // Verify place order button
    await expect(
        checkoutPage.placeOrderButton
    ).toBeVisible();

    logger.debug(
        '[PAYMENT] Place order button is visible'
    );

    // Enter order comment
    await checkoutPage.enterComment(
        paymentData.orderComment
    );

    logger.debug(
        '[PAYMENT] Order comment entered'
    );

    // Navigate to payment page
    await checkoutPage.placeOrder();

    // Check application environment
    await checkEnvironment(
        page,
        'Payment page navigation'
    );

    // Verify payment page URL
    await expect(page).toHaveURL(/\/payment\/?$/);

    logger.info(
        '[PAYMENT] Payment page loaded successfully'
    );

    // Verify payment form
    await expect(
        paymentPage.nameOnCardInput
    ).toBeVisible();

    logger.debug(
        '[PAYMENT] Payment form is visible'
    );

    // Fill payment details
    await paymentPage.fillPaymentDetails(paymentData);

    // Never log sensitive payment information
    logger.info(
        '[PAYMENT] Payment details entered'
    );

    // Verify payment button
    await expect(
        paymentPage.payButton
    ).toBeEnabled();

    logger.debug(
        '[PAYMENT] Payment button is enabled'
    );

    // Confirm payment
    logger.info(
        '[PAYMENT] Submitting payment'
    );

    await paymentPage.confirmPayment();

    // Check application environment
    await checkEnvironment(
        page,
        'Payment confirmation'
    );

    // Verify successful order placement
    await expect(
        paymentPage.orderPlacedMessage
    ).toHaveText(/order placed/i);

    // Verify order confirmation message
    await expect(
        paymentPage.orderConfirmationMessage
    ).toBeVisible();

    logger.info(
        '[PAYMENT] Payment completed successfully'
    );

    logger.info(
        '[PAYMENT] Order placed successfully'
    );

}


// ==========================================
// Export reusable payment utility
// ==========================================

module.exports = {
    completePayment
};
