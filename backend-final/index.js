require("dotenv").config();
const express = require("express");
const cors = require("cors");
const connectDB = require("./Config/Db");

const app = express();

connectDB();
app.use(cors());
app.use(express.json());

app.use("/api/superadmin", require("./src/Routes/superAdminRoute"));
app.use("/api/admin", require("./src/Routes/adminRoute"));
app.use("/api/mr", require("./src/Routes/mrRoute"));

// global error handler (Express 5 forwards async errors here automatically)
app.use((err, req, res, next) => {
  if (err.code === 11000)
    return res.status(409).json({ message: "Already exists", fields: err.keyValue });
  if (err.name === "ValidationError")
    return res.status(400).json({ message: err.message });
  if (err.name === "CastError")
    return res.status(400).json({ message: "Invalid id" });
  console.error(err);
  res.status(500).json({ message: "Server error" });
});

app.listen(8002, () => console.log("Server is running on port 8002"));