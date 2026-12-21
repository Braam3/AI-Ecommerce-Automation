
// Import custom fixtures
const { test, expect } = require('../fixtures/testFixtures');

// Import Allure metadata API
const allure = require('allure-js-commons');

// Import static test data
const productData = require('../test-data/productData.json');


// ==========================================
// Common setup before each test case
// ==========================================

test.beforeEach(async ({ page, productsPage, logger }) => {

    logger.info(
        '[SETUP] Starting products test setup'
    );

    // Navigate and verify Products page readiness
    await productsPage.navigate();

    logger.debug(
        `[SETUP] Products page URL: ${page.url()}`
    );

    logger.info(
        '[SETUP] Products test setup completed'
    );

});


// ==========================================
// TC_PROD_001 - Verify all products page
// ==========================================

test('TC_PROD_001 | Verify all products page', {

    tag: ['@smoke', '@sanity', '@regression', '@positive']

}, async ({
    productsPage,
    logger
}) => {

    // Allure metadata configuration
    await allure.epic('E-Commerce');

    await allure.feature('Product Management');

    await allure.story('Product Listing');

    await allure.severity('critical');

    await allure.description(
        'Verify that the All Products page displays the expected ' +
        'heading and contains at least one visible product.'
    );


    // Test execution
    logger.info(
        '[PRODUCTS] Starting all products page validation'
    );

    logger.debug(
        '[VALIDATION] Verifying All Products heading'
    );

    await expect(
        productsPage.allProductsHeading
    ).toBeVisible();

    logger.info(
        '[VALIDATION] All Products heading is visible'
    );

    await expect(
        productsPage.productList.first()
    ).toBeVisible();

    const productCount = await productsPage.productList.count();

    logger.debug(
        `[PRODUCTS] Actual product count: ${productCount}`
    );

    expect(productCount).toBeGreaterThan(0);

    logger.info(
        `[VALIDATION] Total products displayed: ${productCount}`
    );

    logger.info(
        '[PRODUCTS] All products page validation successful'
    );

});


// ==========================================
// TC_PROD_002 - Product search functionality
// ==========================================

test('TC_PROD_002 | Verify product search functionality', {

    tag: ['@sanity', '@regression', '@positive']

}, async ({
    productsPage,
    logger
}) => {

    // Allure metadata configuration
    await allure.epic('E-Commerce');

    await allure.feature('Product Management');

    await allure.story('Product Search');

    await allure.severity('critical');

    await allure.description(
        'Verify that searching with a valid product keyword ' +
        'displays the searched products section and returns ' +
        'the expected product from the configured test data.'
    );


    // Test execution
    logger.info(
        '[PRODUCTS] Starting product search validation'
    );

    await test.step('Search for product', async () => {

        logger.debug(
            `[TEST_DATA] Search keyword: ${productData.searchProduct}`
        );

        await productsPage.searchProduct(
            productData.searchProduct
        );

    });


    await test.step('Verify search results', async () => {

        logger.debug(
            '[VALIDATION] Verifying searched products heading'
        );

        await expect(
            productsPage.searchedProductsHeading
        ).toBeVisible();

        await expect(
            productsPage.productList.first()
        ).toBeVisible();

        logger.info(
            '[VALIDATION] Search results are displayed'
        );

        logger.debug(
            `[VALIDATION] Expected product: ${productData.expectedProduct}`
        );

        // Verify expected product is available
        await expect(
            productsPage.productNames.filter({
                hasText: productData.expectedProduct
            }).first()
        ).toBeVisible();

        logger.info(
            '[VALIDATION] Expected product found in search results'
        );

        const productNames =
            await productsPage.productNames.allTextContents();

        logger.debug(
            `[PRODUCTS] Search results: ${JSON.stringify(productNames)}`
        );

        logger.info(
            `[PRODUCTS] Total product names returned: ${productNames.length}`
        );

        logger.info(
            '[PRODUCTS] Product search validation successful'
        );

    });

});


// ==========================================
// TC_PROD_003 - View product and details
// ==========================================

test('TC_PROD_003 | Verify View Product click and product details', {

    tag: ['@smoke', '@sanity', '@regression', '@positive']

}, async ({
    page,
    productsPage,
    logger
}) => {

    // Allure metadata configuration
    await allure.epic('E-Commerce');

    await allure.feature('Product Management');

    await allure.story('Product Details');

    await allure.severity('critical');

    await allure.description(
        'Verify that clicking the View Product link opens the ' +
        'correct product details page and displays the selected ' +
        'product name, product price and Add to Cart button.'
    );


    // Test execution
    logger.info(
        '[PRODUCTS] Starting product details validation'
    );

    let expectedProductName;


    await test.step('Capture selected product information', async () => {

        // Capture product name before opening details
        expectedProductName = (
            await productsPage.productNames.first().innerText()
        ).trim();

        logger.debug(
            `[PRODUCTS] Selected product name: ${expectedProductName}`
        );

        expect(expectedProductName).not.toBe('');

        logger.info(
            '[VALIDATION] Selected product name captured successfully'
        );

    });


    await test.step('Click View Product link', async () => {

        logger.info(
            '[PRODUCTS] Opening selected product details'
        );

        // Perform actual UI interaction
        await productsPage.clickViewProductByIndex(0);

    });


    await test.step('Verify product details page', async () => {

        logger.debug(
            '[VALIDATION] Verifying product details page URL'
        );

        await expect(page).toHaveURL(
            /\/product_details\/\d+\/?$/
        );

        logger.info(
            '[VALIDATION] Product details page URL verified'
        );

        logger.debug(
            `[VALIDATION] Expected product name: ${expectedProductName}`
        );

        // Verify correct product is displayed
        await expect(
            productsPage.productName
        ).toHaveText(expectedProductName);

        logger.info(
            `[VALIDATION] Product name verified: ${expectedProductName}`
        );

        // Verify product price
        await expect(
            productsPage.productPrice
        ).toBeVisible();

        logger.info(
            '[VALIDATION] Product price is visible'
        );

        // Verify Add to Cart button
        await expect(
            productsPage.addToCartButton
        ).toBeVisible();

        logger.info(
            '[VALIDATION] Add to Cart button is visible'
        );

        logger.info(
            '[PRODUCTS] Product details validation successful'
        );

    });

});


