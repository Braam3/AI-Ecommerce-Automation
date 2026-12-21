
// Import Faker library
const { faker } = require('@faker-js/faker');

// Generate unique user data
function generateUserData() {

    const firstName = faker.person.firstName();
    const lastName = faker.person.lastName();

    return {

        name: `${firstName} ${lastName}`,

        email: `qa_${faker.string.uuid()}@example.com`,

        password: faker.internet.password({
            length: 12
        }),

        firstName: firstName,

        lastName: lastName,

        company: faker.company.name(),

        address: faker.location.streetAddress(),

        country: 'India',

        state: 'Maharashtra',

        city: 'Pune',

        zipcode: '411057',

        mobile: '9000000000',

        day: '15',

        month: '6',

        year: '1995'
    };
}

// Export reusable function
module.exports = { generateUserData };
