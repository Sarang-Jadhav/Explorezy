/**
 * utils/geocode.js
 * Server-side geocoding utility using OpenStreetMap Nominatim.
 */

const NOMINATIM_BASE_URL = "https://nominatim.openstreetmap.org/search";
const DEFAULT_USER_AGENT = "Explorezy-Student-Project/1.0";
const REQUEST_TIMEOUT_MS = 3500;
const MIN_REQUEST_INTERVAL_MS = 1000;

// Module-level in-process rate limiting gate ensuring >= 1000ms spacing between outbound requests
let lastRequestTime = 0;
let rateLimitGate = Promise.resolve();

/**
 * Ensures at least MIN_REQUEST_INTERVAL_MS has elapsed since the last outbound request.
 */
async function waitForRateLimit() {
    const minInterval = process.env.GEOCODER_RATE_LIMIT_MS !== undefined
        ? Number(process.env.GEOCODER_RATE_LIMIT_MS)
        : MIN_REQUEST_INTERVAL_MS;

    if (minInterval <= 0) {
        lastRequestTime = Date.now();
        return;
    }

    const nextGate = rateLimitGate.then(async () => {
        const now = Date.now();
        const elapsed = now - lastRequestTime;
        if (elapsed < minInterval) {
            await new Promise((resolve) => setTimeout(resolve, minInterval - elapsed));
        }
        lastRequestTime = Date.now();
    });

    rateLimitGate = nextGate.catch(() => {});
    await nextGate;
}

/**
 * Checks if a Nominatim result matches the requested country.
 * Conservative, deterministic check against address.country, address.country_code, or display_name.
 */
function isCountryMatch(item, requestedCountry) {
    if (!item || typeof item !== "object") return false;
    const req = requestedCountry.trim().toLowerCase();
    if (!req) return false;

    const aliases = {
        "usa": "united states",
        "us": "united states",
        "uk": "united kingdom",
        "uae": "united arab emirates"
    };
    const normalizedReq = aliases[req] || req;

    const address = item.address;
    if (address && typeof address === "object") {
        if (typeof address.country === "string") {
            const countryName = address.country.trim().toLowerCase();
            const normalizedCountryName = aliases[countryName] || countryName;
            if (
                countryName === req ||
                normalizedCountryName === normalizedReq ||
                countryName.includes(req) ||
                req.includes(countryName) ||
                normalizedCountryName.includes(normalizedReq) ||
                normalizedReq.includes(normalizedCountryName)
            ) {
                return true;
            }
        }
        if (typeof address.country_code === "string") {
            const countryCode = address.country_code.trim().toLowerCase();
            if (countryCode === req || (req === "usa" && countryCode === "us")) {
                return true;
            }
        }
    }

    if (typeof item.display_name === "string") {
        const segments = item.display_name.split(",").map((s) => s.trim().toLowerCase());
        if (
            segments.some((seg) => {
                const normalizedSeg = aliases[seg] || seg;
                return seg === req || normalizedSeg === normalizedReq;
            })
        ) {
            return true;
        }
    }

    return false;
}

/**
 * Validates and extracts coordinates from a candidate item.
 * Returns GeoJSON Point or null if invalid/out-of-bounds/non-numeric.
 */
function extractPointGeometry(item) {
    if (!item || typeof item !== "object") return null;

    if (item.lat === undefined || item.lat === null || item.lon === undefined || item.lon === null) {
        return null;
    }

    const lat = Number(item.lat);
    const lon = Number(item.lon);

    if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lon) ||
        lat < -90 ||
        lat > 90 ||
        lon < -180 ||
        lon > 180
    ) {
        return null;
    }

    // GeoJSON Point format: [longitude, latitude]
    return {
        type: "Point",
        coordinates: [lon, lat]
    };
}

/**
 * Geocodes a listing location and country using OpenStreetMap Nominatim.
 *
 * @param {string} location
 * @param {string} country
 * @returns {Promise<{ type: "Point", coordinates: [number, number] } | null>}
 */
async function geocodeListing(location, country) {
    if (!location || !country || typeof location !== "string" || typeof country !== "string") {
        return null;
    }

    const trimmedLocation = location.trim();
    const trimmedCountry = country.trim();

    if (!trimmedLocation || !trimmedCountry) {
        return null;
    }

    const userAgent = process.env.GEOCODER_USER_AGENT || DEFAULT_USER_AGENT;
    const query = `${trimmedLocation}, ${trimmedCountry}`;

    // Construct URL with URLSearchParams
    const url = new URL(NOMINATIM_BASE_URL);
    url.searchParams.set("q", query);
    url.searchParams.set("format", "json");
    url.searchParams.set("limit", "5");
    url.searchParams.set("addressdetails", "1");

    // Enforce in-process rate limiting
    await waitForRateLimit();

    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
        controller.abort();
    }, REQUEST_TIMEOUT_MS);

    let response;
    try {
        response = await fetch(url.toString(), {
            method: "GET",
            headers: {
                "User-Agent": userAgent,
                "Accept": "application/json"
            },
            signal: controller.signal
        });
    } catch (err) {
        if (err.name === "AbortError") {
            console.warn(`Geocoding timed out after ${REQUEST_TIMEOUT_MS}ms for "${query}"`);
        } else {
            console.warn(`Geocoding network error for "${query}": ${err.message}`);
        }
        return null;
    } finally {
        clearTimeout(timeoutId);
    }

    if (!response.ok) {
        console.warn(`Geocoding failed for "${query}": HTTP ${response.status}`);
        return null;
    }

    let data;
    try {
        data = await response.json();
    } catch (err) {
        console.warn(`Geocoding JSON parse error for "${query}": ${err.message}`);
        return null;
    }

    if (!Array.isArray(data) || data.length === 0) {
        return null;
    }

    // Conservative check: Find the first candidate whose country matches the requested country
    const candidate = data.find((item) => isCountryMatch(item, trimmedCountry));
    if (!candidate) {
        return null;
    }

    return extractPointGeometry(candidate);
}

module.exports = {
    geocodeListing
};
