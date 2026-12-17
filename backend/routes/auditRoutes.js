const express = require("express");
const { getAuditLogs, getEntityAuditLogs } = require("../controllers/auditController");
const { protect, authorize } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);
router.get("/", authorize("admin", "manager"), getAuditLogs);
router.get("/entity/:entityType/:entityId", authorize("admin", "manager"), getEntityAuditLogs);

module.exports = router;
