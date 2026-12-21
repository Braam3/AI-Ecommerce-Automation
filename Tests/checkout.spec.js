
// Import custom fixtures
const { test, expect } = require('../fixtures/testFixtures');

// Import Allure metadata API
const allure = require('allure-js-commons');

// Import dynamic user data
const { generateUserData } = require('../test-data/userData');

// Import reusable checkout utilities
const { proceedToCheckout } = require('../utils/checkoutUtils');

// Import product test data
const productData = require('../test-data/productData.json');

// Import payment test data
const paymentData = require('../test-data/paymentData.json');

// Import environment failure detection
const { checkEnvironment } = require('../utils/environmentUtils');

// Import Node.js file system module
const fs = require('node:fs/promises');

// Import centralized account utilities
const {
    registerUser,
    safeCleanupAccount
} = require('../utils/accountUtils');

// Import reusable payment utility
const { completePayment } = require('../utils/paymentUtils');

// Import reusable currency utilities
const {
    parsePrice,
    calculateTotal,
    formatPrice
} = require('../utils/currencyUtils');


// ==========================================
// TC_CHK_001 - Guest checkout
// ==========================================

test('TC_CHK_001 | Verify checkout for an unregistered user', {

    tag: ['@regression', '@negative']

}, async ({
    page,
    productsPage,
    cartPage,
    checkoutPage,
    loginPage,
    logger
}) => {

    // Allure metadata configuration
    await allure.epic('E-Commerce');
    await allure.feature('Checkout & Payment');
    await allure.story('Guest Checkout');
    await allure.severity('critical');

    await allure.description(
        'Verify that an unregistered user attempting checkout ' +
        'is prompted to register or log in and is redirected ' +
        'to the login page.'
    );


    // Test execution
    logger.info(
        '[CHECKOUT] Starting guest checkout validation'
    );


    await test.step('Navigate to product details', async () => {

        logger.info(
            '[CHECKOUT] Navigating to product details'
        );

        await productsPage.navigate();

        await productsPage.viewFirstProduct();

        await expect(
            productsPage.addToCartButton
        ).toBeVisible();

        logger.info(
            '[VALIDATION] Add to Cart button is visible'
        );

    });


    await test.step('Add product to cart', async () => {

        logger.info(
            '[CHECKOUT] Adding product to cart'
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
            '[VALIDATION] Cart contains one product'
        );

    });


    await test.step('Proceed to checkout as guest', async () => {

        logger.info(
            '[CHECKOUT] Attempting checkout as guest'
        );

        await cartPage.proceedToCheckout();

        // Verify registration/login modal
        await expect(
            checkoutPage.checkoutModal
        ).toBeVisible();

        logger.info(
            '[VALIDATION] Guest checkout modal is visible'
        );

        await expect(
            checkoutPage.registerLoginLink
        ).toBeVisible();

        logger.info(
            '[VALIDATION] Register/Login link is visible'
        );

    });


    await test.step('Verify redirection to login page', async () => {

        logger.info(
            '[CHECKOUT] Clicking Register/Login link'
        );

        await checkoutPage.clickRegisterLogin();

        await checkEnvironment(
            page,
            'Guest checkout login navigation'
        );

        await expect(page).toHaveURL(/\/login\/?$/);

        logger.info(
            '[VALIDATION] Login page URL verified'
        );

        await expect(
            loginPage.loginHeading
        ).toBeVisible();

        logger.info(
            '[VALIDATION] Login heading is visible'
        );

    });

    logger.info(
        '[CHECKOUT] Guest checkout validation successful'
    );

});


// ==========================================
// TC_CHK_002 - Logged-in user checkout
// ==========================================

