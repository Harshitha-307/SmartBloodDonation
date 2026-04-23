require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const publicDir = path.join(__dirname, "public");

app.use(express.json());
app.use(express.static(publicDir));

// Connect to MongoDB
const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI) {
  console.warn("WARNING: MONGODB_URI environment variable is not set. Database operations will fail.");
} else {
  mongoose.connect(MONGODB_URI)
    .then(() => console.log("Connected to MongoDB via Mongoose"))
    .catch((err) => console.error("MongoDB connection error:", err));
}

// Schemas & Models
const donorSchema = new mongoose.Schema({
  name: String,
  phone: String,
  email: String,
  bloodGroup: String,
  location: String,
  age: Number,
  weight: Number,
  lastDonationDate: String,
  healthCondition: String,
  registeredAt: { type: Date, default: Date.now },
  lastActive: { type: Date, default: Date.now }
});

const requestSchema = new mongoose.Schema({
  name: String,
  phone: String,
  bloodGroupNeeded: String,
  location: String,
  urgencyLevel: String,
  requestedAt: { type: Date, default: Date.now }
});

const Donor = mongoose.model("Donor", donorSchema);
const BloodRequest = mongoose.model("Request", requestSchema);

// Utility functions
function normalize(value) {
  return String(value || "").trim().toLowerCase();
}

function isNearby(locationA, locationB) {
  const a = normalize(locationA);
  const b = normalize(locationB);
  return a === b || a.includes(b) || b.includes(a);
}

function prioritizeDonors(donorsList, requestLocation = "") {
  const location = normalize(requestLocation);
  return donorsList.slice().sort((a, b) => {
    const aNearby = isNearby(a.location, location) ? 0 : 1;
    const bNearby = isNearby(b.location, location) ? 0 : 1;
    if (aNearby !== bNearby) {
      return aNearby - bNearby;
    }

    const aActive = new Date(a.lastActive).getTime() || 0;
    const bActive = new Date(b.lastActive).getTime() || 0;
    return bActive - aActive;
  });
}

app.post("/register-donor", async (req, res) => {
  try {
    const {
      name, phone, email, bloodGroup, location,
      age, weight, lastDonationDate, healthCondition
    } = req.body;

    if (!name || !phone || !email || !bloodGroup || !location || !age || !weight || !lastDonationDate || !healthCondition) {
      return res.status(400).json({ error: "Please complete all donor fields." });
    }

    const ageNum = Number(age);
    const weightNum = Number(weight);
    const donationDate = new Date(lastDonationDate);
    const diffDays = Math.floor((Date.now() - donationDate.getTime()) / (1000 * 60 * 60 * 24));

    if (!ageNum || ageNum < 18 || ageNum > 65) {
      return res.status(400).json({ error: "Age must be between 18 and 65." });
    }
    if (!weightNum || weightNum < 50) {
      return res.status(400).json({ error: "Weight must be at least 50 kg." });
    }
    if (Number.isNaN(donationDate.getTime()) || diffDays < 90) {
      return res.status(400).json({ error: "Last donation date must be at least 90 days ago." });
    }

    const illness = normalize(healthCondition);
    if (/(sick|ill|disease|unwell|yes)/i.test(illness) && illness !== "no" && illness !== "none" && illness !== "healthy" && illness !== "good") {
      return res.status(400).json({ error: "Not eligible to donate due to health condition." });
    }

    const newDonor = new Donor({
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim(),
      bloodGroup: bloodGroup.trim(),
      location: location.trim(),
      age: ageNum,
      weight: weightNum,
      lastDonationDate: donationDate.toISOString().split("T")[0],
      healthCondition: healthCondition.trim()
    });

    await newDonor.save();
    res.json({ message: "Donor registered successfully.", donor: newDonor });
  } catch (error) {
    console.error("Error registering donor:", error);
    res.status(500).json({ error: "Failed to register donor." });
  }
});

app.post("/request-blood", async (req, res) => {
  try {
    const { name, phone, bloodGroupNeeded, location, urgencyLevel } = req.body;

    if (!name || !phone || !bloodGroupNeeded || !location || !urgencyLevel) {
      return res.status(400).json({ error: "Please complete all request fields." });
    }

    const newRequest = new BloodRequest({
      name: name.trim(),
      phone: phone.trim(),
      bloodGroupNeeded: bloodGroupNeeded.trim(),
      location: location.trim(),
      urgencyLevel: urgencyLevel.trim()
    });

    await newRequest.save();

    const potentialDonors = await Donor.find({ bloodGroup: bloodGroupNeeded.trim() }).lean();
    
    const matchedDonors = potentialDonors.filter(donor => isNearby(donor.location, location));

    const sortedDonors = prioritizeDonors(matchedDonors, location);

    res.json({
      message: `Notification sent to ${sortedDonors.length} donors.`,
      matchedDonors: sortedDonors,
      request: newRequest
    });
  } catch (error) {
    console.error("Error requesting blood:", error);
    res.status(500).json({ error: "Failed to request blood." });
  }
});

app.get("/search-donors", async (req, res) => {
  try {
    const bloodGroupQuery = req.query.bloodGroup || "";
    const locationQuery = req.query.location || "";

    const filter = {};
    if (bloodGroupQuery) {
      filter.bloodGroup = bloodGroupQuery;
    }

    const potentialDonors = await Donor.find(filter).lean();

    const matched = potentialDonors.filter(donor => {
      return locationQuery ? isNearby(donor.location, locationQuery) : true;
    });

    res.json(prioritizeDonors(matched, locationQuery));
  } catch (error) {
    console.error("Error searching donors:", error);
    res.status(500).json({ error: "Failed to search donors." });
  }
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
