const express = require("express");
const router = express.Router();
const passport = require("passport");
const userController = require("../controllers/user.js");
const { isLoggedIn } = require("../middleware/auth.js");
const { loginLimiter, signupLimiter } = require("../middleware/rateLimiter.js");
const { validateCsrf } = require("../middleware/csrf.js");

router.get("/signup", userController.renderSignupForm);
router.post("/signup", signupLimiter, validateCsrf, userController.signup);

router.get("/login", userController.renderLoginForm);

router.post(
    "/login",
    loginLimiter,
    validateCsrf,
    passport.authenticate("local", {
        failureRedirect: "/login",
        failureFlash: true,
        keepSessionInfo: true,
    }),
    userController.login
);

router.post("/logout", validateCsrf, userController.logout);

router.get("/users/profile", isLoggedIn, userController.renderProfile);

module.exports = router;

