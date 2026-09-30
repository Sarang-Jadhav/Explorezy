const express = require("express");
const router = express.Router();
const userController = require("../controllers/user.js");

router.get("/signup", userController.renderSignupForm);
router.post("/signup", userController.signup);

module.exports = router;
