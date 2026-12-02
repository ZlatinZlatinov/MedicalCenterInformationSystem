const { sendDoctorApprovalEmail } = require('../config/mail');
const Departments = require('../models/Departments');
const Doctor = require('../models/Doctor');
const Specialties = require('../models/Specialties');
const DoctorSpecialty = require('../models/DoctorSpecialty');
const User = require('../models/User');
const { requireRole } = require('./authorization');
const { notFound } = require('../utils/errors');

async function getDoctorById(doctorId) {
    const doctor = await Doctor.findOne({
        where: {
            id: doctorId
        },
        include: [
            { model: User, as: 'User', attributes: ['username', 'phoneNumber'], required: false },
            { model: Departments, as: 'Department', attributes: ['name'] },
            {
                model: Specialties,
                as: 'Specialties',
                attributes: ['id', 'name'],
                through: { attributes: ['isPrimary'] }
            },
        ],
        attributes: ['id', 'profilePicture', 'education', 'description', 'experience', 'isNzok'],
    });

    if (!doctor) {
        const error = new Error('Doctor not found!');
        error.statusCode = 404;
        throw error;
    }

    const doctorData = doctor.get({ plain: true });
    const primarySpecialty = doctorData.Specialties?.find(s => s.DoctorSpecialty?.isPrimary)?.name
        || doctorData.Specialties?.[0]?.name
        || null;
    const specialtiesList = (doctorData.Specialties || []).map(s => s.name);

    return {
        id: doctorData.id,
        imgSrc: doctorData.profilePicture,
        doctorName: doctorData.User?.username,
        department: doctorData.Department?.name || null,
        specialty: primarySpecialty,
        specialties: specialtiesList,
        experience: doctorData.experience,
        description: doctorData.description,
        education: doctorData.education,
        phoneNumber: doctorData.User?.phoneNumber,
        isNzok: doctorData.isNzok
    };
}

async function getDoctorsByFilters(filters = {}) {
    // Build include array with conditional filtering on related tables
    const includes = [
        {
            model: User,
            as: 'User',
            attributes: ['username'],
            required: false
        },
        {
            model: Departments,
            as: 'Department',
            attributes: ['name'],
            required: false,
        }
    ];

    if (filters.department) {
        includes[1].where = { name: filters.department };
        includes[1].required = true;
    }

    // Add Specialty include with conditional filtering over M:N association
    const specialtyInclude = {
        model: Specialties,
        as: 'Specialties',
        attributes: ['id', 'name'],
        through: { attributes: ['isPrimary'] },
        required: false,
    };

    if (filters.specialty) {
        specialtyInclude.where = { name: filters.specialty };
        specialtyInclude.required = true;
    }
    includes.push(specialtyInclude);

    // Public list: doctors waiting for approval or declined are not shown
    const doctors = await Doctor.findAll({
        where: { isActive: true },
        include: includes,
        attributes: ['id', 'profilePicture', 'experience']
    });

    // Transform the response to return both backward-compatible 'specialty' and 'specialties' array
    return doctors.map(doctor => {
        const doctorData = doctor.get({ plain: true });
        const primarySpecialty = doctorData.Specialties?.find(s => s.DoctorSpecialty?.isPrimary)?.name
            || doctorData.Specialties?.[0]?.name
            || null;
        const specialtiesList = (doctorData.Specialties || []).map(s => s.name);

        return {
            username: doctorData.User?.username || null,
            doctorId: doctorData.id,
            profilePicture: doctorData.profilePicture,
            department: doctorData.Department?.name || null,
            specialty: primarySpecialty,
            specialties: specialtiesList,
            experience: doctorData.experience
        };
    });
}

async function createDoctor(payload) {
    const { specialtyId, specialtyIds, ...doctorData } = payload;
    const doctor = await Doctor.create(doctorData);

    const specialtiesToAttach = [];
    if (Array.isArray(specialtyIds) && specialtyIds.length > 0) {
        specialtiesToAttach.push(...specialtyIds.map((id, index) => ({
            doctorId: doctor.id,
            specialtyId: id,
            isPrimary: index === 0,
        })));
    } else if (specialtyId) {
        specialtiesToAttach.push({
            doctorId: doctor.id,
            specialtyId: specialtyId,
            isPrimary: true,
        });
    }

    if (specialtiesToAttach.length > 0) {
        await DoctorSpecialty.bulkCreate(specialtiesToAttach);
    }

    return doctor;
}

async function approveDoctor(actor, doctorId) {
    requireRole(actor, 'admin');

    const doctor = await Doctor.findOne({
        where: {
            id: doctorId
        },
        include: [
            { model: User, as: 'User', attributes: ['email', 'username', 'role', 'id'] },
            {
                model: Specialties,
                as: 'Specialties',
                attributes: ['name'],
                through: { attributes: ['isPrimary'] }
            }
        ]
    });

    if (!doctor) {
        throw notFound('Doctor not found!');
    }

    await doctor.update({
        isActive: true,
    });

    await doctor.User.update({
        role: 'doctor'
    });

    const doctorData = doctor.get({ plain: true });

    // The doctor is already approved, so a failed email must not be reported as a failed approval
    try {
        await sendDoctorApprovalEmail(doctorData.User.email, doctorData.User.username);
    } catch (error) {
        console.error('Failed to send doctor approval email: ', error.code ?? error.name);
    }

    const primarySpecialty = doctorData.Specialties?.find(s => s.DoctorSpecialty?.isPrimary)?.name
        || doctorData.Specialties?.[0]?.name
        || null;

    return {
        imgSrc: doctorData.profilePicture,
        doctorName: doctorData.User?.username,
        specialty: primarySpecialty,
        specialties: (doctorData.Specialties || []).map(s => s.name),
        experience: doctorData.experience,
        description: doctorData.description,
        education: doctorData.education
    };
}

async function declineDoctor(actor, doctorId) {
    requireRole(actor, 'admin');

    const doctor = await Doctor.findOne({
        where: {
            id: doctorId
        },
        include: [
            { model: User, as: 'User', attributes: ['email', 'username'] },
            {
                model: Specialties,
                as: 'Specialties',
                attributes: ['name'],
                through: { attributes: ['isPrimary'] }
            }
        ]
    });

    if (!doctor) {
        throw notFound('Doctor not found!');
    }

    await doctor.update({
        isActive: false
    });

    const doctorData = doctor.get({ plain: true });
    const primarySpecialty = doctorData.Specialties?.find(s => s.DoctorSpecialty?.isPrimary)?.name
        || doctorData.Specialties?.[0]?.name
        || null;

    return {
        imgSrc: doctorData.profilePicture,
        doctorName: doctorData.User?.username,
        specialty: primarySpecialty,
        specialties: (doctorData.Specialties || []).map(s => s.name),
        experience: doctorData.experience,
        description: doctorData.description,
        education: doctorData.education
    };
}

module.exports = {
    getDoctorById,
    getDoctorsByFilters,
    createDoctor,
    approveDoctor,
    declineDoctor
};
