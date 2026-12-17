const crypto = require("crypto");
const mongoose = require("mongoose");
const Lead = require("../models/Lead");
const User = require("../models/User");
const WebhookKey = require("../models/WebhookKey");
const logAudit = require("../utils/auditLogger");
const getOrganizationId = require("../utils/organizationId");

const safeKeyFields = "name keyPrefix sourceTag defaultAssignee isActive leadsCaptured lastUsedAt createdAt";

const markKeyUsed = (keyId, organization) =>
  WebhookKey.findOneAndUpdate(
    { _id: keyId, organization },
    { $inc: { leadsCaptured: 1 }, $set: { lastUsedAt: new Date() } }
  );

const captureLead = async (req, res) => {
  try {
    const { name, email, phone, company, value, dealValue, notes, followUpDate } = req.body || {};
    if (!name || !String(name).trim() || !email || !String(email).trim()) {
      return res.status(400).json({ message: "Name and email are required" });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const organization = getOrganizationId(req.webhookKey);
    const escapedEmail = normalizedEmail.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const existingLead = await Lead.findOne({ email: new RegExp(`^${escapedEmail}$`, "i"), organization });
    if (existingLead) {
      if (phone && String(phone).trim()) existingLead.phone = String(phone).trim();
      if (company && String(company).trim()) existingLead.company = String(company).trim();
      if (Number.isFinite(Number(dealValue ?? value)) && (dealValue ?? value) !== "") {
        existingLead.dealValue = Number(dealValue ?? value);
      }
      if (followUpDate) existingLead.followUpDate = followUpDate;
      const repeatNote = `Repeat webhook submission received ${new Date().toISOString()}${notes ? `: ${String(notes).trim()}` : ""}`;
      existingLead.notes = [existingLead.notes, repeatNote].filter(Boolean).join("\n");
      await existingLead.save();
      await markKeyUsed(req.webhookKey._id, organization);
      return res.status(200).json({ status: "duplicate_updated", leadId: existingLead._id });
    }

    const lead = await Lead.create({
      organization,
      name: String(name).trim(),
      email: normalizedEmail,
      phone,
      company,
      dealValue: dealValue ?? value,
      notes,
      followUpDate,
      source: req.webhookKey.sourceTag,
      assignedTo: req.webhookKey.defaultAssignee || undefined,
      createdBy: req.webhookKey.createdBy,
    });

    logAudit({
      entityType: "Lead",
      entityId: lead._id,
      entityName: lead.name,
      action: "CREATE",
      performedBy: req.webhookKey.createdBy,
      organization,
      newData: lead,
      trackedFields: ["name", "email", "phone", "company", "source", "dealValue", "assignedTo", "followUpDate", "notes"],
      metadata: {
        source: "webhook",
        webhookKeyId: req.webhookKey._id,
        webhookKeyName: req.webhookKey.name,
      },
    });
    await markKeyUsed(req.webhookKey._id, organization);
    res.status(201).json({ status: "created", leadId: lead._id });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const listWebhookKeys = async (req, res) => {
  try {
    const organization = getOrganizationId(req.user);
    const keys = await WebhookKey.find({ organization })
      .select(safeKeyFields)
      .populate({ path: "defaultAssignee", select: "name email", match: { organization } })
      .sort({ createdAt: -1 });
    res.json(keys);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const createWebhookKey = async (req, res) => {
  try {
    const organization = getOrganizationId(req.user);
    const { name, sourceTag, defaultAssignee } = req.body;
    if (!name || !String(name).trim()) {
      return res.status(400).json({ message: "Webhook key name is required" });
    }
    if (sourceTag !== undefined && !String(sourceTag).trim()) {
      return res.status(400).json({ message: "Source tag can't be empty" });
    }

    if (defaultAssignee) {
      if (!mongoose.Types.ObjectId.isValid(defaultAssignee)) {
        return res.status(400).json({ message: "Invalid default assignee" });
      }
      const assignee = await User.findOne({ _id: defaultAssignee, organization });
      if (!assignee || !assignee.isActive) {
        return res.status(400).json({ message: "Default assignee not found or inactive" });
      }
    }

    const rawKey = `lf_live_${crypto.randomBytes(16).toString("hex")}`;
    const key = await WebhookKey.create({
      name: String(name).trim(),
      keyHash: crypto.createHash("sha256").update(rawKey).digest("hex"),
      keyPrefix: rawKey.slice(0, 8),
      sourceTag: sourceTag === undefined ? "Webhook" : String(sourceTag).trim(),
      defaultAssignee: defaultAssignee || null,
      createdBy: req.user._id,
      organization,
    });
    const populated = await WebhookKey.findOne({ _id: key._id, organization })
      .select(safeKeyFields)
      .populate({ path: "defaultAssignee", select: "name email", match: { organization } });
    res.status(201).json({ ...populated.toObject(), apiKey: rawKey });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const updateWebhookKey = async (req, res) => {
  try {
    const organization = getOrganizationId(req.user);
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: "Webhook key not found" });
    }
    const key = await WebhookKey.findOne({ _id: req.params.id, organization });
    if (!key) return res.status(404).json({ message: "Webhook key not found" });

    const { name, sourceTag, defaultAssignee, isActive } = req.body;
    if (name !== undefined) {
      if (!String(name).trim()) return res.status(400).json({ message: "Name can't be empty" });
      key.name = String(name).trim();
    }
    if (sourceTag !== undefined) {
      if (!String(sourceTag).trim()) return res.status(400).json({ message: "Source tag can't be empty" });
      key.sourceTag = String(sourceTag).trim();
    }
    if (defaultAssignee !== undefined) {
      if (defaultAssignee === null || defaultAssignee === "") {
        key.defaultAssignee = null;
      } else {
        if (!mongoose.Types.ObjectId.isValid(defaultAssignee)) {
          return res.status(400).json({ message: "Invalid default assignee" });
        }
        const assignee = await User.findOne({ _id: defaultAssignee, organization });
        if (!assignee || !assignee.isActive) {
          return res.status(400).json({ message: "Default assignee not found or inactive" });
        }
        key.defaultAssignee = assignee._id;
      }
    }
    if (isActive !== undefined) {
      if (typeof isActive !== "boolean") return res.status(400).json({ message: "isActive must be a boolean" });
      key.isActive = isActive;
    }

    await key.save();
    const populated = await WebhookKey.findOne({ _id: key._id, organization })
      .select(safeKeyFields)
      .populate({ path: "defaultAssignee", select: "name email", match: { organization } });
    res.json(populated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const deleteWebhookKey = async (req, res) => {
  try {
    const organization = getOrganizationId(req.user);
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: "Webhook key not found" });
    }
    const key = await WebhookKey.findOneAndDelete({ _id: req.params.id, organization });
    if (!key) return res.status(404).json({ message: "Webhook key not found" });
    res.json({ message: "Webhook key deleted" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { captureLead, listWebhookKeys, createWebhookKey, updateWebhookKey, deleteWebhookKey };
