const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const listingSchema = new Schema({
    title: {
        type: String,
        required: true,
        trim: true,
    },
    description: {
        type: String,
        required: true,
        trim: true,
    },
    image: {
        filename: String,
        url: String,
    },
    price: {
        type: Number,
        required: true,
        min: [0, "Price must be a positive number"],
    },
    location: {
        type: String,
        required: true,
        trim: true,
    },
    country: {
        type: String,
        required: true,
        trim: true,
    },
    owner: {
        type: Schema.Types.ObjectId,
        ref: "User",
    },
    geometry: {
        type: {
            type: String,
            enum: ["Point"],
            default: "Point"
        },
        coordinates: {
            type: [Number],
            default: undefined,
            required: false,
            validate: {
                validator: function(value) {
                    if (!value) return true;
                    if (!Array.isArray(value) || value.length !== 2) {
                        return false;
                    }

                    const [lng, lat] = value;

                    return (
                        Number.isFinite(lng) &&
                        Number.isFinite(lat) &&
                        lng >= -180 &&
                        lng <= 180 &&
                        lat >= -90 &&
                        lat <= 90
                    );
                },
                message: "Coordinates must be [longitude, latitude] with valid geographic ranges."
            }
        }
    }
});

const Listing = mongoose.model("Listing", listingSchema);
module.exports = Listing;