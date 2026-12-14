
const express = require("express");
const multer = require("multer");

const router = express.Router();

const {
    authenticateToken,
    authorizeRoles
} = require("../../middlewares/auth.middleware");

const {
    downloadTemplate,
    previewImport,
    confirmImport
} = require("../../controllers/admin/student-import.controller");

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 5 * 1024 * 1024,
        files: 1
    }
});

router.use(authenticateToken, authorizeRoles("ADMIN"));

router.get("/template", downloadTemplate);

router.post(
    "/preview",
    upload.single("file"),
    previewImport
);

router.post("/confirm", confirmImport);

module.exports = router;
