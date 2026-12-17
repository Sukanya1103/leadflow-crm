const getOrganizationId = (user) => user?.organization?._id || user?.organization || null;

module.exports = getOrganizationId;