test('TC_CHK_002 | Verify checkout for a logged-in user', {

    tag: ['@smoke', '@sanity', '@regression', '@positive']

}, async ({
    page,
    homePage,
    signupPage,
    loginPage,
    productsPage,
    cartPage,
    checkoutPage,
    logger
}, testInfo) => {

    // Allure metadata configuration
    await allure.epic('E-Commerce');
    await allure.feature('Checkout & Payment');
    await allure.story('Authenticated Checkout');
    await allure.severity('critical');

    await allure.description(
        'Verify that a registered and authenticated user can ' +
        'proceed to checkout and access the address details, ' +
        'order review section and Place Order button without ' +
        'displaying the guest checkout modal.'
    );


    // Test execution
    logger.info(
        '[CHECKOUT] Starting logged-in user checkout validation'
    );

    // Generate unique user data
    const user = generateUserData();

    logger.debug(
        '[TEST_DATA] Dynamic user data generated'
    );

    let accountCreated = false;

    let originalError = null;

    try {

        await test.step('Register a new user', async () => {

            logger.info(
                '[CHECKOUT] Registering prerequisite user account'
            );

            await registerUser({
                page,
                homePage,
                signupPage,
                user,
                logger
            });

            accountCreated = true;

            await signupPage.continueToHomePage();

            await expect(loginPage.loggedInUser)
                .toContainText(user.name);

            logger.info(
                '[VALIDATION] Logged-in user identity verified'
            );

        });


        await test.step('Select product and add to cart', async () => {

            logger.info(
                '[CHECKOUT] Selecting product and adding to cart'
            );

            await productsPage.navigate();

            await productsPage.viewFirstProduct();

            await productsPage.addToCart();

            await expect(
                productsPage.addedToCartMessage
            ).toBeVisible();

            logger.info(
                '[VALIDATION] Add to Cart confirmation is visible'
            );

            await productsPage.viewCart();

            await expect(
                cartPage.cartRows
            ).toHaveCount(1);

            logger.info(
                '[VALIDATION] Cart contains one product'
            );

        });


        await test.step('Proceed to checkout', async () => {

            logger.info(
                '[CHECKOUT] Proceeding to checkout as logged-in user'
            );

            await cartPage.proceedToCheckout();

            await checkEnvironment(
                page,
                'Checkout navigation'
            );

            // Verify checkout page URL
            await expect(page).toHaveURL(/\/checkout\/?$/);

            logger.info(
                '[VALIDATION] Checkout page URL verified'
            );

            // Verify address section
            await expect(
                checkoutPage.addressDetailsHeading
            ).toBeVisible();

            logger.info(
                '[VALIDATION] Address details section is visible'
            );

            // Verify order review section
            await expect(
                checkoutPage.reviewOrderHeading
            ).toBeVisible();

            logger.info(
                '[VALIDATION] Order review section is visible'
            );

            // Verify place order button
            await expect(
                checkoutPage.placeOrderButton
            ).toBeVisible();

            logger.info(
                '[VALIDATION] Place Order button is visible'
            );

            // Verify guest checkout modal is not displayed
            await expect(
                checkoutPage.checkoutModal
            ).not.toBeVisible();

            logger.info(
                '[VALIDATION] Guest checkout modal is not displayed'
            );

        });

        logger.info(
            '[CHECKOUT] Logged-in user checkout successful'
        );

    } catch (error) {

        // Preserve original functional failure
        originalError = error;

        logger.error(
            '[CHECKOUT] Logged-in user checkout test execution failed'
        );

        throw error;

    } finally {

        if (accountCreated) {

            await test.step('Cleanup test account', async () => {

                logger.info(
                    '[CLEANUP] Starting checkout test account cleanup'
                );

                await safeCleanupAccount({
                    page,
                    signupPage,
                    loginPage,
                    user,
                    testInfo,
                    originalError,
                    logger
                });

            });

        } else {

            logger.debug(
                '[CLEANUP] Cleanup skipped because account creation was not confirmed'
            );

        }

    }

});


// ==========================================
// TC_CHK_003 - Delivery and billing address
// ==========================================

