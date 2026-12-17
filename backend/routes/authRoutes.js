const express = require("express");
const { registerUser, loginUser, getMe, updateOwnProfile, changeOwnPassword } = require("../controllers/authController");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/register", registerUser);
router.post("/login", loginUser);
router.get("/me", protect, getMe);
router.patch("/profile", protect, updateOwnProfile);
router.patch("/password", protect, changeOwnPassword);

module.exports = router;
