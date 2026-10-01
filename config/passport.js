const LocalStrategy = require("passport-local").Strategy;
const bcrypt = require("bcryptjs");
const User = require("../models/user.js");

module.exports = function configurePassport(passport) {
    passport.use(
        new LocalStrategy(
            {
                usernameField: "username",
                passwordField: "password",
            },
            async (username, password, done) => {
                try {
                    const cleanUsername = typeof username === "string" ? username.trim() : "";
                    const user = await User.findOne({
                        username: cleanUsername,
                    }).collation({
                        locale: "en",
                        strength: 2,
                    });

                    if (!user) {
                        return done(null, false, {
                            message: "Invalid username or password",
                        });
                    }

                    if (!user.password) {
                        return done(null, false, {
                            message: "Invalid username or password",
                        });
                    }

                    const isMatch = await bcrypt.compare(password, user.password);
                    if (!isMatch) {
                        return done(null, false, {
                            message: "Invalid username or password",
                        });
                    }

                    return done(null, user);
                } catch (err) {
                    return done(err);
                }
            }
        )
    );

    passport.serializeUser((user, done) => {
        done(null, user._id);
    });

    passport.deserializeUser(async (id, done) => {
        try {
            const user = await User.findById(id).select("-password");

            if (!user) {
                return done(null, false);
            }

            done(null, user);
        } catch (err) {
            done(err);
        }
    });
};
