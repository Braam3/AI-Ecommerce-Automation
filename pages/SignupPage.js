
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
// Signup Page Object Model
// ==========================================

class SignupPage {

    // Constructor receives page and logger objects
    constructor(page, logger = fallbackLogger) {

        this.page = page;

        this.logger = logger;

        // Initial signup locators
        this.nameInput = page.locator('[data-qa="signup-name"]');
        this.emailInput = page.locator('[data-qa="signup-email"]');
        this.signupButton = page.locator('[data-qa="signup-button"]');

        // Account information locators
        this.titleRadio = page.locator('#id_gender1');
        this.passwordInput = page.locator('#password');
        this.daysDropdown = page.locator('#days');
        this.monthsDropdown = page.locator('#months');
        this.yearsDropdown = page.locator('#years');

        // Address information locators
        this.firstNameInput = page.locator('#first_name');
        this.lastNameInput = page.locator('#last_name');
        this.companyInput = page.locator('#company');
        this.addressInput = page.locator('#address1');
        this.countryDropdown = page.locator('#country');
        this.stateInput = page.locator('#state');
        this.cityInput = page.locator('#city');
        this.zipcodeInput = page.locator('#zipcode');
        this.mobileInput = page.locator('#mobile_number');

        // Account creation locators
        this.createAccountButton = page.locator(
            '[data-qa="create-account"]'
        );

        this.accountCreatedMessage = page.locator(
            '[data-qa="account-created"]'
        );

        this.continueButton = page.locator(
            '[data-qa="continue-button"]'
        );

        // Account deletion locators
        this.deleteAccountLink = page.locator(
            'a[href="/delete_account"]'
        );

        this.accountDeletedMessage = page.locator(
            '[data-qa="account-deleted"]'
        );

        // Error message for duplicate email registration
        this.existingEmailError = page.getByText(
            'Email Address already exist!',
            { exact: true }
        );

    }


    // Enter initial signup information
    async signup(user) {

        this.logger.debug(
            '[SIGNUP] Entering initial signup information'
        );

        await this.nameInput.fill(user.name);
        await this.emailInput.fill(user.email);

        this.logger.info(
            '[SIGNUP] Clicking signup button'
        );

        await this.signupButton.click();

    }


    // Enter account information
    async fillAccountInformation(user) {

        this.logger.debug(
            '[SIGNUP] Filling account information'
        );

        await this.titleRadio.check();
        await this.passwordInput.fill(user.password);

        await this.daysDropdown.selectOption(user.day);
        await this.monthsDropdown.selectOption(user.month);
        await this.yearsDropdown.selectOption(user.year);

        this.logger.debug(
            '[SIGNUP] Account information entered'
        );

    }


    // Enter address information
    async fillAddressInformation(user) {

        this.logger.debug(
            '[SIGNUP] Filling address information'
        );

        await this.firstNameInput.fill(user.firstName);
        await this.lastNameInput.fill(user.lastName);
        await this.companyInput.fill(user.company);
        await this.addressInput.fill(user.address);

        await this.countryDropdown.selectOption({
            label: user.country
        });

        await this.stateInput.fill(user.state);
        await this.cityInput.fill(user.city);
        await this.zipcodeInput.fill(user.zipcode);
        await this.mobileInput.fill(user.mobile);

        this.logger.debug(
            '[SIGNUP] Address information entered'
        );

    }


    // Create new account
    async createAccount() {

        this.logger.info(
            '[SIGNUP] Submitting account creation form'
        );

        await this.createAccountButton.click();

    }


    // Continue after account creation
    async continueToHomePage() {

        this.logger.info(
            '[SIGNUP] Clicking continue button'
        );

        await this.continueButton.click();

    }


    // Delete test account
    async deleteAccount() {

        this.logger.info(
            '[SIGNUP] Clicking Delete Account link'
        );

        await this.deleteAccountLink.click();

    }

}


// ==========================================
// Export SignupPage class
// ==========================================

module.exports = { SignupPage };
