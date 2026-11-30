const Appointments = require('../models/Appointment');
const DoctorSchedule = require('../models/DoctorSchedule');
const { sequelize } = require('../config/db');
const { Transaction, Op, UniqueConstraintError } = require('sequelize');
const Doctor = require('../models/Doctor');
const User = require('../models/User');
const { sendAppointmentConfirmationEmail } = require('../config/mail');
const { getDayOfWeek, nowInClinic, toClinicDateTime } = require('../utils/clinicTime');
const { requireUser, requireRole, isAdmin, getDoctorForUser } = require('./authorization');
const { notFound, forbidden, conflict, badRequest } = require('../utils/errors');
//TODO: Doctors should not be able to book appointment for themselves

async function createAppointment(appointmentData) {
    console.log(appointmentData);
    return { message: "Appointment created." }
    // return Appointments.create(appointmentData);
}

// Doctors who are not approved cannot be booked
async function getBookableDoctor(doctorId) {
    return Doctor.findOne({
        where: { id: doctorId, isActive: true },
        attributes: ['id'],
        include: [{ model: User, as: 'User', attributes: ['username'] }]
    });
}

function isPast(date, time) {
    return toClinicDateTime(date, time) < new Date();
}

async function getAvailableSlots(doctorId, date) {
    // Get day of week
    const dayOfWeek = getDayOfWeek(date);

    const doctor = await getBookableDoctor(Number(doctorId));

    // Get doctor's schedule for this day
    const schedule = doctor && await DoctorSchedule.findOne({
        where: {
            doctorId: doctor.id,
            dayOfWeek,
            isAvailable: true
        }
    });

    if (!schedule) {
        return {
            schedule: null,
            availableSlots: [],
            bookedSlots: []
        };
    }

    // Get all booked appointments for this doctor on this date
    const bookedAppointments = await Appointments.findAll({
        where: {
            doctorId,
            appointmentDate: date,
            status: {
                [Op.notIn]: ['cancelled']
            }
        },
        attributes: ['appointmentTime', 'duration']
    });

    // Generate all possible slots
    const allSlots = generateTimeSlots(
        schedule.startTime,
        schedule.endTime,
        schedule.duration
    );

    // Mark which slots are booked
    const bookedTimes = bookedAppointments.map(apt => apt.appointmentTime);

    const availableSlots = allSlots.filter(slot =>
        !bookedTimes.includes(slot.time) && !isPast(date, slot.time)
    );

    return {
        schedule: {
            dayOfWeek: schedule.dayOfWeek,
            isAvailable: schedule.isAvailable,
            startTime: schedule.startTime,
            endTime: schedule.endTime,
            duration: schedule.duration,
            price: schedule.price
        },
        availableSlots,
        bookedSlots: bookedTimes.map(time => ({ time }))
    };
}

function generateTimeSlots(startTime, endTime, duration) {
    const slots = [];
    const start = parseTime(startTime);
    const end = parseTime(endTime);

    let current = start;
    while (current < end) {
        const slotEnd = current + duration;
        if (slotEnd <= end) {
            slots.push({
                time: formatTime(current),
                startMinutes: current,
                endMinutes: slotEnd
            });
        }
        current = slotEnd;
    }

    return slots;
}

