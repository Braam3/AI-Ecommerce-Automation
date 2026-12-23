
// Import centralized environment utilities
const {
    navigateSafely,
    checkEnvironment
} = require('../utils/environmentUtils');

// Import Playwright assertions
const { expect } = require('@playwright/test');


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
// Products Page Object Model
// ==========================================

class ProductsPage {

    // Constructor receives page and logger objects
    constructor(page, logger = fallbackLogger) {

        this.page = page;

        this.logger = logger;


        // ==========================================
        // Products page locators
        // ==========================================

        this.allProductsHeading = page.getByRole('heading', {
            name: 'All Products',
            exact: true
        });

        this.searchInput = page.locator('#search_product');

        this.searchButton = page.locator('#submit_search');

        this.searchedProductsHeading = page.getByRole('heading', {
            name: 'Searched Products',
            exact: true
        });

        this.productList = page.locator(
            '.features_items .product-image-wrapper'
        );

        this.productNames = page.locator(
            '.features_items .productinfo p'
        );

        this.viewProductLink = page.locator(
            '.features_items a[href^="/product_details/"]'
        );


        // ==========================================
        // Product details locators
        // ==========================================

        this.productName = page.locator(
            '.product-information h2'
        );

        this.productPrice = page.locator(
            '.product-information span span'
        );

        this.addToCartButton = page.locator(
            '.product-information button.cart'
        );


        // ==========================================
        // Cart-related locators
        // ==========================================

        this.quantityInput = page.locator('#quantity');

        this.addedToCartMessage = page.getByRole('heading', {
            name: 'Added!',
            exact: true
        });

        this.viewCartLink = page.locator(
            '#cartModal a[href="/view_cart"]'
        );


        // ==========================================
        // Category section locators
        // ==========================================

        this.categoryHeading = page.getByRole('heading', {
            name: 'Category',
            exact: true
        });

        this.categoryPanel = page.locator('#accordian');

        this.categoryProductsHeading = page.locator(
            '.features_items h2.title'
        );

    }


    // ==========================================
    // Navigate safely to Products page
    // ==========================================

    async navigate() {

        await navigateSafely(
            this.page,
            '/products',
            'Products page navigation',
            {
                waitUntil: 'commit'
            },
            this.logger
        );

        // Verify correct Products page URL
        await expect(this.page)
            .toHaveURL(/\/products\/?$/);

        // Verify Products page heading
        await expect(this.allProductsHeading)
            .toBeVisible();

        // Verify search input
        await expect(this.searchInput)
            .toBeVisible();

        // Verify at least one product is displayed
        await expect(this.productList.first())
            .toBeVisible();

        // Recheck environment after UI readiness
        await checkEnvironment(
            this.page,
            'Products page readiness'
        );

        this.logger.info(
            '[NAVIGATION] Products page ready'
        );

    }


    // ==========================================
    // Search for a product
    // ==========================================

    async searchProduct(productName) {

        this.logger.info(
            `[PRODUCT] Searching product: ${productName}`
        );

        await this.searchInput.fill(productName);

        await this.searchButton.click();

        this.logger.debug(
            '[PRODUCT] Search button click completed'
        );

    }


    // ==========================================
    // Open first product details
    // ==========================================

    async viewFirstProduct() {

        await this.viewProductByIndex(0);

    }


    // ==========================================
    // Open product details based on product index
    // ==========================================

    async viewProductByIndex(index) {

        this.logger.debug(
            `[PRODUCT] Selecting product at index: ${index}`
        );

        const productLink = this.viewProductLink.nth(index);

        // Verify product link is available
        await expect(productLink).toBeVisible();

        // Capture actual product details URL
        const href = await productLink.getAttribute('href');

        // Validate product details URL
        if (!href || !/^\/product_details\/\d+\/?$/.test(href)) {

            const message =
                '[NAVIGATION_FAILURE] Invalid product details URL';

            this.logger.error(message);

            throw new Error(message);

        }

        // Navigate without waiting for DOMContentLoaded
        await navigateSafely(
            this.page,
            href,
            'Product details navigation',
            {
                waitUntil: 'commit'
            },
            this.logger
        );

        // Verify correct product details page
        await expect(this.page).toHaveURL(
            new RegExp(`${href.replace(/\/$/, '')}/?$`)
        );

        // Verify product information is loaded
        await expect(this.productName).toBeVisible();

        await expect(this.productPrice).toBeVisible();

        await expect(this.addToCartButton).toBeVisible();

        // Recheck environment after product details readiness
        await checkEnvironment(
            this.page,
            'Product details readiness'
        );

        this.logger.info(
            '[NAVIGATION] Product details loaded successfully'
        );

    }


