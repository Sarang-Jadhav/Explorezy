const User = require("../models/user.js");
const Listing = require("../models/listing.js");
const bcrypt = require("bcryptjs");

const getSafeReturnTo = (req) => {
    const rawTarget = req.session ? req.session.returnTo : undefined;

    if (req.session) {
        delete req.session.returnTo;
    }

    if (
        typeof rawTarget === "string" &&
        rawTarget.startsWith("/") &&
        !rawTarget.startsWith("//")
    ) {
        return rawTarget;
    }

    return "/listings";
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const renderSignupForm = (req, res) => {
    res.render("users/signup.ejs");
};

const signup = async (req, res, next) => {
    try {
        const { username, email, password } = req.body || {};

        const cleanUsername = typeof username === "string" ? username.trim() : "";
        const cleanEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
        const rawPassword = typeof password === "string" ? password : "";

        if (!cleanUsername || !cleanEmail || !rawPassword || rawPassword.length === 0) {
            req.flash("error", "All fields are required.");
            return res.redirect("/signup");
        }

        if (!EMAIL_REGEX.test(cleanEmail)) {
            req.flash("error", "Please enter a valid email address.");
            return res.redirect("/signup");
        }

        if (rawPassword.trim().length === 0) {
            req.flash("error", "Password cannot be empty or only whitespace.");
            return res.redirect("/signup");
        }

        const existingUsername = await User.findOne({
            username: cleanUsername,
        }).collation({
            locale: "en",
            strength: 2,
        });
        if (existingUsername) {
            req.flash("error", "A user with that username already exists.");
            return res.redirect("/signup");
        }

        const existingEmail = await User.findOne({ email: cleanEmail });
        if (existingEmail) {
            req.flash("error", "An account with that email already exists.");
            return res.redirect("/signup");
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(rawPassword, salt);

        const newUser = new User({
            username: cleanUsername,
            email: cleanEmail,
            password: hashedPassword,
        });

        const registeredUser = await newUser.save();

        const redirectUrl = getSafeReturnTo(req);

        req.login(registeredUser, (err) => {
            if (err) {
                return next(err);
            }
            req.flash("success", "Welcome to Explorezy!");
            return res.redirect(redirectUrl);
        });
    } catch (err) {
        next(err);
    }
};

const renderLoginForm = (req, res) => {
    res.render("users/login.ejs");
};

const login = (req, res) => {
    const redirectUrl = getSafeReturnTo(req);
    req.flash("success", "Welcome back to Explorezy!");
    res.redirect(redirectUrl);
};

const logout = (req, res, next) => {
    req.logout((err) => {
        if (err) {
            return next(err);
        }
        req.flash("success", "You are logged out!");
        return res.redirect("/listings");
    });
};

const renderProfile = async (req, res, next) => {
    try {
        const user = req.user;
        const listings = await Listing.find({ owner: req.user._id }).sort({ _id: -1 });
        res.render("users/profile.ejs", { user, listings });
    } catch (err) {
        next(err);
    }
};

module.exports = {
    renderSignupForm,
    signup,
    renderLoginForm,
    login,
    logout,
    renderProfile,
};

