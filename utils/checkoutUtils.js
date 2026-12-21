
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
// Reusable product selection and checkout
// ==========================================

async function proceedToCheckout({
    page,
    productsPage,
    cartPage,
    checkoutPage,
    quantity = 1,
    logger = fallbackLogger
}) {

    logger.info(
        '[CHECKOUT] Starting checkout process'
    );

    // Navigate to products page
    logger.debug(
        '[CHECKOUT] Navigating to products page'
    );

    await productsPage.navigate();

    // Verify products page
    await expect(
        productsPage.allProductsHeading
    ).toBeVisible();

    // Open product details using centralized navigation
    await productsPage.viewFirstProduct();

    // Capture runtime product details
    const productName =
        await productsPage.productName.innerText();

    const productPrice =
        await productsPage.productPrice.innerText();

    // Record selected product details
    logger.info(
        `[CHECKOUT] Product: ${productName}`
    );

    logger.info(
        `[CHECKOUT] Price: ${productPrice}`
    );

    logger.info(
        `[CHECKOUT] Quantity: ${quantity}`
    );

    // Set product quantity
    await productsPage.setQuantity(quantity);

    // Add product to cart
    await productsPage.addToCart();

    await checkEnvironment(page, 'Add product to cart');

    await expect(
        productsPage.addedToCartMessage
    ).toBeVisible();

    logger.info(
        '[CHECKOUT] Product addition confirmed'
    );

    // Open cart
    await productsPage.viewCart();

    await checkEnvironment(page, 'Cart navigation');

    // Validate cart contents
    await expect(cartPage.cartRows).toHaveCount(1);

    logger.debug(
        '[CHECKOUT] Cart validation successful'
    );

    // Proceed to checkout
    logger.debug(
        '[CHECKOUT] Navigating to checkout page'
    );

    await cartPage.proceedToCheckout();

    // Check website environment
    await checkEnvironment(page, 'Checkout navigation');

    // Verify checkout page URL
    await expect(page).toHaveURL(/\/checkout\/?$/);

    // Verify address details
    await expect(
        checkoutPage.addressDetailsHeading
    ).toBeVisible();

    logger.info(
        '[CHECKOUT] Checkout page loaded successfully'
    );

    // Return captured product details
    return {
        productName,
        productPrice,
        quantity
    };

}


// ==========================================
// Export reusable checkout utilities
// ==========================================

module.exports = {
    proceedToCheckout
};
