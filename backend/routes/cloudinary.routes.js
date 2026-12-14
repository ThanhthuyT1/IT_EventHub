
const express = require("express");
const router = express.Router();

const {
    authenticateToken,
    authorizeRoles
} = require("../middlewares/auth.middleware");

const {
    createUploadSignature
} = require("../controllers/cloudinary.controller");

router.post(
    "/signature",
    authenticateToken,
    authorizeRoles("ORGANIZER"),
    createUploadSignature
);

module.exports = router;