    // ==========================================
    // Open product details using UI interaction
    // ==========================================

    async clickViewProductByIndex(index = 0) {

        this.logger.debug(
            `[PRODUCT] Selecting View Product link at index: ${index}`
        );

        const productLink = this.viewProductLink.nth(index);

        // Verify View Product link is visible
        await expect(productLink).toBeVisible();

        // Capture expected product details URL
        const href = await productLink.getAttribute('href');

        // Validate product details URL
        if (!href || !/^\/product_details\/\d+\/?$/.test(href)) {

            const message =
                '[NAVIGATION_FAILURE] Invalid product details URL';

            this.logger.error(message);

            throw new Error(message);

        }

        this.logger.info(
            '[PRODUCT] Clicking View Product link'
        );

        // Perform actual user interaction
        await productLink.click();

        // Check application environment
        await checkEnvironment(
            this.page,
            'View Product click navigation'
        );

        // Verify expected product details URL
        await expect(this.page).toHaveURL(
            new RegExp(`${href.replace(/\/$/, '')}/?$`)
        );

        this.logger.info(
            '[PRODUCT] View Product click successful'
        );

    }


    // ==========================================
    // Set required product quantity
    // ==========================================

    async setQuantity(quantity) {

        this.logger.debug(
            `[PRODUCT] Setting product quantity: ${quantity}`
        );

        await this.quantityInput.fill(String(quantity));

    }


    // ==========================================
    // Add product to cart after document readiness
    // ==========================================

    async addToCart() {

        this.logger.info(
            '[CART] Preparing Add to Cart action'
        );

        // Wait for document and synchronous scripts
        await this.page.waitForLoadState('domcontentloaded');

        // Verify application environment
        await checkEnvironment(
            this.page,
            'Add to Cart readiness'
        );

        // Verify button readiness
        await expect(this.addToCartButton).toBeVisible();

        await expect(this.addToCartButton).toBeEnabled();

        // Capture document readiness
        const readyState = await this.page.evaluate(
            () => document.readyState
        );

        this.logger.debug(
            `[CART] Document ready state: ${readyState}`
        );

        // Perform actual UI click
        this.logger.info(
            '[CART] Clicking Add to Cart button'
        );

        await this.addToCartButton.click();

        // Verify confirmation modal
        await expect(this.addedToCartMessage).toBeVisible();

        this.logger.info(
            '[CART] Product added successfully'
        );

    }


    // ==========================================
    // Open cart from confirmation modal
    // ==========================================

    async viewCart() {

        this.logger.info(
            '[CART] Clicking View Cart link'
        );

        await this.viewCartLink.click();

    }


    // ==========================================
    // Select category and subcategory dynamically
    // ==========================================

    async selectCategory(category, subCategory) {

        this.logger.info(
            `[PRODUCT] Selecting category: ${category}`
        );

        this.logger.info(
            `[PRODUCT] Selecting subcategory: ${subCategory}`
        );

        // Identify main category using href attribute
        const categoryLink = this.categoryPanel.locator(
            `a[href="#${category}"]`
        );

        // Identify corresponding category panel
        const subCategoryPanel = this.categoryPanel.locator(
            `#${category}`
        );

        // Expand category if not already visible
        if (!(await subCategoryPanel.isVisible())) {

            this.logger.debug(
                `[PRODUCT] Expanding category: ${category}`
            );

            await categoryLink.click();

        }

        // Select subcategory within selected category
        await subCategoryPanel.getByRole('link', {
            name: subCategory,
            exact: true
        }).click();

        this.logger.debug(
            '[PRODUCT] Subcategory click completed'
        );

    }

}


// ==========================================
// Export ProductsPage class
// ==========================================

module.exports = { ProductsPage };
