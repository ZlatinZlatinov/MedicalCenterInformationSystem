const User = require('../models/User');
const { requireUser, isAdmin } = require('./authorization');
const { forbidden, notFound } = require('../utils/errors');

// Fields a user may change on their own profile; role, isVerified, password etc. are not editable here
const EDITABLE_PROFILE_FIELDS = ['username', 'phoneNumber'];

// A user may only read or change their own profile (or admin)
function requireSelfOrAdmin(actor, userId) {
    requireUser(actor);

    if (actor.id !== userId && !isAdmin(actor)) {
        throw forbidden('You are not authorized to access this profile');
    }
}

async function findUserById(actor, id) {
    requireSelfOrAdmin(actor, id);

    const user = await User.findByPk(id, { attributes: { exclude: ['password'] } });
    if (!user) {
        throw notFound('User not found');
    }

    return user;
}

async function findAllUsers(limit, offset) {
    return User.findAll({ limit, offset });
}

async function findUserByEmail(email) {
    return User.findOne({ where: { email } });
}

async function createUser(userData) {
    return User.create(userData);
}

async function updateUser(actor, id, user) {
    requireSelfOrAdmin(actor, id);

    const changes = {};
    for (const field of EDITABLE_PROFILE_FIELDS) {
        if (user[field] !== undefined) {
            changes[field] = user[field];
        }
    }

    const updatedUser = await User.update(changes, { where: { id } });
    return updatedUser;
}

async function deleteUser(actor, id) {
    requireSelfOrAdmin(actor, id);

    const deletedUser = await User.destroy({ where: { id } });
    return deletedUser;
}

module.exports = {
    findUserById,
    findAllUsers,
    findUserByEmail,
    createUser,
    updateUser,
    deleteUser
};