
// Import custom fixtures
const { test, expect } = require('../fixtures/testFixtures');

// Import Allure metadata API
const allure = require('allure-js-commons');

// Import product test data
const productData = require('../test-data/productData.json');

// Import reusable currency utilities
const {
    parsePrice,
    calculateTotal,
    formatPrice
} = require('../utils/currencyUtils');


// ==========================================
// Common setup before each test case
// ==========================================

test.beforeEach(async ({ productsPage, logger }) => {

    logger.info(
        '[SETUP] Starting cart test setup'
    );

    await productsPage.navigate();

    await expect(
        productsPage.allProductsHeading
    ).toBeVisible();

    logger.info(
        '[VALIDATION] All Products heading is visible'
    );

    await productsPage.viewFirstProduct();

    await expect(
        productsPage.addToCartButton
    ).toBeVisible();

    logger.info(
        '[VALIDATION] Add to Cart button is visible'
    );

    logger.info(
        '[SETUP] Cart test setup completed'
    );

});


// ==========================================
// TC_CART_001 - Add product to cart
// ==========================================

test('TC_CART_001 | Verify product added to cart', {

    tag: ['@smoke', '@sanity', '@regression', '@positive']

}, async ({
    productsPage,
    cartPage,
    logger
}) => {

    // Allure metadata configuration
    await allure.epic('E-Commerce');

    await allure.feature('Shopping Cart');

    await allure.story('Add to Cart');

    await allure.severity('critical');

    await allure.description(
        'Verify that a selected product can be successfully added ' +
        'to the shopping cart, displays the expected confirmation ' +
        'message and appears in the cart with the correct product name.'
    );


    // Test execution
    logger.info(
        '[CART] Starting Add to Cart validation'
    );

    // Capture selected product name
    const expectedName =
        await productsPage.productName.innerText();

    logger.debug(
        `[PRODUCTS] Selected product: ${expectedName}`
    );

    await productsPage.addToCart();

    await expect(
        productsPage.addedToCartMessage
    ).toBeVisible();

    logger.info(
        '[VALIDATION] Add to Cart confirmation is visible'
    );

    await productsPage.viewCart();

    // Verify product in cart
    logger.debug(
        '[VALIDATION] Expected cart row count: 1'
    );

    await expect(cartPage.cartRows).toHaveCount(1);

    logger.info(
        '[VALIDATION] Cart row count verified as 1'
    );

    logger.debug(
        `[VALIDATION] Expected product name: ${expectedName}`
    );

    await expect(cartPage.productName).toHaveText(expectedName);

    logger.info(
        `[VALIDATION] Cart product name verified: ${expectedName}`
    );

    logger.info(
        '[CART] Add to Cart validation successful'
    );

});


// ==========================================
// TC_CART_002 - Verify product quantity
// ==========================================

test('TC_CART_002 | Verify product quantity in cart', {

    tag: ['@sanity', '@regression', '@positive']

}, async ({
    productsPage,
    cartPage,
    logger
}) => {

    // Allure metadata configuration
    await allure.epic('E-Commerce');

    await allure.feature('Shopping Cart');

    await allure.story('Quantity Validation');

    await allure.severity('critical');

    await allure.description(
        'Verify that the product quantity selected on the product ' +
        'details page is correctly reflected in the shopping cart ' +
        'after adding the product.'
    );


    // Test execution
    logger.info(
        '[CART] Starting product quantity validation'
    );

    logger.debug(
        `[TEST_DATA] Selected quantity: ${productData.quantity}`
    );

    await productsPage.setQuantity(productData.quantity);

    await productsPage.addToCart();

    await expect(
        productsPage.addedToCartMessage
    ).toBeVisible();

    logger.info(
        '[VALIDATION] Add to Cart confirmation is visible'
    );

    await productsPage.viewCart();

    // Verify selected quantity
    logger.debug(
        `[VALIDATION] Expected cart quantity: ${productData.quantity}`
    );

    await expect(cartPage.productQuantity).toHaveText(
        String(productData.quantity)
    );

    logger.info(
        `[VALIDATION] Cart quantity verified: ${productData.quantity}`
    );

    logger.info(
        '[CART] Product quantity validation successful'
    );

});


// ==========================================
// TC_CART_003 - Verify price and total amount
// ==========================================

