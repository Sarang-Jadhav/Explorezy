const cloudinary = require("cloudinary").v2;
const { CloudinaryStorage } = require("multer-storage-cloudinary");
const multer = require("multer");

// Required environment variables for Cloudinary
const REQUIRED_ENV_VARS = [
    "CLOUDINARY_CLOUD_NAME",
    "CLOUDINARY_API_KEY",
    "CLOUDINARY_API_SECRET"
];

// Validate that required credentials exist before configuring
const missingVars = REQUIRED_ENV_VARS.filter(
    (key) => !process.env[key] || process.env[key].trim() === ""
);

if (missingVars.length > 0) {
    throw new Error(
        `Cloudinary configuration failed: Missing required environment variable(s): ${missingVars.join(", ")}`
    );
}

// Configure Cloudinary SDK v2
cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
});

// Configure Cloudinary storage engine for Multer
const storage = new CloudinaryStorage({
    cloudinary: cloudinary,
    params: {
        folder: "explorezy_DEV",
        allowed_formats: ["jpg", "jpeg", "png", "webp"]
    }
});

// Allowed MIME types for uploaded image files
const ALLOWED_MIME_TYPES = [
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp"
];

// File filter to accept image files only and safely reject unsupported MIME types
const fileFilter = (req, file, cb) => {
    if (file && file.mimetype && ALLOWED_MIME_TYPES.includes(file.mimetype.toLowerCase())) {
        cb(null, true);
    } else {
        cb(new Error("Invalid file type. Only JPEG, PNG, and WebP images are allowed."), false);
    }
};

// Configure Multer upload middleware with 5 MB file size limit and image filter
const upload = multer({
    storage,
    limits: {
        fileSize: 5 * 1024 * 1024 // 5 MB
    },
    fileFilter
});

module.exports = {
    cloudinary,
    upload
};
