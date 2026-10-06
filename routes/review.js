const express = require("express");
const router = express.Router({ mergeParams: true });
const reviewController = require("../controllers/review.js");
const { isLoggedIn, isReviewAuthor } = require("../middleware/auth.js");
const { reviewLimiter } = require("../middleware/rateLimiter.js");
const { validateCsrf } = require("../middleware/csrf.js");

router.post("/", isLoggedIn, reviewLimiter, validateCsrf, reviewController.createReview);

router.delete(
    "/:reviewId",
    isLoggedIn,
    isReviewAuthor,
    validateCsrf,
    reviewController.destroyReview
);

module.exports = router;
