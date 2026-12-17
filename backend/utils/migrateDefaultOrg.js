require("dotenv").config();
const mongoose = require("mongoose");
const Organization = require("../models/Organization");
const User = require("../models/User");
const Team = require("../models/Team");
const Lead = require("../models/Lead");
const Activity = require("../models/Activity");
const AuditLog = require("../models/AuditLog");
const WebhookKey = require("../models/WebhookKey");

const backfillOrganization = async (Model, organizationId) => {
  const result = await Model.updateMany(
    { $or: [{ organization: { $exists: false } }, { organization: null }] },
    { $set: { organization: organizationId } }
  );
  console.log(`[migration] ${Model.modelName}: backfilled ${result.modifiedCount} document(s)`);
};

const migrate = async () => {
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI is required");
  await mongoose.connect(process.env.MONGO_URI);

  let organization = await Organization.findOne({ slug: "default-organization" });
  if (!organization) {
    organization = await Organization.create({ name: "Default Organization", slug: "default-organization" });
  }

  for (const Model of [User, Team, Lead, Activity, AuditLog, WebhookKey]) {
    await backfillOrganization(Model, organization._id);
  }

  if (!organization.owner) {
    const owner = await User.findOne({ organization: organization._id, role: "admin" }).sort({ createdAt: 1 });
    if (owner) {
      organization.owner = owner._id;
      await organization.save();
    }
  }

  try {
    await Team.collection.dropIndex("name_1");
    console.log("[migration] Dropped legacy global Team.name index");
  } catch (error) {
    if (![26, 27].includes(error.code)) throw error;
  }
  await Team.collection.createIndex({ organization: 1, name: 1 }, { unique: true });

  console.log(`[migration] Complete. Default organization: ${organization._id}`);
};

migrate()
  .catch((error) => {
    console.error(`[migration] Failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
