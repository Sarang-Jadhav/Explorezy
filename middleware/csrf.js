const { csrfSync } = require("csrf-sync");

/**
 * Phase 9F-4: CSRF Protection
 * Synchronizer Token Pattern implementation using session state.
 * Extracts CSRF tokens from form bodies, query parameters, or HTTP headers.
 */
const {
    csrfSynchronisedProtection,
    generateToken
} = csrfSync({
    getTokenFromRequest: (req) => {
        return (
            (req.body && req.body._csrf) ||
            (req.query && req.query._csrf) ||
            req.headers["x-csrf-token"] ||
            req.headers["csrf-token"] ||
            req.headers["xsrf-token"] ||
            req.headers["x-xsrf-token"]
        );
    },
    getTokenFromState: (req) => {
        return req.session ? req.session.csrfToken : undefined;
    },
    storeTokenInState: (req, token) => {
        if (req.session) {
            req.session.csrfToken = token;
        }
    }
});

module.exports = {
    validateCsrf: csrfSynchronisedProtection,
    generateToken
};
