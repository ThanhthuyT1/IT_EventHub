
const express = require("express");
const cors = require("cors");

const app = express();

// Import routes
const authRoutes = require("./routes/auth.routes");

const adminRoutes = require("./routes/admin/admin.routes");
const organizerManagementRoutes = require("./routes/admin/organizer-management.routes");
const studentManagementRoutes = require("./routes/admin/student-management.routes");
const eventManagementRoutes = require("./routes/admin/event-management.routes");
const categoryManagementRoutes = require("./routes/admin/category-management.routes");
const adminNotificationRoutes = require("./routes/admin/admin-notification.routes");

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

// API Admin
app.use("/api/admin", adminRoutes);
app.use("/api/admin/organizers", organizerManagementRoutes);
app.use("/api/admin/students", studentManagementRoutes);
app.use("/api/admin/events", eventManagementRoutes);
app.use("/api/admin/categories", categoryManagementRoutes);
app.use("/api/admin/notifications", adminNotificationRoutes);
module.exports = app;
