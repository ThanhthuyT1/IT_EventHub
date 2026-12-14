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
const studentImportRoutes = require("./routes/admin/student-import.routes");
const organizerDashboardRoutes = require("./routes/organizer/organizer-dashboard.routes");
const organizerNotificationRoutes = require("./routes/organizer/organizer-notification.routes");
const organizerStudentRoutes = require("./routes/organizer/organizer-student.routes");
const organizerEventRoutes = require("./routes/organizer/organizer-event.routes");
const organizerTicketRoutes = require("./routes/organizer/organizer-ticket.routes");
const studentRoutes = require("./routes/student/student.routes");
const studentProfileRoutes = require("./routes/student/student-profile.routes");
const studentEventRoutes = require("./routes/student/student-event.routes");
const studentNotificationRoutes = require("./routes/student/student-notification.routes");
const studentTicketRoutes = require("./routes/student/student-ticket.routes");
const cloudinaryRoutes = require("./routes/cloudinary.routes");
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
app.use("/api/organizer/events", organizerEventRoutes);
app.use("/api/cloudinary", cloudinaryRoutes);

// API Admin
app.use("/api/admin", adminRoutes);
app.use("/api/admin/organizers", organizerManagementRoutes);
app.use("/api/admin/students", studentManagementRoutes);
app.use("/api/admin/students/import", studentImportRoutes);
app.use("/api/admin/events", eventManagementRoutes);
app.use("/api/admin/categories", categoryManagementRoutes);
app.use("/api/admin/notifications", adminNotificationRoutes);
app.use("/api/organizer", organizerDashboardRoutes);
app.use("/api/organizer/notifications", organizerNotificationRoutes);
app.use("/api/organizer/students", organizerStudentRoutes);
app.use("/api/organizer/tickets", organizerTicketRoutes);
app.use("/api/student", studentRoutes);
app.use("/api/student", studentProfileRoutes);
app.use("/api/student", studentEventRoutes);
app.use("/api/student/notifications", studentNotificationRoutes);
app.use("/api/student", studentTicketRoutes);


module.exports = app;
