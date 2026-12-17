const crypto = require("crypto");
const WebhookKey = require("../models/WebhookKey");

const webhookAuth = async (req, res, next) => {
  try {
    const rawKey = req.get("x-api-key");
    if (!rawKey) return res.status(401).json({ message: "Unauthorized" });

    const keyHash = crypto.createHash("sha256").update(rawKey).digest("hex");
    const webhookKey = await WebhookKey.findOne({ keyHash, isActive: true }).populate("organization", "isActive");
    if (!webhookKey || !webhookKey.organization || !webhookKey.organization.isActive) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    req.webhookKey = webhookKey;
    next();
  } catch (error) {
    res.status(401).json({ message: "Unauthorized" });
  }
};

module.exports = webhookAuth;
