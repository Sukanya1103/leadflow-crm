const express = require("express");
const {
  captureLead,
  listWebhookKeys,
  createWebhookKey,
  updateWebhookKey,
  deleteWebhookKey,
} = require("../controllers/webhookController");
const webhookAuth = require("../middleware/webhookAuth");
const { protect, authorize } = require("../middleware/authMiddleware");

const router = express.Router();

// Public ingestion authenticates with its API key rather than a user JWT.
router.post("/leads", webhookAuth, captureLead);

// Key management is restricted to administrators.
const adminOnly = [protect, authorize("admin")];
router.route("/keys").get(...adminOnly, listWebhookKeys).post(...adminOnly, createWebhookKey);
router
  .route("/keys/:id")
  .patch(...adminOnly, updateWebhookKey)
  .delete(...adminOnly, deleteWebhookKey);

module.exports = router;
