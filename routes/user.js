const express = require("express");
const router = express.Router();
const passport = require("passport");
const userController = require("../controllers/user.js");

router.get("/signup", userController.renderSignupForm);
router.post("/signup", userController.signup);

router.get("/login", userController.renderLoginForm);

router.post(
    "/login",
    passport.authenticate("local", {
        failureRedirect: "/login",
        failureFlash: true,
        keepSessionInfo: true,
    }),
    userController.login
);

router.post("/logout", userController.logout);

module.exports = router;
