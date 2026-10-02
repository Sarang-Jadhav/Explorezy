require("dotenv").config();
const mongoose = require("mongoose");
const Listing = require("../models/listing.js");
const { data: seedListings } = require("./data.js");

function isValidPointGeometry(geometry) {
    if (!geometry) return false;
    if (geometry.type !== "Point") return false;
    if (!Array.isArray(geometry.coordinates) || geometry.coordinates.length !== 2) return false;

    const [lng, lat] = geometry.coordinates;
    return (
        Number.isFinite(lng) &&
        Number.isFinite(lat) &&
        lng >= -180 &&
        lng <= 180 &&
        lat >= -90 &&
        lat <= 90
    );
}

function findMatchingSeed(doc) {
    const docTitle = (doc.title || "").toLowerCase().trim();
    const docLocation = (doc.location || "").toLowerCase().trim();
    const docCountry = (doc.country || "").toLowerCase().trim();

    // 1. Exact match on title
    const exactTitleMatch = seedListings.find(
        (s) => (s.title || "").toLowerCase().trim() === docTitle
    );
    if (exactTitleMatch) return exactTitleMatch;

    // 2. Unambiguous match on location and country
    const locMatches = seedListings.filter(
        (s) =>
            (s.location || "").toLowerCase().trim() === docLocation &&
            (s.country || "").toLowerCase().trim() === docCountry
    );
    if (locMatches.length === 1) {
        return locMatches[0];
    }

    return null;
}

async function migrateCoordinates() {
    const mongoUrl = process.env.MONGODB_URI;
    if (!mongoUrl) {
        console.error("MONGODB_URI is not defined in environment");
        process.exit(1);
    }

    const shouldDisconnect = mongoose.connection.readyState !== 1;
    if (shouldDisconnect) {
        await mongoose.connect(mongoUrl);
        console.log("Connected to MongoDB for coordinate migration");
    }

    const allListings = await Listing.find({});
    let updatedCount = 0;
    let alreadyValidCount = 0;
    let skippedCount = 0;
    let unmatchedCount = 0;

    for (const listing of allListings) {
        if (isValidPointGeometry(listing.geometry)) {
            alreadyValidCount++;
            continue;
        }

        const matchedSeed = findMatchingSeed(listing);
        if (matchedSeed && isValidPointGeometry(matchedSeed.geometry)) {
            await Listing.findByIdAndUpdate(
                listing._id,
                { $set: { geometry: matchedSeed.geometry } },
                { runValidators: true }
            );
            updatedCount++;
        } else {
            unmatchedCount++;
            console.log(
                `Unmatched (left unchanged): "${listing.title}" | "${listing.location}" | "${listing.country}"`
            );
        }
    }

    console.log("\n=== Migration Summary ===");
    console.log(`Total listings examined: ${allListings.length}`);
    console.log(`Updated:                 ${updatedCount}`);
    console.log(`Already valid:           ${alreadyValidCount}`);
    console.log(`Skipped:                 ${skippedCount}`);
    console.log(`Failed/Unmatched:        ${unmatchedCount}`);

    if (shouldDisconnect) {
        await mongoose.disconnect();
        console.log("Disconnected from MongoDB. Migration completed successfully.");
    }
}

if (require.main === module) {
    migrateCoordinates().catch((err) => {
        console.error("Migration failed:", err);
        process.exit(1);
    });
}

module.exports = { migrateCoordinates, isValidPointGeometry, findMatchingSeed };
