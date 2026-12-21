// Import centralized navigation utility
// Import centralized environment utilities
const { navigateSafely, checkEnvironment } = require('../utils/environmentUtils');
// Import Playwright assertions
const { expect } = require('@playwright/test');


// Create ProductsPage class
class ProductsPage {

    constructor(page) {

        this.page = page;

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
    // Reusable page methods
    // ==========================================
    // Navigate safely and verify Products page readiness
    async navigate() {

        await navigateSafely(
            this.page,
            '/products',
            'Products page navigation',
            {
                waitUntil: 'commit'
            }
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

        console.log('[NAVIGATION] Products page ready');

    }


    // Search for a product
    async searchProduct(productName) {

        await this.searchInput.fill(productName);

        console.log('Searching product:', productName);

        await this.searchButton.click();

    }


    // Open first product details
    async viewFirstProduct() {

        await this.viewProductByIndex(0);

    }


    // Open product details based on product index
    async viewProductByIndex(index) {

        const productLink = this.viewProductLink.nth(index);

        // Verify product link is available
        await expect(productLink).toBeVisible();

        // Capture actual product details URL
        const href = await productLink.getAttribute('href');

        // Validate product details URL
        if (!href || !/^\/product_details\/\d+\/?$/.test(href)) {

            throw new Error(
                '[NAVIGATION_FAILURE] Invalid product details URL'
            );

        }

        // Navigate without waiting for DOMContentLoaded
        await navigateSafely(
            this.page,
            href,
            'Product details navigation',
            {
                waitUntil: 'commit'
            }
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
        await checkEnvironment(this.page, 'Product details readiness');

        console.log(
            '[NAVIGATION] Product details loaded successfully'
        );

    }

    // Open product details using actual UI interaction
    async clickViewProductByIndex(index = 0) {

        const productLink = this.viewProductLink.nth(index);

        // Verify View Product link is visible
        await expect(productLink).toBeVisible();

        // Capture expected product details URL
        const href = await productLink.getAttribute('href');

        // Validate product details URL
        if (!href || !/^\/product_details\/\d+\/?$/.test(href)) {

            throw new Error(
                '[NAVIGATION_FAILURE] Invalid product details URL'
            );

        }

        console.log('[PRODUCT] Clicking View Product link');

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

        console.log(
            '[PRODUCT] View Product click successful'
        );

    }

    // Set required product quantity
    async setQuantity(quantity) {

        await this.quantityInput.fill(String(quantity));

    }

    // Add product to cart after document readiness
    async addToCart() {

        console.log('[CART] Preparing Add to Cart action');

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

        console.log('[CART] Document ready state:', readyState);

        // Perform actual UI click
        await this.addToCartButton.click();

        // Verify confirmation modal
        await expect(this.addedToCartMessage).toBeVisible();

        console.log('[CART] Product added successfully');
    }


    // Open cart from confirmation modal
    async viewCart() {

        await this.viewCartLink.click();

    }


    // Select category and subcategory dynamically
    async selectCategory(category, subCategory) {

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

            await categoryLink.click();

        }

        // Select subcategory within selected category
        await subCategoryPanel.getByRole('link', {
            name: subCategory,
            exact: true
        }).click();

    }

}


// Export ProductsPage class
module.exports = { ProductsPage };