test('TC_CART_003 | Verify product price and total amount', {

    tag: ['@sanity', '@regression', '@positive']

}, async ({
    productsPage,
    cartPage,
    logger
}) => {

    // Allure metadata configuration
    await allure.epic('E-Commerce');

    await allure.feature('Shopping Cart');

    await allure.story('Price Calculation');

    await allure.severity('critical');

    await allure.description(
        'Verify that the product unit price in the shopping cart ' +
        'matches the product details price and that the displayed ' +
        'total equals the unit price multiplied by the selected quantity.'
    );


    // Test execution
    logger.info(
        '[CART] Starting price and total amount validation'
    );

    // Capture original product price
    const expectedPrice =
        await productsPage.productPrice.innerText();

    logger.debug(
        `[PRODUCTS] Original product price: ${expectedPrice}`
    );

    logger.debug(
        `[TEST_DATA] Selected quantity: ${productData.quantity}`
    );

    await productsPage.setQuantity(productData.quantity);

    await productsPage.addToCart();

    await expect(
        productsPage.addedToCartMessage
    ).toBeVisible();

    logger.info(
        '[VALIDATION] Add to Cart confirmation is visible'
    );

    await productsPage.viewCart();

    // Verify unit price
    logger.debug(
        `[VALIDATION] Expected cart unit price: ${expectedPrice}`
    );

    await expect(cartPage.productPrice)
        .toHaveText(expectedPrice);

    logger.info(
        '[VALIDATION] Cart unit price matches product details price'
    );

    // Convert currency text into numeric price
    const price = parsePrice(expectedPrice);

    logger.debug(
        `[CALCULATION] Parsed unit price: ${price}`
    );

    // Calculate expected total
    const expectedTotal = calculateTotal(
        price,
        productData.quantity
    );

    logger.info(
        `[CALCULATION] Unit price: ${price}`
    );

    logger.info(
        `[CALCULATION] Quantity: ${productData.quantity}`
    );

    logger.info(
        `[CALCULATION] Expected total: ${expectedTotal}`
    );

    logger.debug(
        `[CALCULATION] Formula: ${price} * ${productData.quantity} = ${expectedTotal}`
    );

    // Verify calculated total
    logger.debug(
        `[VALIDATION] Expected formatted total: ${formatPrice(expectedTotal)}`
    );

    await expect(cartPage.productTotal)
        .toHaveText(formatPrice(expectedTotal));

    logger.info(
        `[VALIDATION] Cart total verified: ${formatPrice(expectedTotal)}`
    );

    logger.info(
        '[CART] Price and total amount validation successful'
    );

});


// ==========================================
// TC_CART_004 - Remove product from cart
// ==========================================

test('TC_CART_004 | Verify removal of product from cart', {

    tag: ['@sanity', '@regression', '@positive']

}, async ({
    productsPage,
    cartPage,
    logger
}) => {

    // Allure metadata configuration
    await allure.epic('E-Commerce');

    await allure.feature('Shopping Cart');

    await allure.story('Remove from Cart');

    await allure.severity('normal');

    await allure.description(
        'Verify that a product can be removed from the shopping cart ' +
        'and that the cart contains zero product rows and displays ' +
        'the expected empty cart message after removal.'
    );


    // Test execution
    logger.info(
        '[CART] Starting product removal validation'
    );

    await productsPage.addToCart();

    await expect(
        productsPage.addedToCartMessage
    ).toBeVisible();

    logger.info(
        '[VALIDATION] Add to Cart confirmation is visible'
    );

    await productsPage.viewCart();

    await expect(cartPage.cartRows).toHaveCount(1);

    logger.info(
        '[VALIDATION] Cart contains one product before removal'
    );

    // Remove product
    logger.info(
        '[CART] Removing product from cart'
    );

    await cartPage.removeProduct();

    // Verify cart is empty
    logger.debug(
        '[VALIDATION] Expected cart row count after removal: 0'
    );

    await expect(cartPage.cartRows).toHaveCount(0);

    logger.info(
        '[VALIDATION] Cart row count verified as 0'
    );

    await expect(cartPage.emptyCartMessage).toBeVisible();

    logger.info(
        '[VALIDATION] Empty cart message is visible'
    );

    logger.info(
        '[CART] Product removal validation successful'
    );

});


// ==========================================
// TC_CART_005 - Multiple different products
// ==========================================