test('TC_CHK_003 | Verify delivery and billing address', {

    tag: ['@regression', '@positive']

}, async ({
    page,
    homePage,
    signupPage,
    loginPage,
    productsPage,
    cartPage,
    checkoutPage,
    logger
}, testInfo) => {

    // Allure metadata configuration
    await allure.epic('E-Commerce');
    await allure.feature('Checkout & Payment');
    await allure.story('Address Validation');
    await allure.severity('critical');

    await allure.description(
        'Verify that the delivery and billing address sections ' +
        'display the expected customer and address information ' +
        'provided during user registration.'
    );


    // Test execution
    logger.info(
        '[CHECKOUT] Starting delivery and billing address validation'
    );

    const user = generateUserData();

    logger.debug(
        '[TEST_DATA] Dynamic user data generated'
    );

    let accountCreated = false;

    let originalError = null;

    try {

        await test.step('Register new user', async () => {

            logger.info(
                '[CHECKOUT] Registering prerequisite user account'
            );

            await registerUser({
                page,
                homePage,
                signupPage,
                user,
                logger
            });

            accountCreated = true;

            await signupPage.continueToHomePage();

            await expect(
                loginPage.loggedInUser
            ).toContainText(user.name);

            logger.info(
                '[VALIDATION] Logged-in user identity verified'
            );

        });


        await test.step('Proceed to checkout', async () => {

            logger.info(
                '[CHECKOUT] Starting reusable checkout workflow'
            );

            await proceedToCheckout({
                page,
                productsPage,
                cartPage,
                checkoutPage,
                logger
            });

        });


        await test.step('Verify delivery and billing address', async () => {

            logger.info(
                '[VALIDATION] Starting delivery and billing address comparison'
            );

            const expectedAddress = [
                `${user.firstName} ${user.lastName}`,
                user.company,
                user.address,
                user.city,
                user.state,
                user.zipcode,
                user.country,
                user.mobile
            ];

            // Field names for diagnostic logging
            const addressFieldNames = [
                'Customer name',
                'Company',
                'Address',
                'City',
                'State',
                'Zipcode',
                'Country',
                'Mobile number'
            ];

            logger.debug(
                `[VALIDATION] Address fields to verify: ${expectedAddress.length}`
            );

            // Validate every address field
            for (const [index, value] of expectedAddress.entries()) {

                const fieldName = addressFieldNames[index];

                // Log field names without exposing personal data
                logger.debug(
                    `[VALIDATION] Verifying delivery address field: ${fieldName}`
                );

                await expect(
                    checkoutPage.deliveryAddress
                ).toContainText(value);

                logger.info(
                    `[VALIDATION] Delivery address field verified: ${fieldName}`
                );

                logger.debug(
                    `[VALIDATION] Verifying billing address field: ${fieldName}`
                );

                await expect(
                    checkoutPage.billingAddress
                ).toContainText(value);

                logger.info(
                    `[VALIDATION] Billing address field verified: ${fieldName}`
                );

            }

            logger.info(
                '[VALIDATION] Delivery address verified'
            );

            logger.info(
                '[VALIDATION] Billing address verified'
            );

            logger.info(
                '[CHECKOUT] Address validation successful'
            );

        });

    } catch (error) {

        // Preserve original functional failure
        originalError = error;

        logger.error(
            '[CHECKOUT] Address validation test execution failed'
        );

        throw error;

    } finally {

        if (accountCreated) {

            await test.step('Cleanup test account', async () => {

                logger.info(
                    '[CLEANUP] Starting address validation account cleanup'
                );

                await safeCleanupAccount({
                    page,
                    signupPage,
                    loginPage,
                    user,
                    testInfo,
                    originalError,
                    logger
                });

            });

        } else {

            logger.debug(
                '[CLEANUP] Cleanup skipped because account creation was not confirmed'
            );

        }

    }

});


// ==========================================
// TC_CHK_004 - Order summary and total amount
// ==========================================