// The patient is always the actor: nobody books on behalf of another user
async function bookAppointment(actor, appointmentData) {
    requireUser(actor);

    const { doctorId, appointmentDate, appointmentTime, isNzok, isInitial } = appointmentData;
    const patientId = actor.id;

    if (isPast(appointmentDate, appointmentTime)) {
        throw badRequest('Cannot book appointments in the past');
    }

    const doctor = await getBookableDoctor(doctorId);

    if (!doctor) {
        throw notFound('Doctor not found');
    }

    // Use a transaction with proper isolation level
    const result = await sequelize.transaction({
        isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED
    }, async (t) => {

        // 1. Check if doctor has schedule for this day/time
        const dayOfWeek = getDayOfWeek(appointmentDate);

        const schedule = await DoctorSchedule.findOne({
            where: {
                doctorId,
                dayOfWeek,
                isAvailable: true
            },
            transaction: t,
            lock: t.LOCK.UPDATE // Row-level lock
        });

        if (!schedule) {
            throw badRequest('Doctor is not available on this day');
        }

        // 2. Validate time is within schedule
        const requestedTime = parseTime(appointmentTime);
        const scheduleStart = parseTime(schedule.startTime);
        const scheduleEnd = parseTime(schedule.endTime);

        if (requestedTime < scheduleStart || requestedTime >= scheduleEnd) {
            throw badRequest('Selected time is outside doctor\'s working hours');
        }

        // The time must be the start of a slot, so appointments of one doctor cannot overlap
        const slotTime = appointmentTime.length === 5 ? `${appointmentTime}:00` : appointmentTime;
        const slots = generateTimeSlots(schedule.startTime, schedule.endTime, schedule.duration);

        if (!slots.some((slot) => slot.time === slotTime)) {
            throw badRequest('Selected time is not one of the doctor\'s time slots');
        }

        // 3. Check for conflicts with existing appointments
        const conflictingAppointment = await Appointments.findOne({
            where: {
                doctorId,
                appointmentDate,
                appointmentTime: slotTime,
                status: {
                    [Op.notIn]: ['cancelled']
                }
            },
            transaction: t,
            lock: t.LOCK.UPDATE // Lock the row if exists
        });

        if (conflictingAppointment) {
            throw conflict('Time slot is already booked');
        }

        // 4. Check patient doesn't have overlapping appointment
        const patientConflict = await Appointments.findOne({
            where: {
                patientId,
                appointmentDate,
                appointmentTime: slotTime,
                status: {
                    [Op.notIn]: ['cancelled']
                }
            },
            transaction: t
        });

        if (patientConflict) {
            throw conflict('You already have an appointment at this time');
        }

        // 5. Create the appointment
        const appointment = await Appointments.create({
            doctorId,
            patientId,
            appointmentDate,
            appointmentTime: slotTime,
            duration: schedule.duration,
            price: schedule.price,
            isNzok: isNzok || false,
            isInitial,
            status: 'confirmed'
        }, { transaction: t });

        return appointment;
    }).catch((error) => {
        // Another patient took the slot between the check and the insert
        if (error instanceof UniqueConstraintError) {
            throw conflict('Time slot is already booked');
        }

        throw error;
    });

    // The appointment is already saved, so a failed email must not be reported as a failed booking
    try {
        await sendAppointmentConfirmationEmail(actor.email, doctor.User?.username, appointmentDate, appointmentTime);
    } catch (error) {
        console.error('Failed to send appointment confirmation email: ', error.code ?? error.name);
    }

    return result;
}

async function cancelAppointment(appointmentId, actor, reason) {
    requireUser(actor);

    const appointment = await Appointments.findByPk(appointmentId);

    if (!appointment) {
        throw notFound('Appointment not found');
    }

    const isOwner = appointment.patientId === actor.id;
    let isDoctorOfAppointment = false;

    if (!isOwner && actor.role === 'doctor') {
        const doctor = await getDoctorForUser(actor.id);
        isDoctorOfAppointment = !!doctor && doctor.id === appointment.doctorId;
    }

    if (!isOwner && !isDoctorOfAppointment && !isAdmin(actor)) {
        throw forbidden('You are not authorized to cancel this appointment');
    }

    if (appointment.status === 'cancelled') {
        throw conflict('Appointment is already cancelled');
    }

    // Check if appointment is in the past
    if (isPast(appointment.appointmentDate, appointment.appointmentTime)) {
        throw badRequest('Cannot cancel past appointments');
    }

    await appointment.update({
        status: 'cancelled',
        cancelledAt: new Date(),
        cancelledBy: actor.id,
        cancellationReason: reason
    });

    return appointment;
}

function parseTime(timeStr) {
    const [hours, minutes] = timeStr.split(':').map(Number);
    return hours * 60 + minutes;
}

