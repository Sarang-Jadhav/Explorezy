const Listing = require("../models/listing.js");
const Review = require("../models/review.js");

const index = async (req, res, next) => {
    const allListings = await Listing.find({});
    res.render("listings/index.ejs", { allListings });
};

const renderNewForm = (req, res, next) => {
    res.render("listings/new.ejs");
};

const showListing = async (req, res, next) => {
    try {
        let { id } = req.params;
        const listing = await Listing.findById(id).populate("owner", "username");
        if (!listing) {
            const err = new Error("Listing not found");
            err.status = 404;
            return next(err);
        }
        const reviews = await Review.find({ listing: id })
            .populate("author", "username")
            .sort({ createdAt: -1 });

        let hasReviewed = false;
        if (req.user) {
            hasReviewed = reviews.some(
                (review) =>
                    review.author &&
                    (review.author._id
                        ? review.author._id.equals(req.user._id)
                        : review.author.equals(req.user._id))
            );
        }

        const validRatings = reviews.filter(
            (review) =>
                Number.isFinite(review.rating) &&
                review.rating >= 1 &&
                review.rating <= 5
        );

        const reviewCount = validRatings.length;

        const averageRating =
            reviewCount > 0
                ? (
                    validRatings.reduce(
                        (sum, review) => sum + review.rating,
                        0
                    ) / reviewCount
                  ).toFixed(1)
                : null;

        res.render("listings/show.ejs", {
            listing,
            reviews,
            hasReviewed,
            reviewCount,
            averageRating
        });
    } catch (err) {
        next(err);
    }
};

const createListing = async (req, res, next) => {
    const { title, description, price, location, country, image } = req.body.listing || {};
    const newListing = new Listing({
        title,
        description,
        price,
        location,
        country,
        image: {
            url: image?.url,
            filename: "listingimage"
        },
        owner: req.user._id
    });
    await newListing.save();
    res.redirect("/listings");
};

const renderEditForm = async (req, res, next) => {
    let { id } = req.params;
    const listing = await Listing.findById(id);
    if (!listing) {
        const err = new Error("Listing not found");
        err.status = 404;
        return next(err);
    }
    res.render("listings/edit.ejs", { listing });
};

const updateListing = async (req, res, next) => {
    let { id } = req.params;

    const { title, description, price, location, country, image } = req.body.listing || {};

    const updatedData = {
        title,
        description,
        price,
        location,
        country
    };

    // Check if image URL is provided as a non-empty string
    if (typeof image === "string" && image.trim() !== "") {
        updatedData.image = {
            url: image.trim(),
            filename: "listingimage"
        };
    }

    const updatedListing = await Listing.findByIdAndUpdate(
        id,
        updatedData,
        { runValidators: true }
    );
    if (!updatedListing) {
        const err = new Error("Listing not found");
        err.status = 404;
        return next(err);
    }
    res.redirect(`/listings/${id}`);
};

const destroyListing = async (req, res, next) => {
    let { id } = req.params;
    let deletedListing = await Listing.findByIdAndDelete(id);
    if (!deletedListing) {
        const err = new Error("Listing not found");
        err.status = 404;
        return next(err);
    }
    console.log(deletedListing);
    res.redirect("/listings");
};

module.exports = {
    index,
    renderNewForm,
    showListing,
    createListing,
    renderEditForm,
    updateListing,
    destroyListing
};
