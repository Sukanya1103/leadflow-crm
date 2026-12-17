const express = require("express");
const multer = require("multer");
const {
  createLead,
  getLeads,
  exportLeads,
  importLeads,
  getLeadById,
  updateLead,
  updateLeadStage,
  assignLead,
  deleteLead,
  bulkAction,
} = require("../controllers/leadController");
const { protect, authorize } = require("../middleware/authMiddleware");

const router = express.Router();
const csvUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, callback) => {
    if (!/\.csv$/i.test(file.originalname)) {
      return callback(new Error("Only .csv files are accepted"));
    }
    callback(null, true);
  },
});

const uploadCsv = (req, res, next) => {
  csvUpload.single("file")(req, res, (error) => {
    if (!error) return next();
    const status = error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
    return res.status(status).json({
      message: status === 413 ? "CSV file must be 2MB or smaller" : error.message,
    });
  });
};

// Sab routes ke liye login zaroori hai
router.use(protect);

router.route("/").get(getLeads).post(createLead);

router.get("/export", exportLeads);
router.post("/import", uploadCsv, importLeads);
router.patch("/bulk-action", bulkAction);

router.patch("/:id/stage", updateLeadStage);
router.patch("/:id/assign", authorize("admin", "manager"), assignLead);

router
  .route("/:id")
  .get(getLeadById)
  .put(updateLead)
  .delete(authorize("admin", "manager"), deleteLead);

module.exports = router;
