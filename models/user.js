const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const userSchema = new Schema(
    {
        username: {
            type: String,
            required: false,
            unique: true,
            sparse: true,
            trim: true,
        },

        email: {
            type: String,
            required: [true, "Email is required"],
            unique: true,
            trim: true,
            lowercase: true,
        },

        password: {
            type: String,
            required: false,
        },

        googleId: {
            type: String,
            unique: true,
            sparse: true,
            trim: true,
        },

        displayName: {
            type: String,
            trim: true,
        },

        avatar: {
            type: String,
            trim: true,
        },
    },
    {
        timestamps: true,
    }
);

const User = mongoose.model("User", userSchema);

module.exports = User;
