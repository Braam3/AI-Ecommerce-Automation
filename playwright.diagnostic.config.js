
// Import Playwright configuration utility
const { defineConfig } = require('@playwright/test');

// Import existing framework configuration
const baseConfig = require('./playwright.config');

// Import centralized Allure failure categories
const {
    allureCategories
} = require('./config/allureCategories');


// Extend existing configuration
module.exports = defineConfig({

    ...baseConfig,

    // Execute only diagnostic tests
    testDir: './diagnostic-tests',

    // Separate diagnostic execution artifacts
    outputDir: './diagnostic-results',

    fullyParallel: false,

    workers: 1,

    retries: 0,


    // ==========================================
    // Diagnostic Reporting Configuration
    // ==========================================

    reporter: [

        // Terminal execution report
        ['list'],


        // Separate Playwright HTML report
        ['html', {

            outputFolder: 'reports/diagnostic-report',

            open: 'never'

        }],


        // Separate Allure diagnostic results
        ['allure-playwright', {

            resultsDir: 'diagnostic-results/allure-results',

            detail: true,

            suiteTitle: true,

            categories: allureCategories,

            environmentInfo: {

                Project: 'AI-Ecommerce-Automation',

                Framework: 'Playwright Test',

                Language: 'JavaScript',

                Execution_Type: 'Diagnostic Validation',

                Execution_Mode: 'Headless',

                Expected_Result: 'Intentional Test Failures',

                Reporting: 'Allure + Playwright HTML'

            }

        }]

    ],


    // ==========================================
    // Browser Configuration
    // ==========================================

    use: {

        ...baseConfig.use,

        headless: true

    }

});
