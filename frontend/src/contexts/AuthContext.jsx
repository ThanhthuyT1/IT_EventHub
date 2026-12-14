
import {
    createContext,
    useContext,
    useState,
    useEffect
} from "react";

import api from "../services/api";

const AuthContext = createContext(null);

// ======================================
// AUTH PROVIDER
// ======================================

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    // ======================================
    // KIỂM TRA ĐĂNG NHẬP KHI MỞ WEBSITE
    // ======================================

    useEffect(() => {
        const checkLogin = async () => {
            const token = localStorage.getItem("token");

            if (!token) {
                setUser(null);
                localStorage.removeItem("user");
                setLoading(false);
                return;
            }

            try {
                const response = await api.get("/auth/me");

                const currentUser = response.data.data;

                if (!currentUser || !currentUser.user_id) {
                    throw new Error("Thông tin tài khoản không hợp lệ.");
                }

                setUser(currentUser);

                localStorage.setItem(
                    "user",
                    JSON.stringify(currentUser)
                );

            } catch (error) {
                console.error(
                    "Không thể xác thực phiên đăng nhập:",
                    error
                );

                localStorage.removeItem("token");
                localStorage.removeItem("user");

                setUser(null);

            } finally {
                setLoading(false);
            }
        };

        checkLogin();
    }, []);

    // ======================================
    // ĐĂNG NHẬP
    // ======================================

    const login = (token, userData) => {
        localStorage.setItem("token", token);

        localStorage.setItem(
            "user",
            JSON.stringify(userData)
        );

        setUser(userData);
    };

    // ======================================
    // ĐĂNG XUẤT
    // ======================================

    const logout = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");

        setUser(null);
    };

    return (
        <AuthContext.Provider
            value={{
                user,
                loading,
                login,
                logout,
                isAuthenticated: !!user
            }}
        >
            {children}
        </AuthContext.Provider>
    );
};

// ======================================
// CUSTOM HOOK
// ======================================

export const useAuth = () => {
    return useContext(AuthContext);
};
