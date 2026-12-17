const mongoose = require("mongoose");
const Lead = require("../models/Lead");
const User = require("../models/User");
const logAudit = require("../utils/auditLogger");
const getOrganizationId = require("../utils/organizationId");
const { parseCsv, stringifyCsv } = require("../utils/csv");

const buildLeadFilter = (req) => {
  const organization = getOrganizationId(req.user);
  const { search, stage, source, assignedTo } = req.query;
  const filter = { organization };

  if (req.user.role === "sales_rep") {
    filter.assignedTo = req.user._id;
  } else if (assignedTo) {
    filter.assignedTo = assignedTo;
  }

  if (stage) filter.stage = stage;
  if (source) filter.source = source;

  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ name: regex }, { company: regex }, { email: regex }, { phone: regex }];
  }

  return filter;
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const validEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const EXPORT_HEADERS = [
  "Name",
  "Email",
  "Phone",
  "Company",
  "Stage",
  "Source",
  "Value",
  "Assigned To",
  "Follow Up Date",
  "Notes",
  "Created At",
];

// Sales rep sirf apni assigned leads dekh/edit kar sakta hai.
// Admin aur manager sabhi leads access kar sakte hain.
const canAccessLead = (user, lead) => {
  if (user.role === "admin" || user.role === "manager") return true;
  return lead.assignedTo && lead.assignedTo._id
    ? lead.assignedTo._id.equals(user._id)
    : lead.assignedTo && lead.assignedTo.equals(user._id);
};

const populateLead = (query, organization) =>
  query
    .populate({ path: "assignedTo", select: "name email role", match: { organization } })
    .populate({ path: "createdBy", select: "name email", match: { organization } });

