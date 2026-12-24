
/**
 * Gemini API Connectivity Smoke Test
 *
 * Test Case ID: TC_AI_CONN_001
 *
 * Purpose:
 * Verify API authentication, model availability,
 * network connectivity and basic AI response.
 *
 * Sends synthetic data only.
 * Never prints the API key or raw API errors.
 */

require('dotenv').config({
    quiet: true
});


// Main connectivity test
async function checkConnectivity() {

    const testCaseId = 'TC_AI_CONN_001';

    console.log('\n====================================');
    console.log('GEMINI API CONNECTIVITY CHECK');
    console.log('====================================');

    console.log('Test Case:', testCaseId);

    // Read environment configuration
    const apiKey = process.env.GEMINI_API_KEY;

    const model = process.env.GEMINI_MODEL;

    const timeout = Number(
        process.env.AI_REQUEST_TIMEOUT_MS || 30000
    );

    // Validate API key configuration
    if (
        !apiKey ||
        apiKey === 'YOUR_NEW_API_KEY' ||
        apiKey === 'PASTE_YOUR_API_KEY_HERE'
    ) {
        throw new Error('API key is not configured.');
    }

    // Validate model configuration
    if (
        !model ||
        !/^[a-zA-Z0-9._-]+$/.test(model)
    ) {
        throw new Error('Invalid Gemini model configuration.');
    }

    // Validate request timeout
    if (
        !Number.isSafeInteger(timeout) ||
        timeout < 1000 ||
        timeout > 120000
    ) {
        throw new Error('Invalid API request timeout.');
    }

    console.log('Provider: Gemini');
    console.log('Model:', model);
    console.log('API Key Configured: true');
    console.log('Timeout:', timeout, 'ms');

    // Gemini API endpoint
    const endpoint =
        'https://generativelanguage.googleapis.com' +
        `/v1beta/models/${model}:generateContent`;

    // Synthetic connectivity prompt
    const requestBody = {
        contents: [
            {
                role: 'user',

                parts: [
                    {
                        text:
                            'This is an API connectivity test. ' +
                            'Reply with exactly: CONNECTION_OK'
                    }
                ]
            }
        ],

        generationConfig: {
            temperature: 0,
            maxOutputTokens: 256
        }
    };

    console.log('\nSending synthetic API request...');

    const startTime = Date.now();

    // Send exactly one API request
    const response = await fetch(endpoint, {
        method: 'POST',

        headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey
        },

        body: JSON.stringify(requestBody),

        signal: AbortSignal.timeout(timeout),

        redirect: 'error'
    });

    console.log('HTTP Status:', response.status);

    // Handle unsuccessful API responses
    if (!response.ok) {

        switch (response.status) {

            case 400:
                throw new Error('Invalid API request.');

            case 401:
            case 403:
                throw new Error(
                    'API authentication or permission failure.'
                );

            case 404:
                throw new Error(
                    'Gemini model or endpoint unavailable.'
                );

            case 429:
                throw new Error(
                    'API quota or rate limit exceeded.'
                );

            case 500:
            case 503:
                throw new Error(
                    'Gemini service temporarily unavailable.'
                );

            default:
                throw new Error(
                    `API request failed with HTTP ${response.status}.`
                );
        }
    }

    // Parse API response
    const result = await response.json();

    // Extract generated text
    const generatedText =
        result.candidates?.[0]?.content?.parts
            ?.filter(part =>
                typeof part.text === 'string' &&
                part.thought !== true
            )
            .map(part => part.text)
            .join('')
            .trim();

    // Validate expected AI response
    if (generatedText !== 'CONNECTION_OK') {
        throw new Error(
            'AI response did not match the expected value.'
        );
    }

    const duration = Date.now() - startTime;

    console.log('AI Response: CONNECTION_OK');
    console.log('Response Time:', duration, 'ms');

    console.log('\n====================================');
    console.log('CONNECTIVITY CHECK: PASS');
    console.log('====================================\n');
}


// Execute standalone connectivity test
checkConnectivity().catch(error => {

    console.log('\n====================================');
    console.log('CONNECTIVITY CHECK: FAIL');

    if (
        error.name === 'TimeoutError' ||
        error.name === 'AbortError'
    ) {
        console.log('Reason: API request timed out.');

    } else if (error instanceof TypeError) {

        console.log(
            'Reason: Network or API communication failure.'
        );

    } else {

        // Do not print arbitrary external error details
        console.log(
            'Reason: Configuration, API or response validation failure.'
        );
    }

    console.log('====================================\n');

    process.exitCode = 1;
});
