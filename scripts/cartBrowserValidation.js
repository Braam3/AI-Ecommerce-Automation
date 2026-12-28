'use strict';

// Import Node.js assertions
const assert = require('node:assert/strict');

// Import Playwright browser and assertions
const { chromium, expect } = require('@playwright/test');

// Import existing Cart Page Object Model
const { CartPage } = require('../pages/CartPage');


// ==========================================
// Validation configuration
// ==========================================

const CART_URL = 'https://cart-validation.test/view_cart';

const PRODUCTS = Object.freeze([
    'Blue Top',
    'Men Tshirt',
    'Sleeveless Dress'
]);


// ==========================================
// Generate controlled cart HTML
// ==========================================

function createCartHtml(products, removeWrongProduct = false) {

    const rows = products.map((name, index) => `
        <tr id="product-${index + 1}">
            <td class="cart_description">
                <h4>
                    <a href="/product_details/${index + 1}">
                        ${name}
                    </a>
                </h4>
            </td>

            <td class="cart_price">
                <p>Rs. 500</p>
            </td>

            <td class="cart_quantity">
                <button>1</button>
            </td>

            <td class="cart_total_price">
                Rs. 500
            </td>

            <td>
                <button
                    class="cart_quantity_delete"
                    type="button">
                    Remove
                </button>
            </td>
        </tr>
    `).join('');

    return `
        <!DOCTYPE html>
        <html lang="en">

        <head>
            <meta charset="UTF-8">
            <title>Controlled Cart Validation</title>
        </head>

        <body>

            <h1>Shopping Cart</h1>

            <table id="cart_info_table">
                <tbody>
                    ${rows}
                </tbody>
            </table>

            <p id="empty-cart-message" hidden>
                Cart is empty!
            </p>

            <script>

                const removeWrongProduct =
                    ${JSON.stringify(removeWrongProduct)};

                document.addEventListener('click', event => {

                    const button = event.target.closest(
                        '.cart_quantity_delete'
                    );

                    if (!button) {
                        return;
                    }

                    const selectedRow = button.closest('tr');

                    // Simulate asynchronous product removal
                    setTimeout(() => {

                        const rows = document.querySelectorAll(
                            '#cart_info_table tbody tr'
                        );

                        const rowToRemove =
                            removeWrongProduct && rows.length > 1
                                ? rows[rows.length - 1]
                                : selectedRow;

                        rowToRemove.remove();

                        const remainingRows =
                            document.querySelectorAll(
                                '#cart_info_table tbody tr'
                            );

                        if (remainingRows.length === 0) {

                            document.getElementById(
                                'empty-cart-message'
                            ).hidden = false;

                        }

                    }, 150);

                });

            </script>

        </body>
        </html>
    `;

}


// ==========================================
// Lightweight validation logger
// ==========================================

const logger = {

    info: message => console.log(`  [INFO] ${message}`),

    debug: message => console.log(`  [DEBUG] ${message}`),

    warn: message => console.warn(`  [WARN] ${message}`),

    error: message => console.error(`  [ERROR] ${message}`)

};


// ==========================================
// Main browser validation workflow
// ==========================================