test('TC_CHK_004 | Verify order summary and total amount', {

    tag: ['@sanity', '@regression', '@positive']

}, async ({
    page,
    homePage,
    signupPage,
    loginPage,
    productsPage,
    cartPage,
    checkoutPage,
    logger
}, testInfo) => {

    // Allure metadata configuration
    await allure.epic('E-Commerce');
    await allure.feature('Checkout & Payment');
    await allure.story('Order Summary');
    await allure.severity('critical');

    await allure.description(
        'Verify that the checkout order summary displays the ' +
        'correct product name, unit price and quantity, and ' +
        'that the individual product total and final order ' +
        'amount match the calculated expected amount.'
    );


    // Test execution
    logger.info(
        '[CHECKOUT] Starting order summary and total amount validation'
    );

    // Generate dynamic user data
    const user = generateUserData();

    logger.debug(
        '[TEST_DATA] Dynamic user data generated'
    );

    let accountCreated = false;

    let originalError = null;

    try {

        await test.step('Register new user', async () => {

            logger.info(
                '[CHECKOUT] Registering prerequisite user account'
            );

            await registerUser({
                page,
                homePage,
                signupPage,
                user,
                logger
            });

            accountCreated = true;

            await signupPage.continueToHomePage();

            await expect(
                loginPage.loggedInUser
            ).toContainText(user.name);

            logger.info(
                '[VALIDATION] Logged-in user identity verified'
            );

        });


        // Store runtime product information
        let orderData;

        await test.step('Add product and proceed to checkout', async () => {

            logger.info(
                '[CHECKOUT] Adding product and proceeding to checkout'
            );

            logger.debug(
                `[TEST_DATA] Selected quantity: ${productData.quantity}`
            );

            orderData = await proceedToCheckout({
                page,
                productsPage,
                cartPage,
                checkoutPage,
                quantity: productData.quantity,
                logger
            });

            logger.debug(
                `[CHECKOUT] Captured order data: ${JSON.stringify(orderData)}`
            );

        });


        await test.step('Verify order summary', async () => {

            logger.info(
                '[VALIDATION] Starting order summary verification'
            );

            // Verify checkout page URL
            await expect(page).toHaveURL(/\/checkout\/?$/);

            logger.info(
                '[VALIDATION] Checkout page URL verified'
            );

            // Verify order table
            await expect(checkoutPage.orderTable)
                .toBeVisible();

            logger.info(
                '[VALIDATION] Order table is visible'
            );

            // Verify product count
            await expect(
                checkoutPage.orderRows
            ).toHaveCount(1);

            logger.info(
                '[VALIDATION] Order contains one product'
            );

            // Verify product name
            logger.debug(
                `[VALIDATION] Expected product name: ${orderData.productName}`
            );

            await expect(
                checkoutPage.productName
            ).toHaveText(orderData.productName);

            logger.info(
                '[VALIDATION] Order product name verified'
            );

            // Verify unit price
            logger.debug(
                `[VALIDATION] Expected unit price: ${orderData.productPrice}`
            );

            await expect(
                checkoutPage.productPrice
            ).toHaveText(orderData.productPrice);

            logger.info(
                '[VALIDATION] Order unit price verified'
            );

            // Verify quantity
            logger.debug(
                `[VALIDATION] Expected quantity: ${orderData.quantity}`
            );

            await expect(
                checkoutPage.productQuantity
            ).toHaveText(String(orderData.quantity));

            logger.info(
                '[VALIDATION] Order quantity verified'
            );

        });


        await test.step('Verify total order amount', async () => {

            logger.info(
                '[CHECKOUT] Starting order amount calculation'
            );

            // Convert currency text into numeric price
            const price = parsePrice(orderData.productPrice);

            // Calculate expected total
            const expectedTotal = calculateTotal(
                price,
                orderData.quantity
            );

            logger.info(
                `[CALCULATION] Product: ${orderData.productName}`
            );

            logger.info(
                `[CALCULATION] Unit price: ${price}`
            );

            logger.info(
                `[CALCULATION] Quantity: ${orderData.quantity}`
            );

            logger.info(
                `[CALCULATION] Expected total: ${expectedTotal}`
            );

            logger.debug(
                `[CALCULATION] Formula: ${price} * ${orderData.quantity} = ${expectedTotal}`
            );

            // Verify individual product total
            await expect(
                checkoutPage.productTotal
            ).toHaveText(formatPrice(expectedTotal));

            logger.info(
                `[VALIDATION] Individual product total verified: ${formatPrice(expectedTotal)}`
            );

            // Verify final order total
            await expect(
                checkoutPage.orderTotal
            ).toHaveText(formatPrice(expectedTotal));

            logger.info(
                `[VALIDATION] Final order total verified: ${formatPrice(expectedTotal)}`
            );

            logger.info(
                '[CHECKOUT] Order summary verified successfully'
            );

        });

    } catch (error) {

        // Preserve original functional failure
        originalError = error;

        logger.error(
            '[CHECKOUT] Order summary test execution failed'
        );

        throw error;

    } finally {

        if (accountCreated) {

            await test.step('Cleanup test account', async () => {

                logger.info(
                    '[CLEANUP] Starting order summary account cleanup'
                );

                await safeCleanupAccount({
                    page,
                    signupPage,
                    loginPage,
                    user,
                    testInfo,
                    originalError,
                    logger
                });

            });

        } else {

            logger.debug(
                '[CLEANUP] Cleanup skipped because account creation was not confirmed'
            );

        }

    }

});


// ==========================================
// TC_CHK_005 - Payment and order placement
// ==========================================

