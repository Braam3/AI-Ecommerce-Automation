
// ==========================================
// Playwright Main Framework Configuration
// ==========================================

// Import Playwright configuration utility
const { defineConfig } = require('@playwright/test');

// Import operating system utility
const os = require('node:os');

// Import centralized Allure failure categories
const {
    allureCategories
} = require('./config/allureCategories');

// Load environment variables
require('dotenv').config();


module.exports = defineConfig({

    // ==========================================
    // Test Execution Configuration
    // ==========================================

    testDir: './Tests',

    timeout: 60000,

    expect: {

        timeout: 10000

    },

    fullyParallel: false,

    workers: 1,

    retries: process.env.CI ? 2 : 0,


    // ==========================================
    // Reporting Configuration
    // ==========================================

    reporter: [

        // Terminal execution report
        ['list'],


        // Playwright HTML report
        ['html', {

            outputFolder: 'reports/html-report',

            open: 'never'

        }],


        // Allure advanced reporting
        ['allure-playwright', {

            resultsDir: 'allure-results',

            detail: true,

            suiteTitle: true,


            // Centralized failure categories
            categories: allureCategories,


            // ==========================================
            // Allure Environment Information
            // ==========================================

            environmentInfo: {

                Project: 'AI-Ecommerce-Automation',

                Application: 'Automation Exercise',

                Framework: 'Playwright Test',

                Language: 'JavaScript',

                Architecture: 'Page Object Model',

                Browser:
                    process.env.BROWSER || 'chromium',

                Execution_Mode:
                    process.env.CI ||
                    process.env.HEADLESS !== 'false'
                        ? 'Headless'
                        : 'Headed',

                Operating_System: os.type(),

                OS_Architecture: os.arch(),

                Node_Version: process.version,

                Advertisement_Mode:
                    (process.env.AD_MODE || 'block')
                        .toUpperCase(),

                Execution_Environment:
                    process.env.CI
                        ? 'CI/CD'
                        : 'Local',

                Reporting: 'Allure + Playwright HTML',

                Logging: 'Structured JSONL',

                Sensitive_Data_Masking: 'Enabled'

            }

        }]

    ],


    // ==========================================
    // Browser Configuration
    // ==========================================

    use: {

        baseURL:
            process.env.BASE_URL ||
            'https://automationexercise.com/',

        browserName:
            process.env.BROWSER || 'chromium',

        headless:
            process.env.CI
                ? true
                : process.env.HEADLESS !== 'false',

        viewport: {

            width: 1280,

            height: 720

        },

        actionTimeout:
            Number(process.env.TIMEOUT || 30000),

        navigationTimeout:
            Number(process.env.TIMEOUT || 30000),


        // ==========================================
        // Failure Evidence Configuration
        // ==========================================

        screenshot: 'only-on-failure',

        video: 'retain-on-failure',

        trace: 'retain-on-failure'

    }

});