async function runCartBrowserValidation() {

    let browser;

    let passed = 0;

    let failed = 0;

    let currentHtml = '';

    console.log('\n==========================================');

    console.log('CART BROWSER VALIDATION');

    console.log('==========================================\n');

    try {

        // Launch one lightweight Chromium browser
        browser = await chromium.launch({
            headless: true
        });

        const context = await browser.newContext({
            viewport: {
                width: 1280,
                height: 720
            }
        });

        // Serve controlled HTML without external requests
        await context.route('**/*', async route => {

            if (route.request().url() === CART_URL) {

                await route.fulfill({
                    status: 200,
                    contentType: 'text/html',
                    body: currentHtml
                });

            } else {

                await route.abort();

            }

        });

        const page = await context.newPage();

        const cartPage = new CartPage(page, logger);


        // ==========================================
        // Reset cart before each validation
        // ==========================================

        async function prepareCart(
            products,
            removeWrongProduct = false
        ) {

            currentHtml = createCartHtml(
                products,
                removeWrongProduct
            );

            await page.goto(CART_URL, {
                waitUntil: 'domcontentloaded'
            });

            await expect(cartPage.cartRows).toHaveCount(
                products.length
            );

            await expect(cartPage.productName).toHaveText(
                products
            );

        }


        // ==========================================
        // Reusable validation executor
        // ==========================================

        async function runValidation(id, title, action) {

            console.log(`\n${id} | ${title}`);

            try {

                await action();

                passed++;

                console.log(`[PASS] ${id}`);

            } catch (error) {

                failed++;

                console.error(`[FAIL] ${id}`);

                console.error(error.message);

            }

        }


        // ==========================================
        // TC_CBV_001 - Single-product removal
        // ==========================================

        await runValidation(
            'TC_CBV_001',
            'Remove from single-product cart',
            async () => {

                await prepareCart([PRODUCTS[0]]);

                await cartPage.removeProduct();

                await expect(cartPage.cartRows).toHaveCount(0);

                await expect(
                    cartPage.emptyCartMessage
                ).toBeVisible();

            }
        );


        // ==========================================
        // TC_CBV_002 - Two-product cart
        // ==========================================

        await runValidation(
            'TC_CBV_002',
            'Remove one product from two-product cart',
            async () => {

                await prepareCart(PRODUCTS.slice(0, 2));

                await cartPage.removeProduct();

                await expect(cartPage.cartRows).toHaveCount(1);

                await expect(cartPage.productName).toHaveText(
                    [PRODUCTS[1]]
                );

                await expect(
                    cartPage.emptyCartMessage
                ).toBeHidden();

            }
        );


        // ==========================================
        // TC_CBV_003 - Three-product cart
        // ==========================================

        await runValidation(
            'TC_CBV_003',
            'Remove one product from three-product cart',
            async () => {

                await prepareCart(PRODUCTS);

                await cartPage.removeProduct();

                await expect(cartPage.cartRows).toHaveCount(2);

                await expect(cartPage.productName).toHaveText(
                    PRODUCTS.slice(1)
                );

                await expect(
                    cartPage.emptyCartMessage
                ).toBeHidden();

            }
        );


        // ==========================================
        // TC_CBV_004 - Sequential removal
        // ==========================================

        await runValidation(
            'TC_CBV_004',
            'Sequentially remove all products',
            async () => {

                await prepareCart(PRODUCTS);

                for (
                    let remaining = PRODUCTS.length - 1;
                    remaining >= 0;
                    remaining--
                ) {

                    await cartPage.removeProduct();

                    await expect(
                        cartPage.cartRows
                    ).toHaveCount(remaining);

                    if (remaining > 0) {

                        await expect(
                            cartPage.productName
                        ).toHaveText(
                            PRODUCTS.slice(
                                PRODUCTS.length - remaining
                            )
                        );

                        await expect(
                            cartPage.emptyCartMessage
                        ).toBeHidden();

                    }

                }

                await expect(
                    cartPage.emptyCartMessage
                ).toBeVisible();

            }
        );


        // ==========================================
        // TC_CBV_005 - Incorrect product removal
        // ==========================================

        await runValidation(
            'TC_CBV_005',
            'Detect incorrect product removal',
            async () => {

                // Simulate an application defect:
                // clicking first product removes last product
                await prepareCart(PRODUCTS, true);

                let capturedError = null;

                try {

                    await cartPage.removeProduct();

                } catch (error) {

                    capturedError = error;

                }

                // POM must reject incorrect removal
                assert.ok(
                    capturedError,
                    'Incorrect product removal was not detected'
                );

                // Verify expected assertion failure
                assert.match(
                    capturedError.message,
                    /toHaveCount/i
                );

                // Verify wrong product was actually removed
                await expect(
                    cartPage.cartRows
                ).toHaveCount(2);

                // Original target must still exist
                await expect(
                    cartPage.productName
                ).toHaveText(
                    PRODUCTS.slice(0, 2)
                );

                console.log(
                    '  [VALIDATION] Incorrect removal correctly rejected'
                );

            }
        );

    } finally {

        // Always release browser resources
        if (browser) {

            await browser.close();

        }

    }


    // ==========================================
    // Final execution summary
    // ==========================================

    console.log('\n==========================================');

    console.log('CART BROWSER VALIDATION SUMMARY');

    console.log('==========================================');

    console.log(`Total validations : ${passed + failed}`);

    console.log(`Passed            : ${passed}`);

    console.log(`Failed            : ${failed}`);

    console.log('External website  : NOT USED');

    console.log('External AI API   : NOT USED');

    console.log(
        `Overall result    : ${
            failed === 0 && passed === 5
                ? 'PASS'
                : 'FAIL'
        }`
    );

    console.log('==========================================\n');

    process.exitCode =
        failed === 0 && passed === 5 ? 0 : 1;

}


// ==========================================
// Execute browser validation
// ==========================================

runCartBrowserValidation().catch(error => {

    console.error(
        '[FATAL] Cart browser validation failed'
    );

    console.error(error.message);

    process.exitCode = 1;

});