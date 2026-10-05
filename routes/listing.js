const express = require("express");
const router = express.Router();
const listingController = require("../controllers/listing.js");
const { isLoggedIn, isOwner } = require("../middleware/auth.js");
const { upload } = require("../config/cloudinary.js");
const { listingLimiter } = require("../middleware/rateLimiter.js");

router.get("/", listingController.index);
router.get("/new", isLoggedIn, listingController.renderNewForm);
router.get("/:id", listingController.showListing);
router.post("/", isLoggedIn, listingLimiter, upload.single("listing[image]"), listingController.createListing);
router.get("/:id/edit", isLoggedIn, isOwner, listingController.renderEditForm);
router.put("/:id", isLoggedIn, isOwner, upload.single("listing[image]"), listingController.updateListing);
router.delete("/:id", isLoggedIn, isOwner, listingController.destroyListing);

module.exports = router;