test('TC_CHK_005 | Verify successful payment and order placement', {

    tag: ['@smoke', '@sanity', '@regression', '@positive', '@e2e']

}, async ({
    page,
    homePage,
    signupPage,
    loginPage,
    productsPage,
    cartPage,
    checkoutPage,
    paymentPage,
    logger
}, testInfo) => {

    // Allure metadata configuration
    await allure.epic('E-Commerce');
    await allure.feature('Checkout & Payment');
    await allure.story('Payment and Order Placement');
    await allure.severity('blocker');

    await allure.description(
        'Verify the end-to-end purchase workflow including ' +
        'user registration, product selection, checkout, ' +
        'payment using test payment data and successful ' +
        'order confirmation.'
    );


    // Test execution
    logger.info(
        '[E2E] Starting payment and order placement validation'
    );

    // Generate dynamic user data
    const user = generateUserData();

    logger.debug(
        '[TEST_DATA] Dynamic user data generated'
    );

    let accountCreated = false;

    let originalError = null;

    try {

        await test.step('Register new user', async () => {

            logger.info(
                '[CHECKOUT] Registering prerequisite user account'
            );

            await registerUser({
                page,
                homePage,
                signupPage,
                user,
                logger
            });

            accountCreated = true;

            await signupPage.continueToHomePage();

            await expect(
                loginPage.loggedInUser
            ).toContainText(user.name);

            logger.info(
                '[VALIDATION] Logged-in user identity verified'
            );

        });


        await test.step('Add product and proceed to checkout', async () => {

            logger.info(
                '[CHECKOUT] Adding product and proceeding to checkout'
            );

            logger.debug(
                `[TEST_DATA] Selected quantity: ${productData.quantity}`
            );

            await proceedToCheckout({
                page,
                productsPage,
                cartPage,
                checkoutPage,
                quantity: productData.quantity,
                logger
            });

            await expect(
                checkoutPage.placeOrderButton
            ).toBeVisible();

            logger.info(
                '[VALIDATION] Place Order button is visible'
            );

        });


        await test.step('Complete payment and verify order', async () => {

            logger.info(
                '[PAYMENT] Starting payment workflow'
            );

            // Never log actual payment data
            await completePayment({
                page,
                checkoutPage,
                paymentPage,
                paymentData,
                logger
            });

            logger.info(
                '[VALIDATION] Payment and order confirmation verified'
            );

            logger.info(
                '[E2E] Payment and order placement validation successful'
            );

        });

    } catch (error) {

        // Preserve original functional failure
        originalError = error;

        logger.error(
            '[E2E] Payment and order placement test execution failed'
        );

        throw error;

    } finally {

        if (accountCreated) {

            await test.step('Cleanup test account', async () => {

                logger.info(
                    '[CLEANUP] Starting payment test account cleanup'
                );

                await safeCleanupAccount({
                    page,
                    signupPage,
                    loginPage,
                    user,
                    testInfo,
                    originalError,
                    logger
                });

            });

        } else {

            logger.debug(
                '[CLEANUP] Cleanup skipped because account creation was not confirmed'
            );

        }

    }

});


// ==========================================
// TC_CHK_006 - Invoice download and content
// ==========================================

