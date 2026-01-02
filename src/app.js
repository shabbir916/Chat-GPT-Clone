const express = require("express");
const cookieParser = require("cookie-parser");

// Routes
const authRoutes = require("./routes/auth.routes");
const chatRoutes = require("./routes/chat.routes");
const testRoutes = require("./routes/test.routes")

const app = express();


// Using Middlewares
app.use(express.json());
app.use(cookieParser());


// Using Routes
app.use("/api/auth",authRoutes);
app.use("/api/chat",chatRoutes);
app.use("/api/test", testRoutes);

module.exports = app;