
const cloudinary = require("../config/cloudinary");
const crypto = require("crypto");

const createUploadSignature = async (req, res) => {
    try {
        if (
            !process.env.CLOUDINARY_CLOUD_NAME ||
            !process.env.CLOUDINARY_API_KEY ||
            !process.env.CLOUDINARY_API_SECRET
        ) {
            return res.status(500).json({
                success: false,
                message: "Cloudinary chưa được cấu hình đầy đủ."
            });
        }

        const timestamp = Math.floor(Date.now() / 1000);
        const folder = "it-eventhub/event-banners";

        const paramsToSign = {
            timestamp,
            folder,
            allowed_formats: "jpg,jpeg,png,webp",
            transformation: "c_limit,w_1600,h_900,q_auto,f_auto"
        };

        const signature = cloudinary.utils.api_sign_request(
            paramsToSign,
            process.env.CLOUDINARY_API_SECRET
        );

        return res.json({
            success: true,
            data: {
                signature,
                timestamp,
                folder,
                cloudName: process.env.CLOUDINARY_CLOUD_NAME,
                apiKey: process.env.CLOUDINARY_API_KEY,
                allowedFormats: "jpg,jpeg,png,webp",
                transformation: paramsToSign.transformation
            }
        });
    } catch (error) {
        console.error("Create Cloudinary signature:", error);
        return res.status(500).json({
            success: false,
            message: "Không thể tạo chữ ký tải ảnh."
        });
    }
};

module.exports = { createUploadSignature };
