const { rateLimit } = require("express-rate-limit");

/**
 * Phase 9F-2B: Targeted HTTP Rate Limiting
 * Protects sensitive authentication and resource creation endpoints
 * against brute-force and automated bot abuse.
 */

// A. Login Limiter: 10 attempts per 15 minutes per IP
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    limit: 10, // Max 10 requests per window
    standardHeaders: true, // Return RateLimit-* headers (draft-6 / draft-7)
    legacyHeaders: false, // Disable X-RateLimit-* headers
    statusCode: 429,
    message: "Too many login attempts. Please try again later.",
    validate: { xForwardedForHeader: false }
});

// B. Signup Limiter: 10 account creations per 1 hour per IP
const signupLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    limit: 10, // Max 10 requests per window
    standardHeaders: true,
    legacyHeaders: false,
    statusCode: 429,
    message: "Too many accounts created from this IP. Please try again later.",
    validate: { xForwardedForHeader: false }
});

// C. Review Creation Limiter: 20 reviews per 15 minutes per IP
const reviewLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    limit: 20, // Max 20 requests per window
    standardHeaders: true,
    legacyHeaders: false,
    statusCode: 429,
    message: "Too many reviews created from this IP. Please try again later.",
    validate: { xForwardedForHeader: false }
});

// D. Listing Creation Limiter: 20 listings per 15 minutes per IP
const listingLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    limit: 20, // Max 20 requests per window
    standardHeaders: true,
    legacyHeaders: false,
    statusCode: 429,
    message: "Too many listings created from this IP. Please try again later.",
    validate: { xForwardedForHeader: false }
});

module.exports = {
    loginLimiter,
    signupLimiter,
    reviewLimiter,
    listingLimiter
};
