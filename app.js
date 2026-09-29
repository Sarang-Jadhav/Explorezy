require("dotenv").config();
const express = require("express");
const app = express();
const mongoose = require("mongoose");
const Listing = require("./models/listing.js");
const path = require("path");
const methodOverride = require("method-override");
const ejsMate = require("ejs-mate");

app.set("view engine","ejs");
app.set("views",path.join(__dirname,"views"));
app.use(express.urlencoded({extended:true}));
app.use(methodOverride("_method"));
app.engine('ejs',ejsMate);
app.use(express.static(path.join(__dirname,"/public")));

const MONGO_URL = process.env.MONGODB_URI;

main().then(()=>{
    console.log("Connected to DB");
}).catch(err =>{
    console.log(err);
});
async function main() {
    await mongoose.connect(MONGO_URL);
}

app.get("/",(req,res)=>{
    res.send("Hi, I am root");
});

//Index route
app.get("/listings",async (req,res) =>{
    const allListings = await Listing.find({});
    res.render("listings/index.ejs",{allListings});
});

//New route
app.get("/listings/new", (req,res)=>{
    res.render("listings/new.ejs");
})

//Show route
app.get("/listings/:id",async(req,res,next)=>{
    let {id} = req.params;
    const listing = await Listing.findById(id);
    if (!listing) {
        const err = new Error("Listing not found");
        err.status = 404;
        return next(err);
    }
    res.render("listings/show.ejs",{listing});
})

//Create route 
app.post("/listings", async(req,res,next)=>{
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
        }
    });
    await newListing.save();
    res.redirect("/listings");
})

//Edit route
app.get("/listings/:id/edit", async(req,res,next)=>{
    let {id} = req.params;
    const listing = await Listing.findById(id);
    if (!listing) {
        const err = new Error("Listing not found");
        err.status = 404;
        return next(err);
    }
    res.render("listings/edit.ejs",{listing});
})

//Upadte route
app.put("/listings/:id", async (req, res, next) => {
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
});

//Delete route
app.delete("/listings/:id", async(req,res,next)=>{
    let {id} = req.params;
    let deletedListing = await Listing.findByIdAndDelete(id);
    if (!deletedListing) {
        const err = new Error("Listing not found");
        err.status = 404;
        return next(err);
    }
    console.log(deletedListing);
    res.redirect("/listings");
})

// app.get("/testlisting",async(req,res) =>{
//     let sampleListing = new Listing({
//         title: "My New Villa",
//         description: "By the beach",
//         price: 1200,
//         location: "Calangute, Goa",
//         country: "India",
//     });

//     await sampleListing.save();
//     console.log("Sample was saved");
//     res.send("Successful Testing");
// });

// 404 handler for undefined routes
app.use((req, res, next) => {
    const err = new Error("Page Not Found");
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

const PORT = process.env.PORT;

app.listen(PORT,()=>{
    console.log(`server is listning to port ${PORT}`);
});