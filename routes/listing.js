const express = require("express");
const router = express.Router();
const listingController = require("../controllers/listing.js");
const { isLoggedIn, isOwner } = require("../middleware/auth.js");

router.get("/", listingController.index);
router.get("/new", isLoggedIn, listingController.renderNewForm);
router.get("/:id", listingController.showListing);
router.post("/", isLoggedIn, listingController.createListing);
router.get("/:id/edit", isLoggedIn, isOwner, listingController.renderEditForm);
router.put("/:id", isLoggedIn, isOwner, listingController.updateListing);
router.delete("/:id", isLoggedIn, isOwner, listingController.destroyListing);

module.exports = router;
