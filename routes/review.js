const express = require("express");
const router = express.Router({ mergeParams: true });
const reviewController = require("../controllers/review.js");
const { isLoggedIn } = require("../middleware/auth.js");

router.post("/", isLoggedIn, reviewController.createReview);

module.exports = router;
