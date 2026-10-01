const Review = require("../models/review.js");
const Listing = require("../models/listing.js");

const createReview = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { rating, comment } = req.body.review || {};

        const listing = await Listing.findById(id);
        if (!listing) {
            req.flash("error", "Listing not found!");
            return res.redirect("/listings");
        }

        if (listing.owner && listing.owner.equals(req.user._id)) {
            req.flash("error", "You cannot review your own listing!");
            return res.redirect(`/listings/${id}`);
        }

        const cleanComment = typeof comment === "string" ? comment.trim() : "";
        if (!cleanComment || cleanComment.length === 0) {
            req.flash("error", "Review comment cannot be empty.");
            return res.redirect(`/listings/${id}`);
        }

        const numericRating = Number(rating);
        if (
            rating === undefined ||
            rating === null ||
            rating === "" ||
            typeof rating === "boolean" ||
            isNaN(numericRating) ||
            !Number.isFinite(numericRating) ||
            numericRating < 1 ||
            numericRating > 5
        ) {
            req.flash("error", "Rating must be between 1 and 5.");
            return res.redirect(`/listings/${id}`);
        }

        const newReview = new Review({
            rating: numericRating,
            comment: cleanComment,
            author: req.user._id,
            listing: listing._id,
        });

        await newReview.save();

        req.flash("success", "Review added successfully!");
        return res.redirect(`/listings/${id}`);
    } catch (err) {
        if (err.code === 11000) {
            req.flash("error", "You have already reviewed this listing.");
            return res.redirect(`/listings/${req.params.id}`);
        }
        next(err);
    }
};

const destroyReview = async (req, res, next) => {
    try {
        const { id, reviewId } = req.params;

        const review = await Review.findById(reviewId);
        if (!review) {
            req.flash("error", "Review not found!");
            return res.redirect(`/listings/${id}`);
        }

        if (!review.listing.equals(id)) {
            req.flash("error", "You do not have permission to do that!");
            return res.redirect(`/listings/${id}`);
        }

        await Review.findByIdAndDelete(reviewId);

        req.flash("success", "Review deleted successfully!");
        return res.redirect(`/listings/${id}`);
    } catch (err) {
        next(err);
    }
};

module.exports = {
    createReview,
    destroyReview,
};
