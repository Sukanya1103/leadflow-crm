const Team = require("../models/Team");
const User = require("../models/User");
const getOrganizationId = require("../utils/organizationId");

// Manager sirf manager ya admin role wala user ho sakta hai
const validateManager = async (managerId, organization) => {
  const manager = await User.findOne({ _id: managerId, organization });
  if (!manager) return { error: "Manager user not found" };
  if (!["manager", "admin"].includes(manager.role)) {
    return { error: "Team manager must have the manager or admin role" };
  }
  return { manager };
};

const duplicateNameMessage = (error) =>
  error.code === 11000 ? "A team with this name already exists" : null;

// @route   GET /api/teams   (admin, manager)
const getTeams = async (req, res) => {
  try {
    const organization = getOrganizationId(req.user);
    const [teams, counts] = await Promise.all([
      Team.find({ organization })
        .populate({ path: "manager", select: "name email", match: { organization } })
        .sort({ name: 1 })
        .lean(),
      User.aggregate([
        { $match: { organization, team: { $ne: null } } },
        { $group: { _id: "$team", count: { $sum: 1 } } },
      ]),
    ]);

    const countMap = Object.fromEntries(counts.map((c) => [c._id.toString(), c.count]));
    res.json(teams.map((team) => ({ ...team, memberCount: countMap[team._id.toString()] || 0 })));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route   POST /api/teams   (admin)
const createTeam = async (req, res) => {
  try {
    const organization = getOrganizationId(req.user);
    const { name, manager } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ message: "Team name is required" });
    }

    if (manager) {
      const result = await validateManager(manager, organization);
      if (result.error) return res.status(400).json({ message: result.error });
    }

    const team = await Team.create({ name, manager: manager || null, organization });

    // Manager automatically us team ka member ban jata hai
    if (manager) await User.findOneAndUpdate({ _id: manager, organization }, { team: team._id });

    const populated = await Team.findOne({ _id: team._id, organization })
      .populate({ path: "manager", select: "name email", match: { organization } });
    res.status(201).json(populated);
  } catch (error) {
    res.status(500).json({ message: duplicateNameMessage(error) || error.message });
  }
};

// @route   PUT /api/teams/:id   (admin)
const updateTeam = async (req, res) => {
  try {
    const organization = getOrganizationId(req.user);
    const { name, manager } = req.body;

    const team = await Team.findOne({ _id: req.params.id, organization });
    if (!team) return res.status(404).json({ message: "Team not found" });

    if (name !== undefined) {
      if (!name.trim()) return res.status(400).json({ message: "Team name can't be empty" });
      team.name = name;
    }

    if (manager !== undefined) {
      if (manager === null || manager === "") {
        team.manager = null;
      } else {
        const result = await validateManager(manager, organization);
        if (result.error) return res.status(400).json({ message: result.error });
        team.manager = manager;
        await User.findOneAndUpdate({ _id: manager, organization }, { team: team._id });
      }
    }

    await team.save();

    const populated = await Team.findOne({ _id: team._id, organization })
      .populate({ path: "manager", select: "name email", match: { organization } });
    res.json(populated);
  } catch (error) {
    res.status(500).json({ message: duplicateNameMessage(error) || error.message });
  }
};

// @route   DELETE /api/teams/:id   (admin)
// Team delete hone par uske members "no team" ho jate hain
const deleteTeam = async (req, res) => {
  try {
    const organization = getOrganizationId(req.user);
    const team = await Team.findOne({ _id: req.params.id, organization });
    if (!team) return res.status(404).json({ message: "Team not found" });

    await User.updateMany({ team: team._id, organization }, { team: null });
    await team.deleteOne();

    res.json({ message: "Team deleted" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { getTeams, createTeam, updateTeam, deleteTeam };