// @route   POST /api/leads
const createLead = async (req, res) => {
  try {
    const organization = getOrganizationId(req.user);
    const { name, company, email, phone, source, stage, dealValue, assignedTo, followUpDate, notes } =
      req.body;

    if (!name) {
      return res.status(400).json({ message: "Lead name is required" });
    }

    // Sales rep ki lead automatically usi ko assign hoti hai
    let assignee = assignedTo || null;
    if (req.user.role === "sales_rep") assignee = req.user._id;
    else if (assignee) {
      const user = await User.findOne({ _id: assignee, organization, isActive: true });
      if (!user) return res.status(400).json({ message: "Assigned user not found or inactive" });
    }

    const lead = await Lead.create({
      organization,
      name,
      company,
      email,
      phone,
      source,
      stage,
      dealValue,
      followUpDate,
      notes,
      assignedTo: assignee,
      createdBy: req.user._id,
    });

    logAudit({
      entityType: "Lead",
      entityId: lead._id,
      entityName: lead.name,
      action: "CREATE",
      performedBy: req.user._id,
      organization,
      newData: lead,
      trackedFields: ["name", "company", "email", "phone", "source", "stage", "dealValue", "assignedTo", "followUpDate", "notes"],
      metadata: { ip: req.ip },
    });

    const populated = await populateLead(Lead.findOne({ _id: lead._id, organization }), organization);
    res.status(201).json(populated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route   GET /api/leads?search=&stage=&source=&assignedTo=
const getLeads = async (req, res) => {
  try {
    const organization = getOrganizationId(req.user);
    const filter = buildLeadFilter(req);
    const leads = await populateLead(Lead.find(filter).sort({ createdAt: -1 }), organization);
    res.json(leads);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route   GET /api/leads/export
const exportLeads = async (req, res) => {
  try {
    const organization = getOrganizationId(req.user);
    const leads = await Lead.find(buildLeadFilter(req))
      .populate({ path: "assignedTo", select: "name", match: { organization } })
      .sort({ createdAt: -1 });

    const rows = leads.map((lead) => [
      lead.name,
      lead.email,
      lead.phone,
      lead.company,
      lead.stage,
      lead.source,
      lead.dealValue,
      lead.assignedTo?.name,
      lead.followUpDate?.toISOString(),
      lead.notes,
      lead.createdAt?.toISOString(),
    ]);

    res.set("Content-Type", "text/csv; charset=utf-8");
    res.set("Content-Disposition", 'attachment; filename="leads-export.csv"');
    res.send(stringifyCsv(EXPORT_HEADERS, rows));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route   POST /api/leads/import
const importLeads = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: "Please upload a CSV file in the 'file' field" });

    let records;
    try {
      records = parseCsv(req.file.buffer.toString("utf8"));
    } catch (error) {
      return res.status(400).json({ message: error.message });
    }

    if (records.length === 0) return res.status(400).json({ message: "CSV file is empty" });

    const headers = records[0].map((header) => String(header || "").trim().toLowerCase());
    if (!headers.includes("name") || !headers.includes("email")) {
      return res.status(400).json({ message: "CSV headers must include name and email" });
    }

    const organization = getOrganizationId(req.user);
    const errors = [];
    const csvEmails = new Set();
    const validRows = [];

    records.slice(1).forEach((record, index) => {
      if (record.every((value) => !String(value || "").trim())) return;
      const rowNumber = index + 2;
      const row = {};
      headers.forEach((header, column) => {
        if (header && row[header] === undefined) row[header] = record[column] || "";
      });

      const name = String(row.name || "").trim();
      const email = String(row.email || "").trim().toLowerCase();
      if (!name) {
        errors.push({ row: rowNumber, email, reason: "Name is required" });
        return;
      }
      if (!validEmail(email)) {
        errors.push({ row: rowNumber, email, reason: "A valid email is required" });
        return;
      }
      if (csvEmails.has(email)) {
        errors.push({ row: rowNumber, email, reason: "Duplicate email in uploaded CSV" });
        return;
      }

      const rawValue = String(row.value || "").trim();
      const dealValue = rawValue === "" ? 0 : Number(rawValue);
      if (!Number.isFinite(dealValue) || dealValue < 0) {
        errors.push({ row: rowNumber, email, reason: "Value must be a non-negative number" });
        return;
      }

      const requestedStage = String(row.stage || "").trim();
      const stage = Lead.STAGES.find((allowed) => allowed.toLowerCase() === requestedStage.toLowerCase()) || "Prospect";
      const closedAt = ["Closed Won", "Closed Lost"].includes(stage) ? new Date() : null;
      csvEmails.add(email);
      validRows.push({
        row: rowNumber,
        email,
        lead: {
          organization,
          name,
          email,
          phone: String(row.phone || "").trim() || undefined,
          company: String(row.company || "").trim() || undefined,
          stage,
          closedAt,
          source: String(row.source || "").trim() || undefined,
          dealValue,
          notes: String(row.notes || "").trim() || undefined,
          assignedTo: req.user.role === "sales_rep" ? req.user._id : undefined,
          createdBy: req.user._id,
        },
      });
    });

    const emails = [...new Set(validRows.map((entry) => entry.email))];
    const existingEmails = new Set();
    const batchSize = 250;
    for (let index = 0; index < emails.length; index += batchSize) {
      const batch = emails.slice(index, index + batchSize);
      const existingLeads = await Lead.find({
        organization,
        $or: batch.map((email) => ({ email: new RegExp(`^${escapeRegex(email)}$`, "i") })),
      }).select("email").lean();
      existingLeads.forEach((lead) => existingEmails.add(String(lead.email || "").trim().toLowerCase()));
    }

    const leadsToInsert = [];
    validRows.forEach((entry) => {
      if (existingEmails.has(entry.email)) {
        errors.push({ row: entry.row, email: entry.email, reason: "Email already exists in this organization" });
      } else {
        leadsToInsert.push(entry.lead);
      }
    });

    const insertedLeads = leadsToInsert.length ? await Lead.insertMany(leadsToInsert, { ordered: true }) : [];
    const importedCount = insertedLeads.length;
    const skippedCount = errors.length;

    logAudit({
      entityType: "Lead",
      entityId: insertedLeads[0]?._id || new mongoose.Types.ObjectId(),
      entityName: `CSV import (${importedCount} leads)`,
      action: "CREATE",
      performedBy: req.user._id,
      organization,
      trackedFields: [],
      metadata: { importSource: "CSV", importedCount, skippedCount },
    });

    res.status(200).json({ importedCount, skippedCount, errors });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route   GET /api/leads/:id
const getLeadById = async (req, res) => {
  try {
    const organization = getOrganizationId(req.user);
    const lead = await populateLead(Lead.findOne({ _id: req.params.id, organization }), organization);

    if (!lead) return res.status(404).json({ message: "Lead not found" });
    if (!canAccessLead(req.user, lead)) {
      return res.status(403).json({ message: "You can't access this lead" });
    }

    res.json(lead);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route   PUT /api/leads/:id
const updateLead = async (req, res) => {
  try {
    const organization = getOrganizationId(req.user);
    const lead = await Lead.findOne({ _id: req.params.id, organization });

    if (!lead) return res.status(404).json({ message: "Lead not found" });
    if (!canAccessLead(req.user, lead)) {
      return res.status(403).json({ message: "You can't edit this lead" });
    }

    const oldData = lead.toObject();

    // Assign aur createdBy yahan se change nahi honge
    const allowed = ["name", "company", "email", "phone", "source", "stage", "dealValue", "followUpDate", "notes"];
    allowed.forEach((field) => {
      if (req.body[field] !== undefined) lead[field] = req.body[field];
    });

    await lead.save();
    const stageChanged = oldData.stage !== lead.stage;
    logAudit({
      entityType: "Lead",
      entityId: lead._id,
      entityName: lead.name,
      action: stageChanged ? "STAGE_CHANGE" : "UPDATE",
      performedBy: req.user._id,
      organization,
      oldData,
      newData: lead,
      trackedFields: ["name", "company", "email", "phone", "source", "stage", "dealValue", "followUpDate", "notes"],
      metadata: { ip: req.ip },
    });
    const populated = await populateLead(Lead.findOne({ _id: lead._id, organization }), organization);
    res.json(populated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route   PATCH /api/leads/:id/stage   (drag-and-drop ke liye)
const updateLeadStage = async (req, res) => {
  try {
    const organization = getOrganizationId(req.user);
    const { stage } = req.body;

    if (!Lead.STAGES.includes(stage)) {
      return res.status(400).json({ message: `Stage must be one of: ${Lead.STAGES.join(", ")}` });
    }

    const lead = await Lead.findOne({ _id: req.params.id, organization });

    if (!lead) return res.status(404).json({ message: "Lead not found" });
    if (!canAccessLead(req.user, lead)) {
      return res.status(403).json({ message: "You can't update this lead" });
    }

    const oldData = { stage: lead.stage };

    lead.stage = stage;
    await lead.save();
    logAudit({
      entityType: "Lead",
      entityId: lead._id,
      entityName: lead.name,
      action: "STAGE_CHANGE",
      performedBy: req.user._id,
      organization,
      oldData,
      newData: lead,
      trackedFields: ["stage"],
      metadata: { ip: req.ip },
    });

    const populated = await populateLead(Lead.findOne({ _id: lead._id, organization }), organization);
    res.json(populated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route   PATCH /api/leads/:id/assign   (admin, manager)
const assignLead = async (req, res) => {
  try {
    const organization = getOrganizationId(req.user);
    const { assignedTo } = req.body;

    const assignee = await User.findOne({ _id: assignedTo, organization });
    if (!assignee || !assignee.isActive) {
      return res.status(400).json({ message: "Assigned user not found or inactive" });
    }

    const lead = await Lead.findOne({ _id: req.params.id, organization });
    if (!lead) return res.status(404).json({ message: "Lead not found" });

    const oldData = { assignedTo: lead.assignedTo };
    lead.assignedTo = assignee._id;
    await lead.save();
    logAudit({
      entityType: "Lead",
      entityId: lead._id,
      entityName: lead.name,
      action: "ASSIGN",
      performedBy: req.user._id,
      organization,
      oldData,
      newData: lead,
      trackedFields: ["assignedTo"],
      metadata: { ip: req.ip },
    });

    const populated = await populateLead(Lead.findOne({ _id: lead._id, organization }), organization);
    res.json(populated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route   DELETE /api/leads/:id   (admin, manager)
const deleteLead = async (req, res) => {
  try {
    const organization = getOrganizationId(req.user);
    const lead = await Lead.findOne({ _id: req.params.id, organization });
    if (!lead) return res.status(404).json({ message: "Lead not found" });

    logAudit({
      entityType: "Lead",
      entityId: lead._id,
      entityName: lead.name,
      action: "DELETE",
      performedBy: req.user._id,
      organization,
      oldData: lead,
      trackedFields: ["name", "company", "email", "stage", "dealValue", "assignedTo"],
      metadata: { ip: req.ip },
    });
    await lead.deleteOne();
    res.json({ message: "Lead deleted" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route   PATCH /api/leads/bulk-action
const bulkAction = async (req, res) => {
  try {
    const organization = getOrganizationId(req.user);
    const { leadIds, action, value } = req.body;
    const allowedActions = ["stage", "assign", "followUpDate"];

    if (!Array.isArray(leadIds) || leadIds.length === 0 || leadIds.length > 500) {
      return res.status(400).json({ message: "Provide between 1 and 500 leadIds" });
    }
    if (leadIds.some((id) => !mongoose.Types.ObjectId.isValid(id))) {
      return res.status(400).json({ message: "One or more lead ids are invalid" });
    }
    if (!allowedActions.includes(action)) {
      return res.status(400).json({ message: "Action must be stage, assign, or followUpDate" });
    }
    if (req.user.role === "sales_rep" && action === "assign") {
      return res.status(403).json({ message: "Sales reps cannot reassign leads" });
    }
    if (action === "stage" && !Lead.STAGES.includes(value)) {
      return res.status(400).json({ message: `Stage must be one of: ${Lead.STAGES.join(", ")}` });
    }
    if (action === "assign" && !mongoose.Types.ObjectId.isValid(value)) {
      return res.status(400).json({ message: "A valid assignee is required" });
    }

    let allowedAssigneeIds;
    if (req.user.role === "manager") {
      allowedAssigneeIds = req.user.team
        ? await User.find({ organization, team: req.user.team }).distinct("_id")
        : [];
    }

    if (action === "assign") {
      const assigneeFilter = { _id: value, organization, isActive: true };
      if (req.user.role === "manager") {
        if (!req.user.team) return res.status(403).json({ message: "No team is assigned to this manager" });
        assigneeFilter.team = req.user.team;
      }
      const assignee = await User.findOne(assigneeFilter).select("_id");
      if (!assignee) return res.status(400).json({ message: "Assigned user not found or inactive" });
    }

    const uniqueIds = [...new Set(leadIds.map(String))];
    const leadFilter = { _id: { $in: uniqueIds }, organization };
    if (req.user.role === "sales_rep") leadFilter.assignedTo = req.user._id;
    if (req.user.role === "manager") leadFilter.assignedTo = { $in: allowedAssigneeIds };
    const leads = await Lead.find(leadFilter).select("_id name stage assignedTo");
    if (leads.length !== uniqueIds.length) {
      return res.status(403).json({ message: "One or more leads are outside your access scope" });
    }

    let field;
    let updateValue = value;
    let auditAction = "UPDATE";
    if (action === "stage") {
      field = "stage";
      auditAction = "STAGE_CHANGE";
    } else if (action === "assign") {
      field = "assignedTo";
      auditAction = "ASSIGN";
    } else {
      field = "followUpDate";
      if (value === null || value === "") updateValue = null;
      else {
        updateValue = new Date(value);
        if (Number.isNaN(updateValue.getTime())) {
          return res.status(400).json({ message: "followUpDate must be a valid date or null" });
        }
      }
    }

    const operations = leads.map((lead) => {
      const set = { [field]: updateValue };
      if (action === "stage") set.closedAt = ["Closed Won", "Closed Lost"].includes(value) ? new Date() : null;
      return { updateOne: { filter: { _id: lead._id, organization }, update: { $set: set } } };
    });
    await Lead.bulkWrite(operations);

    logAudit({
      entityType: "Lead",
      entityId: leads[0]._id,
      entityName: `Bulk ${action} (${leads.length} leads)`,
      action: auditAction,
      performedBy: req.user._id,
      organization,
      trackedFields: [],
      metadata: { bulkAction: action, updatedCount: leads.length, leadIds: uniqueIds, value: updateValue, ip: req.ip },
    });

    res.json({ updatedCount: leads.length, action });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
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
};
