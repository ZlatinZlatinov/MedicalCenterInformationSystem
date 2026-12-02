const Doctor = require('../models/Doctor');
const { unauthorized, forbidden } = require('../utils/errors');

// `actor` is the authenticated user ({ id, role, ... }) — the JWT payload over HTTP,
// or the session user in the MCP server. Every protected service receives it.

function requireUser(actor) {
    if (!actor || !actor.id) {
        throw unauthorized();
    }

    return actor;
}

function requireRole(actor, ...roles) {
    requireUser(actor);

    if (!roles.includes(actor.role)) {
        throw forbidden();
    }

    return actor;
}

function isAdmin(actor) {
    return actor?.role === 'admin';
}

async function getDoctorForUser(userId) {
    return Doctor.findOne({
        where: { userId },
        attributes: ['id', 'userId', 'isActive']
    });
}

module.exports = {
    requireUser,
    requireRole,
    isAdmin,
    getDoctorForUser
}
