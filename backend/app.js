
const express = require("express");
const cors = require("cors");

const app = express();

// Import routes
const authRoutes = require("./routes/auth.routes");

// Middleware
app.use(cors({
    origin: "http://localhost:5173",
    credentials: true
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// API kiểm tra Backend
app.get("/", (req, res) => {
    res.json({
        success: true,
        message: "IT EventHub - EPU Backend is running!"
    });
});

// API kiểm tra trạng thái server
app.get("/api/health", (req, res) => {
    res.json({
        success: true,
        message: "Backend hoạt động bình thường."
    });
});

// API xác thực
app.use("/api/auth", authRoutes);

module.exports = app;
