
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
// Login Page Object Model
// ==========================================

class LoginPage {

    // Constructor receives page and logger objects
    constructor(page, logger = fallbackLogger) {

        this.page = page;

        this.logger = logger;

        // Login locators
        this.emailInput = page.locator(
            '[data-qa="login-email"]'
        );

        this.passwordInput = page.locator(
            '[data-qa="login-password"]'
        );

        this.loginButton = page.locator(
            '[data-qa="login-button"]'
        );

        // Login validation locators
        this.errorMessage = page.getByText(
            'Your email or password is incorrect!',
            { exact: true }
        );

        this.loggedInUser = page.getByText(
            'Logged in as'
        );

        // Logout locator
        this.logoutLink = page.locator(
            'a[href="/logout"]'
        );

        this.loginHeading = page.getByText(
            'Login to your account',
            { exact: true }
        );

    }


    // Reusable login method
    async login(email, password) {

        this.logger.info(
            '[LOGIN] Starting login process'
        );

        // Enter credentials without logging sensitive values
        await this.emailInput.fill(email);

        await this.passwordInput.fill(password);

        this.logger.debug(
            '[LOGIN] Login form populated'
        );

        this.logger.info(
            '[LOGIN] Clicking login button'
        );

        await this.loginButton.click();

        this.logger.debug(
            '[LOGIN] Login button click completed'
        );

    }


    // Reusable logout method
    async logout() {

        this.logger.info(
            '[LOGOUT] Clicking logout link'
        );

        await this.logoutLink.click();

        this.logger.debug(
            '[LOGOUT] Logout link click completed'
        );

    }

}


// ==========================================
// Export LoginPage class
// ==========================================

module.exports = { LoginPage };
