// ==========================================
// Centralized currency and price utilities
// ==========================================


// Convert currency text into numeric price
function parsePrice(priceText) {

    if (typeof priceText !== 'string') {

        throw new Error(
            `[CURRENCY_ERROR] Invalid price type: ${priceText}`
        );

    }

    // Validate expected currency format
    const normalizedPrice = priceText.trim();

    if (!/^Rs\.\s*(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(normalizedPrice)) {

        throw new Error(
            `[CURRENCY_ERROR] Invalid price format: ${priceText}`
        );

    }

    // Remove currency prefix and commas
    const price = Number(
        normalizedPrice
            .replace(/^Rs\.\s*/, '')
            .replace(/,/g, '')
    );

    // Validate numeric price
    if (!Number.isSafeInteger(price) || price < 0) {

        throw new Error(
            `[CURRENCY_ERROR] Invalid price: ${priceText}`
        );

    }

    return price;

}


// Calculate total amount
function calculateTotal(price, quantity) {

    // Validate price
    if (!Number.isSafeInteger(price) || price < 0) {

        throw new Error(
            `[CURRENCY_ERROR] Invalid numeric price: ${price}`
        );

    }

    // Validate quantity
    if (!Number.isSafeInteger(quantity) || quantity <= 0) {

        throw new Error(
            `[CURRENCY_ERROR] Invalid quantity: ${quantity}`
        );

    }

    const total = price * quantity;

    if (!Number.isSafeInteger(total)) {

        throw new Error(
            '[CURRENCY_ERROR] Invalid calculated total'
        );

    }

    return total;

}


// Format numeric amount into currency text
function formatPrice(amount) {

    if (!Number.isSafeInteger(amount) || amount < 0) {

        throw new Error(
            `[CURRENCY_ERROR] Invalid amount: ${amount}`
        );

    }

    return `Rs. ${amount}`;

}

module.exports = {
    parsePrice,
    calculateTotal,
    formatPrice
};