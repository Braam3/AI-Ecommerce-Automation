
// Centralized sensitive data masking utility

function maskSensitiveData(message) {

    // Convert incoming message into a string
    let maskedMessage = String(message);


    // ==========================================
    // 1. Mask authorization credentials
    // ==========================================

    maskedMessage = maskedMessage.replace(
        /\b(Bearer|Basic)\s+[A-Za-z0-9._~+\/=-]+/gi,
        '$1 [REDACTED]'
    );


    // ==========================================
    // 2. Mask labeled sensitive values
    // ==========================================

    const sensitiveFields =
        'password|passwd|pwd|card[_ -]?number|' +
        'cvv|cvc|api[_ -]?key|access[_ -]?token|' +
        'refresh[_ -]?token|client[_ -]?secret|' +
        'authorization|token|secret';

    const sensitiveFieldPattern = new RegExp(
        `\\b(${sensitiveFields})(["']?\\s*[:=]\\s*)` +
        `(?:"[^"\\r\\n]*"|'[^'\\r\\n]*'|[^\\s,;&}"']+)`,
        'gi'
    );

    maskedMessage = maskedMessage.replace(
        sensitiveFieldPattern,
        '$1$2[REDACTED]'
    );


    // ==========================================
    // 3. Mask email addresses
    // ==========================================

    maskedMessage = maskedMessage.replace(
        /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
        '[REDACTED_EMAIL]'
    );


    // ==========================================
    // 4. Mask potential payment card numbers
    // Supports 13 to 19 digits with optional
    // spaces or hyphens
    // ==========================================

    maskedMessage = maskedMessage.replace(
        /(?<!\d)(?:\d[ -]?){12,18}\d(?!\d)/g,
        '[REDACTED_CARD]'
    );


    // Return sanitized message
    return maskedMessage;

}


// Export reusable masking utility
module.exports = { maskSensitiveData };
