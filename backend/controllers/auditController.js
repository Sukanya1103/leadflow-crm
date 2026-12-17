const mongoose = require("mongoose");
const AuditLog = require("../models/AuditLog");
const Lead = require("../models/Lead");
const User = require("../models/User");
const getOrganizationId = require("../utils/organizationId");

const getAuditLogs = async (req, res) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const filter = { organization: getOrganizationId(req.user) };

    if (req.query.entityType && req.user.role === "admin") filter.entityType = req.query.entityType;
    if (req.query.action) filter.action = req.query.action;
    if (req.query.performedBy) filter.performedBy = req.query.performedBy;

    if (req.user.role === "manager") {
      filter.entityType = "Lead";
      const teamMemberIds = req.user.team
        ? await User.find({ organization: filter.organization, team: req.user.team }).distinct("_id")
        : [];
      // Include the manager's own leads as well. A manager without a team can
      // still review leads assigned directly to them, and returns an empty
      // lead history instead of failing when they have no matching leads.
      const visibleAssigneeIds = [...new Set([...teamMemberIds, String(req.user._id)])];
      const teamLeadIds = await Lead.find({
        organization: filter.organization,
        assignedTo: { $in: visibleAssigneeIds },
      }).distinct("_id");
      filter.entityId = { $in: teamLeadIds };
    }

    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .populate({ path: "performedBy", select: "name email role", match: { organization: filter.organization } })
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      AuditLog.countDocuments(filter),
    ]);

    res.json({ logs, page, limit, total, totalPages: Math.ceil(total / limit) });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getEntityAuditLogs = async (req, res) => {
  try {
    const { entityType, entityId } = req.params;
    if (!["Lead", "User"].includes(entityType)) {
      return res.status(400).json({ message: "Entity type must be Lead or User" });
    }
    if (!mongoose.Types.ObjectId.isValid(entityId)) {
      return res.status(400).json({ message: "Invalid entity id" });
    }

    const logs = await AuditLog.find({ entityType, entityId, organization: getOrganizationId(req.user) })
      .populate({
        path: "performedBy",
        select: "name email role",
        match: { organization: getOrganizationId(req.user) },
      })
      .sort({ createdAt: -1 });
    res.json(logs);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { getAuditLogs, getEntityAuditLogs };
