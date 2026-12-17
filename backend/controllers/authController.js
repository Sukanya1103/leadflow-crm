const User = require("../models/User");
const Organization = require("../models/Organization");
const generateToken = require("../utils/generateToken");
const logAudit = require("../utils/auditLogger");
const getOrganizationId = require("../utils/organizationId");

const profileResponse = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone || "",
  role: user.role,
  organization: user.organization
    ? { _id: user.organization._id, name: user.organization.name, slug: user.organization.slug }
    : null,
  team: user.team ? { _id: user.team._id, name: user.team.name } : null,
});

const userResponse = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  organization: user.organization
    ? { _id: user.organization._id, name: user.organization.name, slug: user.organization.slug }
    : null,
  token: generateToken(user._id),
});

const createUniqueSlug = async (name) => {
  const base = String(name)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "workspace";
  let slug = base;
  let suffix = 2;
  while (await Organization.exists({ slug })) {
    slug = `${base}-${suffix}`;
    suffix += 1;
  }
  return slug;
};

// @route   POST /api/auth/register
// @access  Public
// Pehla user automatically admin banta hai, baaki sab sales_rep.
// (Role badalne ka kaam baad me admin panel se hoga)
const registerUser = async (req, res) => {
  try {
    const { name, email, password, organizationName } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: "Please provide name, email and password" });
    }

    const userExists = await User.findOne({ email: email.toLowerCase() });
    if (userExists) {
      return res.status(400).json({ message: "User already exists with this email" });
    }

    const requestedOrganizationName = typeof organizationName === "string" ? organizationName.trim() : "";
    const workspaceName = requestedOrganizationName || `${String(name).trim()}'s Workspace`;
    const organization = await Organization.create({
      name: workspaceName,
      slug: await createUniqueSlug(workspaceName),
    });

    let user;
    try {
      user = await User.create({
        name,
        email,
        password,
        role: "admin",
        organization: organization._id,
      });
      organization.owner = user._id;
      await organization.save();
      user.organization = organization;
    } catch (error) {
      if (user) await User.findByIdAndDelete(user._id);
      await Organization.findByIdAndDelete(organization._id);
      throw error;
    }

    res.status(201).json(userResponse(user));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route   POST /api/auth/login
// @access  Public
const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "Please provide email and password" });
    }

    // password select:false hai, isliye explicitly mangna padta hai
    const user = await User.findOne({ email: email.toLowerCase() })
      .select("+password")
      .populate("organization", "name slug isActive");

    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    if (!user.isActive || !user.organization || !user.organization.isActive) {
      return res.status(403).json({ message: "Your account is deactivated" });
    }

    res.json(userResponse(user));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route   GET /api/auth/me
// @access  Private
const getMe = async (req, res) => {
  await req.user.populate({
    path: "team",
    select: "name",
    match: { organization: getOrganizationId(req.user) },
  });
  res.json(profileResponse(req.user));
};

// @route   PATCH /api/auth/profile
// @access  Private
const updateOwnProfile = async (req, res) => {
  try {
    const organization = getOrganizationId(req.user);
    const user = await User.findOne({ _id: req.user._id, organization });
    if (!user) return res.status(404).json({ message: "User not found" });
    const oldData = { name: user.name, phone: user.phone };

    if (req.body.name !== undefined) {
      if (typeof req.body.name !== "string" || !req.body.name.trim()) {
        return res.status(400).json({ message: "Name must be a non-empty string" });
      }
      user.name = req.body.name.trim();
    }
    if (req.body.phone !== undefined) {
      if (req.body.phone !== null && typeof req.body.phone !== "string") {
        return res.status(400).json({ message: "Phone must be a string" });
      }
      user.phone = req.body.phone === null ? "" : req.body.phone.trim();
    }

    await user.save();

    const trackedFields = ["name", "phone"].filter((field) => oldData[field] !== user[field]);
    if (trackedFields.length) {
      logAudit({
        entityType: "User",
        entityId: user._id,
        entityName: user.name,
        action: "UPDATE",
        performedBy: req.user._id,
        organization,
        oldData,
        newData: user,
        trackedFields,
        metadata: { ip: req.ip },
      });
    }

    await user.populate([
      { path: "organization", select: "name slug" },
      { path: "team", select: "name", match: { organization } },
    ]);
    res.json(profileResponse(user));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route   PATCH /api/auth/password
// @access  Private
const changeOwnPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (typeof currentPassword !== "string" || !currentPassword || !newPassword) {
      return res.status(400).json({ message: "Please provide currentPassword and newPassword" });
    }
    if (typeof newPassword !== "string" || newPassword.length < 6) {
      return res.status(400).json({ message: "New password must be at least 6 characters long" });
    }

    const organization = getOrganizationId(req.user);
    const user = await User.findOne({ _id: req.user._id, organization }).select("+password");
    if (!user) return res.status(404).json({ message: "User not found" });
    if (!(await user.matchPassword(currentPassword))) {
      return res.status(400).json({ message: "Current password is incorrect" });
    }

    user.password = newPassword;
    await user.save();
    logAudit({
      entityType: "User",
      entityId: user._id,
      entityName: user.name,
      action: "UPDATE",
      performedBy: req.user._id,
      organization,
      trackedFields: [],
      metadata: { passwordChanged: true, ip: req.ip },
    });

    res.status(200).json({ message: "Password updated successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { registerUser, loginUser, getMe, updateOwnProfile, changeOwnPassword };
