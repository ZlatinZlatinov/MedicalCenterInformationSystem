const Doctor = require("../models/Doctor");
const User = require('../models/User');
const Specialties = require('../models/Specialties');
const { requireRole } = require('./authorization');

async function getPendingUsers(actor, filter) {
    requireRole(actor, 'admin');

    const where = {};
    console.log(filter);
    if (filter === "pending" || filter === "declined") {
        where.isActive = false;
    } else if (filter === "doctors" || filter === "approved") {
        where.isActive = true;
    }

    const doctors = await Doctor.findAll({
        where,
        include: [
            { model: User, as: 'User', attributes: ['id', 'username', 'email', 'role'], required: false },
            {
                model: Specialties,
                as: 'Specialties',
                attributes: ['name'],
                through: { attributes: ['isPrimary'] }
            },
        ],
        attributes: ['id', 'profilePicture'],
    });

    const payload = doctors.map((d) => {
        const doctorData = d.get({ plain: true });
        const primarySpecialty = doctorData.Specialties?.find(s => s.DoctorSpecialty?.isPrimary)?.name
            || doctorData.Specialties?.[0]?.name
            || null;

        return {
            userId: doctorData.User?.id,
            username: doctorData.User?.username,
            email: doctorData.User?.email,
            type: doctorData.User?.role,
            doctorId: doctorData.id,
            profilePicture: doctorData.profilePicture,
            specialization: primarySpecialty
        }
    });

    return payload;
}

module.exports = {
    getPendingUsers
}