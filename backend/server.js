
require("dotenv").config();

const app = require("./app");
const db = require("./config/database");

const PORT = process.env.PORT || 5000;

async function startServer() {
    try {
        // Kiểm tra kết nối MySQL
        const connection = await db.getConnection();

        console.log("MySQL kết nối thành công!");

        connection.release();

        // Khởi động Backend
        app.listen(PORT, () => {
            console.log(`Backend đang chạy tại: http://localhost:${PORT}`);
        });

    } catch (error) {
        console.error("Không thể kết nối MySQL:", error.message);
        process.exit(1);
    }
}

startServer();
