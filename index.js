const express = require("express");
const cors = require("cors");
const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");
require("dotenv").config();

const app = express();
const port = process.env.PORT || 5000;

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

async function run() {
  try {
    await client.connect();
    const db = client.db("smart_deals");
    const productsCollection = db.collection("products");

    // ✅ GET: Fetch all products
    app.get("/products", async (req, res) => {
      try {
        const products = await productsCollection.find().toArray();
        res.send(products);
      } catch (error) {
        console.error("❌ Error fetching products:", error);
        res.status(500).send({ message: "Failed to fetch products", error });
      }
    });

    // ✅ POST: Add new product
    app.post("/products", async (req, res) => {
      try {
        const newProduct = req.body;
        const result = await productsCollection.insertOne(newProduct);
        res.send(result);
      } catch (error) {
        console.error("❌ Error adding product:", error);
        res.status(500).send({ message: "Failed to add product", error });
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

    // ✅ PATCH: Update product by ID
    app.patch("/products/:id", async (req, res) => {
      try {
        const id = req.params.id;
        if (!ObjectId.isValid(id)) {
          return res
            .status(400)
            .send({ success: false, message: "Invalid product ID" });
        }

        const { name, price } = req.body;
        if (!name && !price) {
          return res
            .status(400)
            .send({ success: false, message: "No fields to update" });
        }

        const updateDoc = {
          $set: {},
        };
        if (name) updateDoc.$set.name = name;
        if (price) updateDoc.$set.price = price;

        const result = await productsCollection.updateOne(
          { _id: new ObjectId(id) },
          updateDoc
        );

        if (result.modifiedCount === 1) {
          res.send({ success: true, message: "Product updated successfully" });
        } else {
          res
            .status(404)
            .send({
              success: false,
              message: "Product not found or not updated",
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
    console.error("❌ MongoDB connection error:", err);
  }
}

run().catch(console.dir);

// Start Server
app.listen(port, () => {
  console.log(`🚀 Server is running on port ${port}`);
});