function formatTime(minutes) {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:00`;
}

async function getAppointmentsForPatient(actor, patientId, status) {
    requireUser(actor);

    // Users can only view their own appointments (or admin)
    if (actor.id !== patientId && !isAdmin(actor)) {
        throw forbidden('You are not authorized to view these appointments');
    }

    const now = nowInClinic();
    const todayStr = now.toISODate();
    const currentTimeStr = now.toFormat('HH:mm:ss');

    // Filter for upcoming appointments only
    const whereClause = {
        patientId,
        [Op.or]: [
            {
                appointmentDate: {
                    [Op.gt]: todayStr
                }
            },
            {
                [Op.and]: [
                    { appointmentDate: todayStr },
                    { appointmentTime: { [Op.gte]: currentTimeStr } }
                ]
            }
        ]
    };

    // Handle status filtering
    if (status) {
        // If status is explicitly provided, use it (including 'cancelled')
        whereClause.status = status;
    } else {
        // Exclude cancelled appointments by default
        whereClause.status = {
            [Op.notIn]: ['cancelled']
        };
    }

    const appointments = await Appointments.findAll({
        where: whereClause,
        include: [
            {
                model: Doctor,
                as: 'Doctor',
                attributes: ['id', 'userId'],
                include: [{
                    model: User,
                    as: 'User',
                    attributes: ['username', 'email']
                }]
            }
        ],
        attributes: ['id', 'patientId', 'doctorId', 'isInitial', 'appointmentDate', 'appointmentTime', 'status', 'price'],
        order: [['appointmentDate', 'ASC'], ['appointmentTime', 'ASC']]
    });

    const payload = appointments.map((app) => {
        const appointmentData = app.get({plain: true}); 

        return {
            id: appointmentData.id,
            doctorId: appointmentData.doctorId,
            username: appointmentData.Doctor?.User?.username,
            email: appointmentData.Doctor?.User?.email,
            appointmentDate: appointmentData.appointmentDate,
            appointmentTime: appointmentData.appointmentTime,
            status: appointmentData.status,
            isInitial: appointmentData.isInitial
        };
    }); 

    return payload;
}

async function getAppointmentsForDoctor(actor, doctorUserId, filter = 'all') {
    // Only the doctor themself may view their upcoming appointments
    requireRole(actor, 'doctor');

    if (actor.id !== doctorUserId) {
        throw forbidden('You are not authorized to view these appointments');
    }

    const doctor = await getDoctorForUser(doctorUserId);
    if (!doctor) {
        throw notFound('Doctor not found');
    }

    const now = nowInClinic();
    const todayStr = now.toISODate();
    const currentTimeStr = now.toFormat('HH:mm:ss');

    let dateFilter = {};

    switch (filter) {
        case 'today':
            dateFilter = {
                appointmentDate: todayStr,
                appointmentTime: { [Op.gte]: currentTimeStr }
            };
            break;
        case 'week':
            const nextWeekStr = now.plus({days: 7}).toISODate();
            dateFilter = {
                [Op.or]: [
                    {
                        appointmentDate: {
                            [Op.gt]: todayStr
                        }
                    },
                    {
                        [Op.and]: [
                            { appointmentDate: todayStr },
                            { appointmentTime: { [Op.gte]: currentTimeStr } }
                        ]
                    }
                ],
                appointmentDate: {
                    [Op.lte]: nextWeekStr
                }
            };
            break;
        case 'month':
            const nextMonthStr = now.plus({months: 1}).toISODate();
            dateFilter = {
                [Op.or]: [
                    {
                        appointmentDate: {
                            [Op.gt]: todayStr
                        }
                    },
                    {
                        [Op.and]: [
                            { appointmentDate: todayStr },
                            { appointmentTime: { [Op.gte]: currentTimeStr } }
                        ]
                    }
                ],
                appointmentDate: {
                    [Op.lte]: nextMonthStr
                }
            };
            break;
        case 'all':
        default:
            // All upcoming appointments
            dateFilter = {
                [Op.or]: [
                    {
                        appointmentDate: {
                            [Op.gt]: todayStr
                        }
                    },
                    {
                        [Op.and]: [
                            { appointmentDate: todayStr },
                            { appointmentTime: { [Op.gte]: currentTimeStr } }
                        ]
                    }
                ]
            };
            break;
    }

    const whereClause = {
        ...dateFilter,
        status: {
            [Op.notIn]: ['cancelled'] // Exclude cancelled appointments
        }
    };

    const appointments = await Appointments.findAll({
        where: whereClause,
        include: [
            { model: Doctor, as: 'Doctor', where: { userId: doctorUserId }, attributes: ['id', 'userId'] },
            {
                model: User,
                as: 'User',
                attributes: ['id', 'username', 'email']
            }
        ],
        attributes: ['id', 'patientId', 'isInitial', 'appointmentDate', 'appointmentTime', 'status'],
        order: [['appointmentDate', 'ASC'], ['appointmentTime', 'ASC']]
    });

    const payload = appointments.map((appointment) => {
        const appointmentData = appointment.get({ plain: true });

        return {
            id: appointmentData.id,
            patientId: appointmentData.User.id,
            username: appointmentData.User.username,
            email: appointmentData.User.email,
            appointmentDate: appointmentData.appointmentDate,
            appointmentTime: appointmentData.appointmentTime,
            status: appointmentData.status,
            isInitial: appointmentData.isInitial
        };
    });

    return payload;
}

module.exports = {
    createAppointment,
    getAvailableSlots,
    bookAppointment,
    cancelAppointment,
    getAppointmentsForPatient,
    getAppointmentsForDoctor
}