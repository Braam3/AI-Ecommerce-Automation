
// ==========================================
// Advertisement network management utility
// ==========================================


// Fallback logger for backward compatibility
const fallbackLogger = {

    info: message => console.log(message)

};


// Known advertisement delivery hostnames
const AD_HOSTS = new Set([

    'googleads.g.doubleclick.net',

    'pagead2.googlesyndication.com',

    'tpc.googlesyndication.com'

]);


// ==========================================
// Identify advertisement requests
// ==========================================

function isAdvertisementRequest(url) {

    try {

        const hostname = new URL(url).hostname;

        return AD_HOSTS.has(hostname);

    } catch {

        return false;

    }

}


// ==========================================
// Register advertisement network blocking
// ==========================================

async function registerAdBlocking(
    page,
    baseURL,
    logger = fallbackLogger
) {

    // Identify application origin
    const applicationOrigin = new URL(baseURL).origin;

    // Store blocked advertisement requests
    const blockedRequests = [];

    // Match only identified advertisement hostnames
    const advertisementMatcher = url => {

        // Never block application requests
        if (url.origin === applicationOrigin) {

            return false;

        }

        return isAdvertisementRequest(url.href);

    };


    // Intercept advertisement requests
    const routeHandler = async route => {

        const request = route.request();

        const requestDetails = {

            hostname: new URL(request.url()).hostname,

            resourceType: request.resourceType(),

            method: request.method()

        };

        blockedRequests.push(requestDetails);

        // Abort identified advertisement request
        await route.abort('blockedbyclient');

    };


    // Register network interception
    await page.route(
        advertisementMatcher,
        routeHandler
    );


    // Record successful network blocking registration
    logger.info(
        '[ADVERTISEMENT] Network blocking enabled'
    );


    // Return information for reporting and cleanup
    return {

        blockedRequests,

        dispose: async () => {

            await page.unroute(
                advertisementMatcher,
                routeHandler
            );

        }

    };

}


// ==========================================
// Export advertisement network utilities
// ==========================================

module.exports = {

    isAdvertisementRequest,

    registerAdBlocking

};