test('TC_CHK_006 | Verify invoice download and content', {

    tag: ['@regression', '@positive', '@e2e']

}, async ({
    page,
    homePage,
    signupPage,
    loginPage,
    productsPage,
    cartPage,
    checkoutPage,
    paymentPage,
    logger
}, testInfo) => {

    // Allure metadata configuration
    await allure.epic('E-Commerce');
    await allure.feature('Checkout & Payment');
    await allure.story('Invoice Validation');
    await allure.severity('normal');

    await allure.description(
        'Verify that an invoice can be successfully downloaded ' +
        'after order placement, has the expected filename format, ' +
        'contains non-empty content and includes the expected ' +
        'customer name and order amount.'
    );


    // Test execution
    logger.info(
        '[E2E] Starting invoice download and content validation'
    );

    // Generate dynamic user data
    const user = generateUserData();

    logger.debug(
        '[TEST_DATA] Dynamic user data generated'
    );

    let accountCreated = false;

    let originalError = null;

    let orderData;

    let invoiceContent;

    try {

        await test.step('Register new user', async () => {

            logger.info(
                '[CHECKOUT] Registering prerequisite user account'
            );

            await registerUser({
                page,
                homePage,
                signupPage,
                user,
                logger
            });

            accountCreated = true;

            await signupPage.continueToHomePage();

            await expect(
                loginPage.loggedInUser
            ).toContainText(user.name);

            logger.info(
                '[VALIDATION] Logged-in user identity verified'
            );

        });


        await test.step('Add product and proceed to checkout', async () => {

            logger.info(
                '[CHECKOUT] Adding product and proceeding to checkout'
            );

            // Capture runtime order information
            orderData = await proceedToCheckout({
                page,
                productsPage,
                cartPage,
                checkoutPage,
                quantity: productData.quantity,
                logger
            });

            logger.debug(
                `[CHECKOUT] Captured order data: ${JSON.stringify(orderData)}`
            );

        });


        await test.step('Place order and complete payment', async () => {

            logger.info(
                '[PAYMENT] Starting order placement and payment workflow'
            );

            await completePayment({
                page,
                checkoutPage,
                paymentPage,
                paymentData,
                logger
            });

            logger.info(
                '[VALIDATION] Payment and order confirmation verified'
            );

        });


        await test.step('Download and verify invoice file', async () => {

            logger.info(
                '[INVOICE] Starting invoice download validation'
            );

            await expect(
                paymentPage.downloadInvoiceLink
            ).toBeVisible();

            logger.info(
                '[VALIDATION] Download Invoice link is visible'
            );

            logger.debug(
                '[INVOICE] Waiting for browser download event'
            );

            // Listen for download and click simultaneously
            const [download] = await Promise.all([
                page.waitForEvent('download'),
                paymentPage.downloadInvoice()
            ]);

            logger.info(
                '[INVOICE] Browser download event received'
            );

            // Capture downloaded filename
            const fileName = download.suggestedFilename();

            logger.info(
                `[INVOICE] Downloaded filename: ${fileName}`
            );

            // Verify download completed successfully
            expect(await download.failure()).toBeNull();

            logger.info(
                '[VALIDATION] Download completed without reported failure'
            );

            // Verify expected invoice file format
            expect(fileName).toMatch(/^invoice.*\.txt$/i);

            logger.info(
                '[VALIDATION] Invoice filename format verified'
            );

            // Generate test-specific file path
            const filePath = testInfo.outputPath(fileName);

            // Save downloaded invoice
            await download.saveAs(filePath);

            logger.info(
                '[INVOICE] Invoice saved to test output directory'
            );

            // Read invoice content
            invoiceContent = await fs.readFile(
                filePath,
                'utf8'
            );

            // Do not log raw invoice content
            logger.debug(
                `[INVOICE] Invoice content length: ${invoiceContent.length} characters`
            );

            // Verify invoice is not empty
            expect(invoiceContent.trim().length)
                .toBeGreaterThan(0);

            logger.info(
                '[VALIDATION] Invoice is not empty'
            );

            // Attach invoice to Playwright report
            await testInfo.attach('Downloaded Invoice', {
                path: filePath,
                contentType: 'text/plain'
            });

            logger.info(
                '[INVOICE] Invoice attached to Playwright report'
            );

        });


        await test.step('Verify invoice customer and order amount', async () => {

            logger.info(
                '[INVOICE] Starting invoice content validation'
            );

            // Convert product price into numeric value
            const price = parsePrice(orderData.productPrice);

            // Calculate expected order amount
            const expectedTotal = calculateTotal(
                price,
                orderData.quantity
            );

            logger.info(
                `[CALCULATION] Unit price: ${price}`
            );

            logger.info(
                `[CALCULATION] Quantity: ${orderData.quantity}`
            );

            logger.info(
                `[CALCULATION] Expected invoice amount: ${expectedTotal}`
            );

            logger.debug(
                `[CALCULATION] Formula: ${price} * ${orderData.quantity} = ${expectedTotal}`
            );

            // Verify customer name without logging actual value
            logger.debug(
                '[VALIDATION] Verifying invoice customer name'
            );

            expect(invoiceContent).toContain(
                `${user.firstName} ${user.lastName}`
            );

            logger.info(
                '[VALIDATION] Invoice customer name verified'
            );

            // Verify invoice amount
            logger.debug(
                `[VALIDATION] Expected invoice amount: ${expectedTotal}`
            );

            expect(invoiceContent).toMatch(
                new RegExp(`\\b${expectedTotal}\\b`)
            );

            logger.info(
                '[VALIDATION] Expected order amount found in invoice'
            );

            logger.info(
                '[INVOICE] Invoice validation successful'
            );

            logger.info(
                '[E2E] Invoice download and content validation successful'
            );

        });

    } catch (error) {

        // Preserve original functional failure
        originalError = error;

        logger.error(
            '[E2E] Invoice validation test execution failed'
        );

        throw error;

    } finally {

        if (accountCreated) {

            await test.step('Cleanup test account', async () => {

                logger.info(
                    '[CLEANUP] Starting invoice test account cleanup'
                );

                await safeCleanupAccount({
                    page,
                    signupPage,
                    loginPage,
                    user,
                    testInfo,
                    originalError,
                    logger
                });

            });

        } else {

            logger.debug(
                '[CLEANUP] Cleanup skipped because account creation was not confirmed'
            );

        }

    }

});
