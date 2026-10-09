require("dotenv").config();
const express = require("express");
const app = express();

// Express Trust Proxy Configuration (Phase 9F-3A)
// In local development, proxy trust is disabled by default to prevent IP spoofing.
// In production behind a reverse proxy (e.g., Render, Nginx, AWS ALB), set TRUST_PROXY.
if (process.env.TRUST_PROXY) {
    const tp = process.env.TRUST_PROXY.trim().toLowerCase();
    if (tp === "true") {
        app.set("trust proxy", true);
    } else if (tp === "false") {
        app.set("trust proxy", false);
    } else if (!isNaN(Number(tp))) {
        app.set("trust proxy", Number(tp));
    } else {
        app.set("trust proxy", process.env.TRUST_PROXY.trim());
    }
}
const helmet = require("helmet");
const mongoose = require("mongoose");
const listingRouter = require("./routes/listing.js");
const userRouter = require("./routes/user.js");
const reviewRouter = require("./routes/review.js");
const path = require("path");
const methodOverride = require("method-override");
const ejsMate = require("ejs-mate");
const session = require("express-session");
const flash = require("connect-flash");
const connectMongo = require("connect-mongo");
const MongoStore = connectMongo.create ? connectMongo : (connectMongo.MongoStore || connectMongo.default);
const passport = require("passport");
const configurePassport = require("./config/passport.js");
const { generateToken } = require("./middleware/csrf.js");

const isProduction = process.env.NODE_ENV === "production";

// HTTP Security Headers (Phase 9F-2A)
app.use(
    helmet({
        contentSecurityPolicy: {
            directives: {
                defaultSrc: ["'self'"],
                scriptSrc: [
                    "'self'",
                    "'unsafe-inline'",
                    "https://cdn.jsdelivr.net",
                    "https://unpkg.com"
                ],
                styleSrc: [
                    "'self'",
                    "'unsafe-inline'",
                    "https://cdn.jsdelivr.net",
                    "https://cdnjs.cloudflare.com",
                    "https://fonts.googleapis.com",
                    "https://unpkg.com"
                ],
                fontSrc: [
                    "'self'",
                    "https://fonts.gstatic.com",
                    "https://cdnjs.cloudflare.com",
                    "data:"
                ],
                imgSrc: [
                    "'self'",
                    "data:",
                    "https://res.cloudinary.com",
                    "https://images.unsplash.com",
                    "https://*.tile.openstreetmap.org",
                    "https://unpkg.com"
                ],
                connectSrc: ["'self'"],
                objectSrc: ["'none'"],
                baseUri: ["'self'"],
                formAction: ["'self'"],
                frameAncestors: ["'self'"],
                ...(isProduction ? { upgradeInsecureRequests: [] } : { upgradeInsecureRequests: null })
            }
        },
        strictTransportSecurity: isProduction
            ? {
                  maxAge: 31536000,
                  includeSubDomains: true
              }
            : false,
        xContentTypeOptions: true,
        xFrameOptions: { action: "sameorigin" },
        referrerPolicy: { policy: "strict-origin-when-cross-origin" }
    })
);

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(express.urlencoded({ extended: true }));
app.use(methodOverride("_method"));
app.engine('ejs', ejsMate);
app.use(express.static(path.join(__dirname, "/public")));

const MONGO_URL = process.env.MONGODB_URI;

const store = MongoStore.create({
    mongoUrl: MONGO_URL,
    crypto: {
        secret: process.env.SESSION_SECRET,
    },
    touchAfter: 24 * 3600,
});

store.on("error", (err) => {
    console.log("ERROR in MONGO SESSION STORE", err);
});

const sessionOptions = {
    store,
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: "lax",
        maxAge: 1000 * 60 * 60 * 24 * 7, // 7 days (Phase 9F-3A)
        secure: process.env.NODE_ENV === "production",
    },
};

app.use(session(sessionOptions));
app.use(flash());

app.use(passport.initialize());
app.use(passport.session());
configurePassport(passport);

app.use((req, res, next) => {
    res.locals.success = req.flash("success");
    res.locals.error = req.flash("error");
    res.locals.currentUser = req.user;
    if (req.session) {
        const token = generateToken(req);
        res.locals.csrfToken = token;
        res.setHeader("X-CSRF-Token", token);
    } else {
        res.locals.csrfToken = "";
    }
    next();
});


app.get("/", (req, res) => {
    res.send("Hi, I am root");
});

app.use("/", userRouter);
app.use("/listings", listingRouter);
app.use("/listings/:id/reviews", reviewRouter);

// 404 handler for undefined routes
app.use((req, res, next) => {
    const err = new Error(`Page Not Found: ${req.method} ${req.originalUrl}`);
    err.status = 404;
    next(err);
});

// Centralized error handling middleware
app.use((err, req, res, next) => {
    console.error(err);
    let status = err.status || 500;
    let message = "Something went wrong";

    if (err.name === "CastError") {
        status = 404;
        message = "Listing not found";
    } else if (err.name === "ValidationError") {
        status = 400;
        message = "Validation failed: " + Object.values(err.errors || {}).map(e => e.message).join(", ");
    } else if (status === 404) {
        message = err.message || "Page Not Found";
    } else if (err.code === "EBADCSRFTOKEN" || status === 403) {
        status = 403;
        message = "Forbidden: Invalid or missing CSRF token";
    }

    const safeMessage = String(message)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");

    res.status(status).send(`
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Error ${status} - Explorezy</title>
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/css/bootstrap.min.css" rel="stylesheet">
    <link rel="stylesheet" href="/css/style.css">
</head>
<body>
    <div class="container mt-5">
        <div class="row">
            <div class="col-8 offset-2 text-center">
                <h1 class="display-4 text-danger">${status}</h1>
                <p class="lead">${safeMessage}</p>
                <a href="/listings" class="btn btn-dark mt-3">Back to All Listings</a>
            </div>
        </div>
    </div>
</body>
</html>
    `);
});

const PORT = process.env.PORT || 8080;

async function main() {
    await mongoose.connect(MONGO_URL);
}

main()
    .then(() => {
        console.log("Connected to DB");
        app.listen(PORT, () => {
            console.log(`server is listning to port ${PORT}`);
        });
    })
    .catch((err) => {
        console.error(
            "Database connection failed:",
            err && err.message
                ? err.message.replace(/mongodb(\+srv)?:\/\/[^@\s]+@/g, "mongodb$1://[REDACTED]@")
                : "Unknown database error"
        );
        process.exit(1);
    });