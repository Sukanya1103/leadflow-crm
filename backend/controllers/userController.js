const User = require("../models/User");
const Team = require("../models/Team");
const logAudit = require("../utils/auditLogger");
const getOrganizationId = require("../utils/organizationId");

const ROLES = ["admin", "manager", "sales_rep"];

// @route   GET /api/users   (admin, manager)
// Lead assign karne aur team page ke liye users ki list
const getUsers = async (req, res) => {
  try {
    const organization = getOrganizationId(req.user);
    const users = await User.find({ organization })
      .populate({ path: "team", select: "name", match: { organization } })
      .sort({ name: 1 });
    res.json(users);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route   PATCH /api/users/:id   (admin)
// Body me role, team (id ya null) aur isActive me se kuch bhi bhej sakte ho
const updateUser = async (req, res) => {
  try {
    const organization = getOrganizationId(req.user);
    const { role, team, isActive } = req.body;
    const updates = {};

    const isSelf = req.params.id === req.user._id.toString();
    if (isSelf && ((role !== undefined && role !== req.user.role) || isActive === false)) {
      return res.status(400).json({ message: "You can't change your own role or deactivate yourself" });
    }

    if (role !== undefined) {
      if (!ROLES.includes(role)) {
        return res.status(400).json({ message: `Role must be one of: ${ROLES.join(", ")}` });
      }
      updates.role = role;
    }

    if (team !== undefined) {
      if (team === null || team === "") {
        updates.team = null;
      } else {
        const teamExists = await Team.findOne({ _id: team, organization });
        if (!teamExists) return res.status(400).json({ message: "Team not found" });
        updates.team = team;
      }
    }

    if (isActive !== undefined) updates.isActive = Boolean(isActive);

    const existingUser = await User.findOne({ _id: req.params.id, organization });
    if (!existingUser) return res.status(404).json({ message: "User not found" });
    const oldData = existingUser.toObject();

    const user = await User.findOneAndUpdate({ _id: req.params.id, organization }, updates, {
      new: true,
      runValidators: true,
    }).populate({ path: "team", select: "name", match: { organization } });

    if (!user) return res.status(404).json({ message: "User not found" });

    const roleChanged = oldData.role !== user.role;
    const statusChanged = oldData.isActive !== user.isActive;
    const action = roleChanged ? "ROLE_CHANGE" : statusChanged ? "STATUS_CHANGE" : "UPDATE";
    logAudit({
      entityType: "User",
      entityId: user._id,
      entityName: user.name,
      action,
      performedBy: req.user._id,
      organization,
      oldData,
      newData: user,
      trackedFields: ["role", "isActive", "team"],
      metadata: { ip: req.ip },
    });

    res.json(user);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route   POST /api/users   (admin)
const createUser = async (req, res) => {
  try {
    const organization = getOrganizationId(req.user);
    const { name, email, password, role, team } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: "Please provide name, email and password" });
    }
    if (!role || !["manager", "sales_rep"].includes(role)) {
      return res.status(400).json({ message: "Role must be manager or sales_rep" });
    }

    if (team) {
      const teamExists = await Team.findOne({ _id: team, organization });
      if (!teamExists) return res.status(400).json({ message: "Team not found" });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const emailExists = await User.findOne({ email: normalizedEmail });
    if (emailExists) return res.status(400).json({ message: "User already exists with this email" });

    const user = await User.create({ name, email: normalizedEmail, password, role, team: team || null, organization });
    logAudit({
      entityType: "User",
      entityId: user._id,
      entityName: user.name,
      action: "CREATE",
      performedBy: req.user._id,
      organization,
      newData: user,
      trackedFields: ["name", "email", "role", "isActive"],
      metadata: { ip: req.ip },
    });
    res.status(201).json(user);
  } catch (error) {
    if (error.code === 11000) return res.status(400).json({ message: "User already exists with this email" });
    res.status(500).json({ message: error.message });
  }
};

module.exports = { getUsers, createUser, updateUser };