test('TC_CART_005 | Verify multiple different products in cart', {

    tag: ['@regression', '@positive']

}, async ({
    productsPage,
    cartPage,
    logger
}) => {

    // Allure metadata configuration
    await allure.epic('E-Commerce');

    await allure.feature('Shopping Cart');

    await allure.story('Multiple Products');

    await allure.severity('critical');

    await allure.description(
        'Verify that two different products can be added to the ' +
        'shopping cart and that both products are displayed in ' +
        'separate cart rows with their correct names, unit prices ' +
        'and selected quantities.'
    );


    // Test execution
    logger.info(
        '[CART] Starting multiple product validation'
    );

    let firstProductName;
    let firstProductPrice;

    let secondProductName;
    let secondProductPrice;


    await test.step('Add first product to cart', async () => {

        logger.info(
            '[CART] Adding first product'
        );

        // Capture first product details
        firstProductName =
            await productsPage.productName.innerText();

        firstProductPrice =
            await productsPage.productPrice.innerText();

        logger.debug(
            `[PRODUCTS] First product name: ${firstProductName}`
        );

        logger.debug(
            `[PRODUCTS] First product price: ${firstProductPrice}`
        );

        await productsPage.setQuantity(1);

        await productsPage.addToCart();

        await expect(productsPage.addedToCartMessage)
            .toBeVisible();

        await productsPage.viewCart();

        await expect(cartPage.cartRows).toHaveCount(1);

        logger.info(
            '[VALIDATION] Cart contains one product'
        );

    });


    await test.step('Add second product to cart', async () => {

        logger.info(
            '[CART] Adding second product'
        );

        await productsPage.navigate();

        await productsPage.viewProductByIndex(1);

        // Capture second product details
        secondProductName =
            await productsPage.productName.innerText();

        secondProductPrice =
            await productsPage.productPrice.innerText();

        logger.debug(
            `[PRODUCTS] Second product name: ${secondProductName}`
        );

        logger.debug(
            `[PRODUCTS] Second product price: ${secondProductPrice}`
        );

        // Ensure both products are different
        expect(secondProductName).not.toBe(firstProductName);

        logger.info(
            '[VALIDATION] Selected products are different'
        );

        await productsPage.setQuantity(1);

        await productsPage.addToCart();

        await expect(productsPage.addedToCartMessage)
            .toBeVisible();

        logger.info(
            '[VALIDATION] Second product addition confirmation is visible'
        );

        await productsPage.viewCart();

    });


    await test.step('Verify both products are available in cart', async () => {

        logger.debug(
            '[VALIDATION] Expected cart row count: 2'
        );

        await expect(cartPage.cartRows).toHaveCount(2);

        logger.info(
            '[VALIDATION] Cart row count verified as 2'
        );

        // Identify first product row
        const firstProductRow = cartPage.cartRows.filter({
            has: cartPage.productName.getByText(firstProductName, {
                exact: true
            })
        });

        // Identify second product row
        const secondProductRow = cartPage.cartRows.filter({
            has: cartPage.productName.getByText(secondProductName, {
                exact: true
            })
        });

        logger.debug(
            `[VALIDATION] Verifying first product row: ${firstProductName}`
        );

        await expect(firstProductRow).toBeVisible();

        logger.debug(
            `[VALIDATION] Verifying second product row: ${secondProductName}`
        );

        await expect(secondProductRow).toBeVisible();

        logger.info(
            '[VALIDATION] Both product rows are visible'
        );

        // Verify first product price and quantity
        await expect(firstProductRow.locator('.cart_price p'))
            .toHaveText(firstProductPrice);

        logger.info(
            `[VALIDATION] First product price verified: ${firstProductPrice}`
        );

        await expect(firstProductRow.locator('.cart_quantity button'))
            .toHaveText('1');

        logger.info(
            '[VALIDATION] First product quantity verified as 1'
        );

        // Verify second product price and quantity
        await expect(secondProductRow.locator('.cart_price p'))
            .toHaveText(secondProductPrice);

        logger.info(
            `[VALIDATION] Second product price verified: ${secondProductPrice}`
        );

        await expect(secondProductRow.locator('.cart_quantity button'))
            .toHaveText('1');

        logger.info(
            '[VALIDATION] Second product quantity verified as 1'
        );

        logger.info(
            '[CART] Both products successfully verified'
        );

        logger.info(
            '[CART] Multiple product validation successful'
        );

    });

});
