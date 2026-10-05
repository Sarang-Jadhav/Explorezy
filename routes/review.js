const express = require("express");
const router = express.Router({ mergeParams: true });
const reviewController = require("../controllers/review.js");
const { isLoggedIn, isReviewAuthor } = require("../middleware/auth.js");
const { reviewLimiter } = require("../middleware/rateLimiter.js");

router.post("/", isLoggedIn, reviewLimiter, reviewController.createReview);

router.delete(
    "/:reviewId",
    isLoggedIn,
    isReviewAuthor,
    reviewController.destroyReview
);

module.exports = router;
