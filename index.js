// FILE: index.js
const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const { MongoClient, ObjectId } = require("mongodb");

dotenv.config();

const app = express();
const port = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// MongoDB connection
const uri = process.env.MONGO_URI || "mongodb://localhost:27017";
const client = new MongoClient(uri);

async function run() {
  try {
    await client.connect();
    console.log("MongoDB connected");

    const db = client.db("eventdb");
    const eventsCollection = db.collection("events");
    const bookingsCollection = db.collection("bookings");
    // const usersCollection = db.collection("users");

    // Basic Routes
    app.get("/", (req, res) => {
      res.send("Event Management API running");
    });

    // GET /api/events?q=searchTerm
    app.get("/api/events", async (req, res) => {
      try {
        const q = req.query.q;
        let filter = {};

        if (q) {
          const regex = new RegExp(q, "i"); // case-insensitive search
          filter = {
            $or: [{ title: { $regex: regex } }, { category: { $regex: regex } }],
          };
        }

        const events = await eventsCollection.find(filter).toArray();
        res.json(events);
      } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Server error" });
      }
    });

    // GET /api/events/:id
    app.get("/api/events/:id", async (req, res) => {
      try {
        const event = await eventsCollection.findOne({ _id: new ObjectId(req.params.id) });
        if (!event) return res.status(404).json({ message: "Event not found" });
        res.json(event);
      } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Server error" });
      }
    });

    // POST /api/events (admin only)
    app.post("/api/events", async (req, res) => {
      try {
        const { title, date, location, category, description, seats, image, fee } = req.body;

        // basic validation
        if (!title || !date || !location || !category || !description || !seats) {
          return res.status(400).json({ message: "All fields are required" });
        }

        const newEvent = {
          title,
          date,
          location,
          category,
          description,
          seats: parseInt(seats, 10),
          fee,
          image: image || null,
          createdAt: new Date(),
        };

        const result = await eventsCollection.insertOne(newEvent);

        res.status(201).json({
          message: "Event created successfully",
          eventId: result.insertedId,
          event: newEvent,
        });
      } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Server error" });
      }
    });

    // POST /api/bookings
    app.post("/api/bookings", async (req, res) => {
      try {
        const newBooking = req.body;
        if (!newBooking.eventId || !newBooking.name || !newBooking.tickets) {
          return res.status(400).json({ message: "Missing required fields" });
        }
        const result = await db.collection("bookings").insertOne(newBooking);
        res.status(201).json({ ...newBooking, _id: result.insertedId });
      } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Server error" });
      }
    });

    // DELETE /api/bookings/:id
    app.delete("/api/bookings/:id", async (req, res) => {
      try {
        const { id } = req.params;
        const result = await bookingsCollection.deleteOne({ _id: new ObjectId(id) });

        if (result.deletedCount === 0) {
          return res.status(404).json({ message: "Booking not found" });
        }

        res.json({ message: "Booking cancelled successfully" });
      } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Server error" });
      }
    });

    // Get all bookings (optionally filter by email)
    app.get("/api/bookings", async (req, res) => {
      try {
        const { email } = req.query; // ?email=user@example.com
        let query = {};

        if (email) {
          query = { email: email }; // filter by email if provided
        }

        const bookings = await bookingsCollection.find(query).toArray();
        res.json(bookings);
      } catch (error) {
        console.error("Error fetching bookings:", error);
        res.status(500).json({ message: "Server error" });
      }
    });

    // -----------------------
    // POST /api/reviews
    // POST /api/reviews
    app.post("/api/reviews", async (req, res) => {
      try {
        const { bookingId, eventId, name, rating, comment } = req.body;

        if (!bookingId || !eventId || !name || !rating || !comment) {
          return res.status(400).json({ message: "All fields are required" });
        }

        const review = {
          bookingId: new ObjectId(bookingId),
          eventId: new ObjectId(eventId),
          name,
          rating: parseInt(rating, 10),
          comment,
          createdAt: new Date(),
        };

        const result = await db.collection("reviews").insertOne(review);

        res.status(201).json({ message: "Review added", reviewId: result.insertedId });
      } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Server error" });
      }
    });

    // GET /api/reviews          -> fetch all reviews
    app.get("/api/reviews", async (req, res) => {
      try {
        const reviews = await db.collection("reviews").find().sort({ createdAt: -1 }).toArray();
        res.json(reviews);
      } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Server error" });
      }
    });

    app.listen(port, () => {
      console.log(`Server running on port ${port}`);
    });
  } catch (err) {
    console.error(err);
  }
}

run().catch(console.dir);
