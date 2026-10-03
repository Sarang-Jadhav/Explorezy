const Listing = require("../models/listing.js");
const Review = require("../models/review.js");
const { geocodeListing } = require("../utils/geocode.js");
const { cloudinary } = require("../config/cloudinary.js");

function escapeRegex(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const index = async (req, res, next) => {
    try {
        const { q, minPrice, maxPrice, sort } = req.query;
        const filter = {};

        // 1. Search across title, location, and country with case-insensitive escaped regex
        const searchStr = typeof q === "string" ? q.trim() : "";
        if (searchStr.length > 0) {
            const escaped = escapeRegex(searchStr);
            const searchRegex = new RegExp(escaped, "i");
            filter.$or = [
                { title: searchRegex },
                { location: searchRegex },
                { country: searchRegex }
            ];
        }

        // 2. Price filtering (minPrice and maxPrice must be finite numbers >= 0)
        const priceFilter = {};
        const minVal = minPrice !== undefined && minPrice !== "" ? Number(minPrice) : NaN;
        const maxVal = maxPrice !== undefined && maxPrice !== "" ? Number(maxPrice) : NaN;

        if (Number.isFinite(minVal) && minVal >= 0) {
            priceFilter.$gte = minVal;
        }
        if (Number.isFinite(maxVal) && maxVal >= 0) {
            priceFilter.$lte = maxVal;
        }
        if (Object.keys(priceFilter).length > 0) {
            filter.price = priceFilter;
        }

        // 3. Price sorting
        let sortOption = { _id: -1 };
        if (sort === "price_asc") {
            sortOption = { price: 1, _id: -1 };
        } else if (sort === "price_desc") {
            sortOption = { price: -1, _id: -1 };
        }

        // 4. Pagination (9 listings per page)
        const PAGE_SIZE = 9;
        let currentPage = parseInt(req.query.page, 10);
        if (!Number.isInteger(currentPage) || currentPage < 1) {
            currentPage = 1;
        }

        const totalListings = await Listing.countDocuments(filter);
        const totalPages = Math.ceil(totalListings / PAGE_SIZE) || 1;

        if (totalListings > 0 && currentPage > totalPages) {
            currentPage = totalPages;
        }

        const skip = (currentPage - 1) * PAGE_SIZE;
        const allListings = await Listing.find(filter)
            .sort(sortOption)
            .skip(skip)
            .limit(PAGE_SIZE);

        // Helper to preserve active query parameters across pagination links
        const getPageUrl = (targetPage) => {
            const params = new URLSearchParams();
            if (searchStr) params.set("q", searchStr);
            if (minPrice !== undefined && minPrice !== "") params.set("minPrice", minPrice);
            if (maxPrice !== undefined && maxPrice !== "") params.set("maxPrice", maxPrice);
            if (sort) params.set("sort", sort);
            params.set("page", targetPage);
            return `/listings?${params.toString()}`;
        };

        const hasActiveFilters = Boolean(
            searchStr ||
            (minPrice !== undefined && minPrice !== "") ||
            (maxPrice !== undefined && maxPrice !== "") ||
            sort
        );

        res.render("listings/index.ejs", {
            allListings,
            q: searchStr,
            minPrice: minPrice !== undefined ? minPrice : "",
            maxPrice: maxPrice !== undefined ? maxPrice : "",
            sort: sort || "",
            currentPage,
            totalPages,
            totalListings,
            hasActiveFilters,
            getPageUrl
        });
    } catch (err) {
        next(err);
    }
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
    try {
        const { title, description, price, location, country } = req.body.listing || {};

        let geometry = null;
        if (location && country) {
            geometry = await geocodeListing(location, country);
        }

        if (!geometry && req.flash) {
            req.flash("error", "Listing created, but the location could not be mapped.");
        }

        const listingData = {
            title,
            description,
            price,
            location,
            country,
            geometry: geometry || undefined,
            owner: req.user._id
        };

        if (req.file) {
            listingData.image = {
                url: req.file.path,
                filename: req.file.filename
            };
        }

        const newListing = new Listing(listingData);
        await newListing.save();
        res.redirect("/listings");
    } catch (err) {
        if (req.file && req.file.filename) {
            try {
                await cloudinary.uploader.destroy(req.file.filename);
            } catch (cleanupErr) {
                console.error("Failed to delete Cloudinary asset after listing creation failure:", cleanupErr);
            }
        }
        next(err);
    }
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
    try {
        let { id } = req.params;

        const listing = await Listing.findById(id);
        if (!listing) {
            if (req.file && req.file.filename) {
                try {
                    await cloudinary.uploader.destroy(req.file.filename);
                } catch (cleanupErr) {
                    console.error("Failed to delete new Cloudinary asset for missing listing:", cleanupErr);
                }
            }
            const err = new Error("Listing not found");
            err.status = 404;
            return next(err);
        }

        const oldImageFilename = listing.image?.filename;

        const { title, description, price, location, country } = req.body.listing || {};

        const updatedData = {
            title,
            description,
            price,
            location,
            country
        };

        if (req.file) {
            updatedData.image = {
                url: req.file.path,
                filename: req.file.filename
            };
        }

        const oldLocation = (listing.location || "").trim().toLowerCase();
        const oldCountry = (listing.country || "").trim().toLowerCase();
        const newLocation = typeof location === "string" ? location.trim().toLowerCase() : "";
        const newCountry = typeof country === "string" ? country.trim().toLowerCase() : "";

        const locationChanged = oldLocation !== newLocation || oldCountry !== newCountry;

        let updateQuery;

        if (locationChanged) {
            const geometry = await geocodeListing(location, country);
            if (geometry) {
                updatedData.geometry = geometry;
                updateQuery = { $set: updatedData };
            } else {
                updateQuery = {
                    $set: updatedData,
                    $unset: { geometry: 1 }
                };
                if (req.flash) {
                    req.flash("error", "Listing updated, but the new location could not be mapped.");
                }
            }
        } else {
            // Location and country unchanged: preserve existing geometry without geocoding
            updateQuery = { $set: updatedData };
        }

        const updatedListing = await Listing.findByIdAndUpdate(
            id,
            updateQuery,
            { runValidators: true }
        );
        if (!updatedListing) {
            if (req.file && req.file.filename) {
                try {
                    await cloudinary.uploader.destroy(req.file.filename);
                } catch (cleanupErr) {
                    console.error("Failed to delete new Cloudinary asset for missing listing update:", cleanupErr);
                }
            }
            const err = new Error("Listing not found");
            err.status = 404;
            return next(err);
        }

        // STEP 3: ONLY AFTER MongoDB update succeeds, attempt to delete old Cloudinary image
        if (req.file && oldImageFilename && oldImageFilename !== "listingimage") {
            try {
                await cloudinary.uploader.destroy(oldImageFilename);
            } catch (cleanupErr) {
                console.error("Failed to delete old Cloudinary image after update:", cleanupErr);
            }
        }

        res.redirect(`/listings/${id}`);
    } catch (err) {
        if (req.file && req.file.filename) {
            try {
                await cloudinary.uploader.destroy(req.file.filename);
            } catch (cleanupErr) {
                console.error("Failed to delete new Cloudinary asset after update failure:", cleanupErr);
            }
        }
        next(err);
    }
};

const destroyListing = async (req, res, next) => {
    try {
        let { id } = req.params;

        const listing = await Listing.findById(id);
        if (!listing) {
            const err = new Error("Listing not found");
            err.status = 404;
            return next(err);
        }

        const imageFilename = listing.image?.filename;

        await Listing.findByIdAndDelete(id);

        if (imageFilename && imageFilename !== "listingimage") {
            try {
                await cloudinary.uploader.destroy(imageFilename);
            } catch (cleanupErr) {
                console.error(`Failed to delete Cloudinary image after listing deletion: ${imageFilename}`, cleanupErr);
            }
        }

        res.redirect("/listings");
    } catch (err) {
        next(err);
    }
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
