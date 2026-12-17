const AuditLog = require("../models/AuditLog");

const normalize = (value) => {
  if (value instanceof Date) return value.toISOString();
  if (value && typeof value.toObject === "function") return value.toObject();
  if (value && typeof value === "object" && value._id) return value._id.toString();
  return value;
};

const valuesEqual = (left, right) => {
  const oldValue = normalize(left);
  const newValue = normalize(right);
  if (oldValue === newValue) return true;
  if (oldValue == null || newValue == null) return false;
  if (typeof oldValue === "object" || typeof newValue === "object") {
    return JSON.stringify(oldValue) === JSON.stringify(newValue);
  }
  return false;
};

// Fire-and-forget so audit storage never delays or fails the main request.
const logAudit = async ({
  entityType,
  entityId,
  entityName,
  action,
  performedBy,
  organization,
  oldData,
  newData,
  trackedFields = [],
  metadata,
}) => {
  const changes = trackedFields
    .filter((field) => !valuesEqual(oldData && oldData[field], newData && newData[field]))
    .map((field) => ({
      field,
      oldValue: normalize(oldData && oldData[field]),
      newValue: normalize(newData && newData[field]),
    }));

  try {
    await AuditLog.create({
      entityType,
      entityId,
      entityName,
      action,
      performedBy,
      organization,
      changes,
      ...(metadata ? { metadata } : {}),
    });
  } catch (error) {
    console.error("Audit logging failed:", error);
  }
};

module.exports = logAudit;
