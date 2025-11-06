const express = require("express");
const cors = require("cors");
const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");
require("dotenv").config(); // ✅ এই লাইনটা যেন সবার উপরে থাকে

const app = express();
const port = process.env.PORT || 5000;
const bcrypt = require('bcrypt');
const saltRounds = 10; 

// Middleware
app.use(cors());
app.use(express.json());

// ✅ MongoDB Connection URI
const uri = `mongodb+srv://${process.env.USER_NAME}:${process.env.PASSWORD}@cluster0.iwse9lb.mongodb.net/smart_deals?retryWrites=true&w=majority&ssl=true&appName=Cluster0`;

// ✅ Mongo Client Setup
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

// Default Route
app.get("/", (req, res) => {
  res.send("Smart Deals is running.......");
});


const verifyFireBaseToken = async (req, res, next) =>{
    
    const authorization = req.headers.authorization;
    if(!authorization){
        return res.status(401).send({message: 'unauthorized access'})
    }
    const token = authorization.split(' ')[1];
    if(!token){
        return res.status(401).send({message: 'unauthorized access'})
    }

    // verify token
    try{
        const decoded = await admin.auth().verifyIdToken(token);
        console.log('after decode token', decoded);
        req.token_email = decoded.email;
        next();
    }
    catch{
        return res.status(401).send({message: 'unauthorized access'})
    }

    
}   



async function run() {
  try {
    await client.connect();
  
    const db = client.db("smart_deals");
    const productsCollection = db.collection("products");
    const bidsCollection = db.collection("bids");
    const usersCollection = db.collection("user");

    // ✅ GET: Fetch all bids
    app.get("/bids", async (req, res) => {
      try {
        const result = await bidsCollection.find().toArray();
        res.send(result);
      } catch (error) {
        console.error("❌ Error fetching bids:", error);
        res.status(500).send({ message: "Failed to fetch bids", error });
      }
    });




    app.post("/sync-user", async (req, res) => {
      try {
        const { uid, email, displayName, photoURL } = req.body;

        if (!email) {
          return res.status(400).send({ message: "Email is required." });
        }
        if (!uid) {
          return res.status(400).send({ message: "User ID (uid) is required." });
        }

        const query = { email: email }; 
        const updateDoc = {
          $set: {
            uid: uid, 
            name: displayName,
            email: email,
            photoURL: photoURL,
            lastLogin: new Date(), 
          },
        };
        const options = { upsert: true }; 
        const result = await usersCollection.updateOne(query, updateDoc, options);

        if (result.upsertedCount > 0) {
          res.status(201).send({ success: true, message: "New user" });
        } else {
          res.status(200).send({ success: true, message: "Available user sync" });
        }

      } catch (error) {
        console.error("❌ Error syncing user:", error);
        res.status(500).send({ message: "Failed to sync user", error });
      }
    });


    // ✅ POST: Add new product
    app.post("/products", async (req, res) => {
      try {
        const newProduct = req.body;

        // ✅ Add timestamp
        newProduct.created_at = new Date();

        const result = await productsCollection.insertOne(newProduct);
        res.send(result);
      } catch (error) {
        console.error("❌ Error adding product:", error);
        res.status(500).send({ message: "Failed to add product", error });
      }
    });

    // ✅ GET: Fetch all products (optionally by email)
    app.get("/products", async (req, res) => {
      try {
        let query = {}; // Default: empty query, gets all products

        if (req.query.email) {
          query = { "seller.email": req.query.email };
        }
        const result = await productsCollection.find(query).toArray();
        res.send(result);
      } catch (error) {
        console.error("❌ Error fetching products:", error);
        res.status(500).send({ message: "Failed to fetch products", error });
      }
    });

    // ✅ GET: Fetch a SINGLE product by ID
    app.get("/products/:id", async (req, res) => {
      try {
        const id = req.params.id;

       
        const query = { _id: id }; 

        const result = await productsCollection.findOne(query);

        if (result) {
          res.send(result);
        } else {
          res
            .status(404)
            .send({ success: false, message: "Product not found" });
        }
      } catch (error) {
        console.error("❌ Error fetching single product:", error);
        res
          .status(500)
          .send({ message: "Failed to fetch product", error });
      }
    });
    // ✅ GET: Latest 6 products (sorted by created_at)
    app.get("/latest-products", async (req, res) => {
      try {
        const cursor = productsCollection
          .find()
          .sort({ created_at: -1 }) 
          .limit(6);
        const result = await cursor.toArray();
        res.send(result);
      } catch (error) {
        console.error("❌ Error fetching latest products:", error);
        res
          .status(500)
          .send({ message: "Failed to fetch latest products", error });
      }
    });

    // ✅ DELETE: Delete product by ID
    app.delete("/products/:id", async (req, res) => {
      try {
        const id = req.params.id;
        if (!ObjectId.isValid(id)) {
          return res
            .status(400)
            .send({ success: false, message: "Invalid product ID" });
        }

        const result = await productsCollection.deleteOne({
          _id: new ObjectId(id),
        });

        if (result.deletedCount === 1) {
          res.send({ success: true, message: "Product deleted successfully" });
        } else {
          res
            .status(404)
            .send({ success: false, message: "Product not found" });
        }
      } catch (error) {
        console.error("❌ Error deleting product:", error);
        res.status(500).send({ message: "Failed to delete product", error });
      }
    });

    // ✅ PATCH: Update product by ID (একটু উন্নত করা)
    app.patch("/products/:id", async (req, res) => {
      try {
        const id = req.params.id;
        if (!ObjectId.isValid(id)) {
          return res
            .status(400)
            .send({ success: false, message: "Invalid product ID" });
        }

        const updates = req.body;
       
        delete updates._id; 

        if (!Object.keys(updates).length) {
          return res
            .status(400)
            .send({ success: false, message: "No fields to update" });
        }

        const updateDoc = { $set: updates };

        const result = await productsCollection.updateOne(
          { _id: new ObjectId(id) },
          updateDoc
        );

        if (result.modifiedCount === 1) {
          res.send({ success: true, message: "Product updated successfully" });
        } else if (result.matchedCount === 1 && result.modifiedCount === 0) {
           res.send({ success: true, message: "No changes detected." });
        }
        else {
          res.status(404).send({
            success: false,
            message: "Product not found",
          });
        }
      } catch (error) {
        console.error("❌ Error updating product:", error);
        res.status(500).send({ message: "Failed to update product", error });
      }
    });

    // ✅ MongoDB Connection Test
    await client.db("admin").command({ ping: 1 });
    console.log("✅ Successfully connected to MongoDB!");

  } catch (err) {
    // ডাটাবেস কানেক্ট না হলে এই এরর দেখাবে
    console.error("❌ MongoDB connection error:", err);
    // process.exit(1); // আপনি চাইলে এখানে সার্ভার বন্ধও করে দিতে পারেন
  }
}

// ✅ run() ফাংশনটিকে কল করা হচ্ছে
run().catch(console.dir);

// ✅✅✅ সার্ভার চালু করার সঠিক জায়গা ✅✅✅
// এই কোড ডাটাবেস কানেকশনের ওপর নির্ভরশীল নয়।
// সার্ভার চালু হবেই।
app.listen(port, () => {
  console.log(`🚀 Server is running on port ${port}`);
});