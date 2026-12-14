import { useEffect, useState } from "react";
import api from "../../services/api";
import "./StudentProfile.css";

const STUDY_STATUS_LABELS = {
    STUDYING: "Đang học",
    SUSPENDED: "Bảo lưu",
    DROPPED_OUT: "Thôi học",
    GRADUATED: "Đã tốt nghiệp"
};

function StudentProfile({ active, profile, onNavigate, onProfileUpdated, onPasswordChanged }) {
    const [profileForm, setProfileForm] = useState({ full_name: "", email: "", phone: "" });
    const [profileMessage, setProfileMessage] = useState("");
    const [profileError, setProfileError] = useState("");
    const [savingProfile, setSavingProfile] = useState(false);
    const [passwordForm, setPasswordForm] = useState({
        current_password: "",
        new_password: "",
        confirm_password: ""
    });
    const [passwordMessage, setPasswordMessage] = useState("");
    const [passwordError, setPasswordError] = useState("");
    const [savingPassword, setSavingPassword] = useState(false);

    useEffect(() => {
        setProfileForm({
            full_name: profile?.full_name || "",
            email: profile?.email || "",
            phone: profile?.phone || ""
        });
    }, [profile]);

    useEffect(() => {
        setProfileMessage("");
        setProfileError("");
        setPasswordMessage("");
        setPasswordError("");
    }, [active]);

    const navigateTo = (target) => onNavigate(target, "profile");

    const handleProfileSave = async (event) => {
        event.preventDefault();
        try {
            setSavingProfile(true);
            setProfileError("");
            setProfileMessage("");
            const response = await api.put("/student/profile", profileForm);
            const updatedProfile = response.data.data;
            onProfileUpdated?.(updatedProfile);
            setProfileForm({
                full_name: updatedProfile?.full_name || "",
                email: updatedProfile?.email || "",
                phone: updatedProfile?.phone || ""
            });
            setProfileMessage(response.data.message || "Cập nhật thông tin thành công.");
        } catch (error) {
            setProfileError(error.response?.data?.message || "Không thể cập nhật thông tin.");
        } finally {
            setSavingProfile(false);
        }
    };

    const handlePasswordChange = async (event) => {
        event.preventDefault();
        if (passwordForm.new_password !== passwordForm.confirm_password) {
            setPasswordError("Mật khẩu xác nhận không khớp.");
            setPasswordMessage("");
            return;
        }
        try {
            setSavingPassword(true);
            setPasswordError("");
            setPasswordMessage("");
            const response = await api.put("/student/change-password", passwordForm);
            setPasswordMessage(response.data.message || "Đổi mật khẩu thành công.");
            setPasswordForm({ current_password: "", new_password: "", confirm_password: "" });
            onPasswordChanged?.();
        } catch (error) {
            setPasswordError(error.response?.data?.message || "Không thể đổi mật khẩu.");
        } finally {
            setSavingPassword(false);
        }
    };

    if (!profile) {
        return <div className="student-empty-state"><p>Không tìm thấy hồ sơ sinh viên.</p></div>;
    }

    const avatar = (profile.full_name || "S").charAt(0).toUpperCase();

    if (active === "profile-password") {
        return (
            <div className="student-form-card student-profile-password-card">
                <h3>Đổi mật khẩu</h3>
                <p className="student-form-description">Sử dụng mật khẩu hiện tại để thiết lập mật khẩu mới cho tài khoản.</p>
                {passwordMessage && <div className="student-alert success">{passwordMessage}</div>}
                {passwordError && <div className="student-alert error">{passwordError}</div>}
                <form onSubmit={handlePasswordChange}>
                    <label>Mật khẩu hiện tại
                        <input type="password" autoComplete="current-password" value={passwordForm.current_password} onChange={e => setPasswordForm({ ...passwordForm, current_password: e.target.value })} required />
                    </label>
                    <label>Mật khẩu mới
                        <input type="password" autoComplete="new-password" minLength={8} value={passwordForm.new_password} onChange={e => setPasswordForm({ ...passwordForm, new_password: e.target.value })} required />
                    </label>
                    <label>Xác nhận mật khẩu mới
                        <input type="password" autoComplete="new-password" minLength={8} value={passwordForm.confirm_password} onChange={e => setPasswordForm({ ...passwordForm, confirm_password: e.target.value })} required />
                    </label>
                    <div className="student-profile-form-actions">
                        <button className="student-primary-button" disabled={savingPassword}>{savingPassword ? "Đang cập nhật..." : "Đổi mật khẩu"}</button>
                        <button type="button" className="student-secondary-button" onClick={() => navigateTo("profile-view")}>Quay lại hồ sơ</button>
                    </div>
                </form>
            </div>
        );
    }

    if (active === "profile-view") {
        return (
            <div className="student-profile-card student-profile-view-card">
                <div className="profile-avatar">{avatar}</div>
                <h3>{profile.full_name}</h3>
                <span className="profile-role">Sinh viên CNTT</span>
                <div className="profile-information student-profile-readonly">
                    <div><span>Mã sinh viên</span><strong>{profile.student_code || "--"}</strong></div>
                    <div><span>Họ và tên</span><strong>{profile.full_name || "--"}</strong></div>
                    <div><span>Email</span><strong>{profile.email || "Chưa cập nhật"}</strong></div>
                    <div><span>Số điện thoại</span><strong>{profile.phone || "Chưa cập nhật"}</strong></div>
                    <div><span>Lớp</span><strong>{profile.class_name || "--"}</strong></div>
                    <div><span>Ngành</span><strong>{profile.major || "--"}</strong></div>
                    <div><span>Khóa/Năm nhập học</span><strong>{profile.course_year || "--"}</strong></div>
                    <div><span>Trạng thái học tập</span><strong>{STUDY_STATUS_LABELS[profile.study_status] || profile.study_status || "--"}</strong></div>
                </div>
                <p className="profile-note">Thông tin hồ sơ do nhà trường quản lý. Bạn chỉ có thể tự cập nhật họ tên, email và số điện thoại.</p>
                <div className="student-profile-view-actions">
                    <button type="button" className="student-primary-button" onClick={() => navigateTo("profile-edit")}>Chỉnh sửa thông tin</button>
                    <button type="button" className="student-secondary-button" onClick={() => navigateTo("profile-password")}>Đổi mật khẩu</button>
                </div>
            </div>
        );
    }

    return (
        <div className="student-profile-card student-profile-edit-card">
            <div className="profile-avatar">{avatar}</div>
            <h3>{profile.full_name}</h3>
            <span className="profile-role">Sinh viên CNTT</span>
            {profileMessage && <div className="student-alert success">{profileMessage}</div>}
            {profileError && <div className="student-alert error">{profileError}</div>}
            <form onSubmit={handleProfileSave} className="student-profile-form">
                <label>Mã sinh viên<input value={profile.student_code || ""} disabled /></label>
                <label>Họ và tên<input value={profileForm.full_name} onChange={e => setProfileForm({ ...profileForm, full_name: e.target.value })} required /></label>
                <label>Email<input type="email" value={profileForm.email} onChange={e => setProfileForm({ ...profileForm, email: e.target.value })} /></label>
                <label>Số điện thoại<input value={profileForm.phone} onChange={e => setProfileForm({ ...profileForm, phone: e.target.value })} /></label>
                <label>Lớp<input value={profile.class_name || ""} disabled /></label>
                <label>Ngành<input value={profile.major || ""} disabled /></label>
                <label>Khóa/Năm nhập học<input value={profile.course_year || ""} disabled /></label>
                <label>Trạng thái học tập<input value={STUDY_STATUS_LABELS[profile.study_status] || profile.study_status || "--"} disabled /></label>
                <div className="student-form-actions">
                    <button className="student-primary-button" disabled={savingProfile}>{savingProfile ? "Đang lưu..." : "Lưu thay đổi"}</button>
                    <button type="button" className="student-secondary-button" onClick={() => setProfileForm({ full_name: profile.full_name || "", email: profile.email || "", phone: profile.phone || "" })}>Khôi phục</button>
                    <button type="button" className="student-secondary-button" onClick={() => navigateTo("profile-view")}>Quay lại xem thông tin</button>
                </div>
            </form>
            <button className="student-password-link" type="button" onClick={() => navigateTo("profile-password")}>Đổi mật khẩu →</button>
        </div>
    );
}

export default StudentProfile;
