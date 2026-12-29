
'use strict';

// ==========================================
// Interactive Locator Approval CLI
// ==========================================
// Uses real Chromium and synthetic HTML.
// Gemini communication remains mocked.
//
// No source code modification.
// No automatic locator execution.
// ==========================================

const {
    createInterface
} = require('node:readline/promises');

const {
    chromium
} = require('@playwright/test');

const {
    TEST_HTML,
    runValidation
} = require('./locatorSuggestionBrowserValidation');

const {
    createLocatorApprovalSession
} = require('../ai/services/locatorApprovalService');


// ==========================================
// Interactive Human Review
// ==========================================

async function reviewLocatorSuggestion(validationResult) {

    const session =
        createLocatorApprovalSession(validationResult);

    // Never automatically approve a suggestion
    // in a non-interactive environment.

    if (
        !process.stdin.isTTY ||
        !process.stdout.isTTY
    ) {

        console.log(
            'Interactive terminal required. Review cancelled.'
        );

        return session.cancel();

    }

    let readline;

    let timer;

    const controller = new AbortController();

    try {

        const preview = session.getLocalReview();

        const record = session.getRecord();

        console.log('\n==========================================');
        console.log('AI LOCATOR HUMAN REVIEW');
        console.log('==========================================');

        console.log('Browser validation: SUCCESSFUL');

        console.log('Proposal ID:', preview.proposalId);

        console.log('Test case:', preview.testCaseId);

        console.log('Candidate:', preview.candidateId);

        console.log('Strategy:', preview.strategy);

        console.log('Element tag:', preview.elementTag);

        console.log('Attribute:', preview.attribute);

        // Private local preview only.
        console.log(
            'Attribute value:',
            JSON.stringify(preview.attributeValue)
        );

        console.log('Validated at:', record.validatedAt);

        console.log('Expires at:', record.expiresAt);

        console.log('\nSuggested Playwright locator:');

        console.log(

            `page.locator(${JSON.stringify(
                `css=${preview.selector}`
            )})`

        );

        console.log('\nLocal identity anchors:');

        for (const anchor of preview.identitySelectors) {

            console.log(JSON.stringify(anchor));

        }

        console.log('\nAvailable commands:\n');

        console.log(
            `APPROVE ${preview.proposalId}`
        );

        console.log(
            `REJECT ${preview.proposalId}`
        );

        console.log('CANCEL');

        console.log(
            '\nApproval permits manual implementation only.'
        );

        console.log(
            'Original test results will remain unchanged.'
        );

        readline = createInterface({

            input: process.stdin,

            output: process.stdout,

            terminal: true

        });

        // Cancel safely on interruption.
        readline.on(
            'SIGINT',
            () => controller.abort()
        );

        readline.on(
            'close',
            () => controller.abort()
        );

        const remainingMs = Math.max(

            0,

            Date.parse(record.expiresAt) - Date.now()

        );

        timer = setTimeout(

            () => controller.abort(),

            remainingMs

        );

        // Allow correction of an invalid command,
        // but never extend the review deadline.

        while (
            session.getRecord().status === 'PENDING'
        ) {

            let command;

            try {

                command = await readline.question(

                    '\nEnter confirmation command: ',

                    {
                        signal: controller.signal
                    }

                );

            } catch (error) {

                if (controller.signal.aborted) {

                    return session.cancel();

                }

                throw error;

            }

            if (command === 'CANCEL') {

                return session.cancel();

            }

            try {

                return session.submitDecision(
                    command
                );

            } catch (error) {

                if (
                    error.code ===
                        'INVALID_APPROVAL_COMMAND'
                ) {

                    console.log(

                        'Invalid command. Use the exact proposal ID.'

                    );

                    continue;

                }

                if (
                    error.code === 'REVIEW_NOT_PENDING'
                ) {

                    return session.getRecord();

                }

                throw error;

            }

        }

        return session.getRecord();

    } finally {

        clearTimeout(timer);

        if (readline) {

            readline.close();

        }

        // If an unexpected failure occurs,
        // never leave a pending session active.

        session.cancel();

    }

}


// ==========================================
// Generate Synthetic Browser-Validated Proposal
// ==========================================

async function createDemoValidationResult() {

    let browser;

    try {

        browser = await chromium.launch({

            headless: true

        });

        const context = await browser.newContext({

            serviceWorkers: 'block'

        });

        // Block external website communication.
        await context.route(

            '**/*',

            route => route.abort()

        );

        const page = await context.newPage();

        await page.setContent(TEST_HTML);

        const result =
            await runValidation(page);

        if (result.status !== 'VALIDATED') {

            throw new Error(
                'Demo browser validation was unsuccessful'
            );

        }

        return result;

    } finally {

        if (browser) {

            await browser.close();

        }

    }

}


// ==========================================
// CLI Entry Point
// ==========================================

async function main() {

    console.log(
        'Starting local locator approval demonstration...'
    );

    const validationResult =
        await createDemoValidationResult();

    const approvalRecord =
        await reviewLocatorSuggestion(
            validationResult
        );

    console.log('\n==========================================');

    console.log('LOCATOR APPROVAL SUMMARY');

    console.log('==========================================');

    // Only safe audit metadata is displayed here.

    console.log(
        JSON.stringify(approvalRecord, null, 2)
    );

    console.log('\nExternal AI API: NOT USED');

    console.log('External website: NOT USED');

    console.log('Source code modified: NO');

    console.log('Original test results modified: NO');

    console.log('==========================================');

}


if (require.main === module) {

    main().catch(() => {

        console.error(
            'Locator approval demonstration failed.'
        );

        process.exitCode = 1;

    });

}


module.exports = {

    reviewLocatorSuggestion

};