// ==========================================
// TC_PROD_004 - Search nonexistent product
// ==========================================

test('TC_PROD_004 | Verify search with nonexistent product', {

    tag: ['@regression', '@negative']

}, async ({
    productsPage,
    logger
}) => {

    // Allure metadata configuration
    await allure.epic('E-Commerce');

    await allure.feature('Product Management');

    await allure.story('Product Search');

    await allure.severity('normal');

    await allure.description(
        'Verify that searching with a nonexistent product keyword ' +
        'displays the searched products section without returning ' +
        'any product results.'
    );


    // Test execution
    logger.info(
        '[PRODUCTS] Starting nonexistent product search validation'
    );


    await test.step('Search for nonexistent product', async () => {

        logger.debug(
            `[TEST_DATA] Invalid search keyword: ${productData.invalidProduct}`
        );

        await productsPage.searchProduct(
            productData.invalidProduct
        );

    });


    await test.step('Verify searched products section', async () => {

        logger.debug(
            '[VALIDATION] Verifying searched products section'
        );

        await expect(productsPage.searchedProductsHeading)
            .toBeVisible();

        logger.info(
            '[VALIDATION] Searched products heading is visible'
        );

    });


    await test.step('Verify no products are displayed', async () => {

        logger.debug(
            '[VALIDATION] Expected product count: 0'
        );

        await expect(productsPage.productList)
            .toHaveCount(0);

        logger.info(
            '[VALIDATION] Actual product count verified as 0'
        );

        logger.info(
            '[PRODUCTS] No products found for invalid search'
        );

        logger.info(
            '[PRODUCTS] Nonexistent product search validation successful'
        );

    });

});


// ==========================================
// TC_PROD_005 - Product category filtering
// ==========================================

test('TC_PROD_005 | Verify product filtering by category', {

    tag: ['@regression', '@positive']

}, async ({
    page,
    productsPage,
    logger
}) => {

    // Allure metadata configuration
    await allure.epic('E-Commerce');

    await allure.feature('Product Management');

    await allure.story('Category Filtering');

    await allure.severity('normal');

    await allure.description(
        'Verify that selecting a product category and subcategory ' +
        'opens the corresponding category page, displays the expected ' +
        'category heading and contains at least one visible product.'
    );


    // Test execution
    logger.info(
        '[PRODUCTS] Starting category filtering validation'
    );


    await test.step('Verify category section', async () => {

        logger.debug(
            '[VALIDATION] Verifying category section'
        );

        await expect(productsPage.categoryHeading)
            .toBeVisible();

        logger.info(
            '[VALIDATION] Category section is visible'
        );

    });


    await test.step('Select category and subcategory', async () => {

        logger.debug(
            `[TEST_DATA] Selected category: ${productData.category}`
        );

        logger.debug(
            `[TEST_DATA] Selected subcategory: ${productData.subCategory}`
        );

        await productsPage.selectCategory(
            productData.category,
            productData.subCategory
        );

    });


    await test.step('Verify selected category page', async () => {

        logger.debug(
            '[VALIDATION] Verifying category page URL'
        );

        await expect(page).toHaveURL(/\/category_products\/\d+/);

        logger.info(
            '[VALIDATION] Category page URL verified'
        );

        logger.debug(
            `[VALIDATION] Expected category heading: ${productData.expectedCategoryHeading}`
        );

        await expect(productsPage.categoryProductsHeading)
            .toHaveText(productData.expectedCategoryHeading, {
                ignoreCase: true
            });

        logger.info(
            '[VALIDATION] Selected category heading verified'
        );

    });


    await test.step('Verify category products are displayed', async () => {

        await expect(productsPage.productList.first())
            .toBeVisible();

        const productCount = await productsPage.productList.count();

        logger.debug(
            `[PRODUCTS] Actual category product count: ${productCount}`
        );

        expect(productCount).toBeGreaterThan(0);

        logger.info(
            `[PRODUCTS] Selected category: ${productData.category}`
        );

        logger.info(
            `[PRODUCTS] Selected subcategory: ${productData.subCategory}`
        );

        logger.info(
            `[VALIDATION] Total category products: ${productCount}`
        );

        logger.info(
            '[PRODUCTS] Category filtering validation successful'
        );

    });

});
