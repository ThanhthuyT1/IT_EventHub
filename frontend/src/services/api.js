
import axios from "axios";

// ======================================
// KHỞI TẠO AXIOS
// ======================================

const api = axios.create({
    baseURL: "http://localhost:5000/api",
    headers: {
        "Content-Type": "application/json"
    }
});

// ======================================
// REQUEST INTERCEPTOR
// TỰ ĐỘNG GỬI JWT TOKEN
// ======================================

api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem("token");

        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }

        // Nếu gửi FormData (ví dụ upload Excel),
        // bỏ Content-Type mặc định để Axios tự thêm boundary.
        if (
            typeof FormData !== "undefined" &&
            config.data instanceof FormData
        ) {
            if (typeof config.headers.delete === "function") {
                config.headers.delete("Content-Type");
            } else {
                delete config.headers["Content-Type"];
                delete config.headers["content-type"];
            }
        }

        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

export default api;
