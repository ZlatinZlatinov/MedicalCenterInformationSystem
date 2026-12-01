const { Transaction, UniqueConstraintError } = require('sequelize');
const { sequelize } = require('../config/db');
const DoctorSchedule = require('../models/DoctorSchedule');
const { requireRole, getDoctorForUser } = require('./authorization');
const { forbidden, conflict } = require('../utils/errors');

const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

// A doctor may only see and change the schedule of their own, approved doctor profile
async function getOwnProfile(actor) {
    requireRole(actor, 'doctor');

    const doctor = await getDoctorForUser(actor.id);

    if (!doctor) {
        throw forbidden('Only registered doctors can manage a schedule');
    }

    if (!doctor.isActive) {
        throw forbidden('Your doctor profile has not been approved yet');
    }

    return doctor;
}

// The form has one duration and price for the whole week, so those of the first day are returned
async function getScheduleForDoctor(actor) {
    const { id: doctorId } = await getOwnProfile(actor);

    const rows = await DoctorSchedule.findAll({ where: { doctorId } });
    const week = rows.toSorted((a, b) => DAYS_OF_WEEK.indexOf(a.dayOfWeek) - DAYS_OF_WEEK.indexOf(b.dayOfWeek));
    const { duration, isFree, price } = week[0] ?? {};

    return {
        duration,
        isFree,
        price,
        weekDays: week.map(({ dayOfWeek, isAvailable, startTime, endTime }) => ({ dayOfWeek, isAvailable, startTime, endTime }))
    };
}

// Replaces the whole week. Booked appointments are not changed.
async function createScheduleForAllDays(actor, weekDays, duration, isFree, price) {
    const { id: doctorId } = await getOwnProfile(actor);

    await sequelize.transaction({
        isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED
    }, async (transaction) => {
        await DoctorSchedule.destroy({ where: { doctorId }, transaction });

        for (const { dayOfWeek, isAvailable, startTime, endTime } of weekDays) {
            await DoctorSchedule.create({
                doctorId,
                dayOfWeek,
                isAvailable,
                startTime,
                endTime,
                duration,
                isFree,
                price
            }, { transaction });
        }
    }).catch((error) => {
        // The same doctor saved from two tabs at once
        if (error instanceof UniqueConstraintError) {
            throw conflict('Your schedule was just changed. Reload the page and try again.');
        }

        throw error;
    });

    return { message: "Created!" };
}

module.exports = {
    getScheduleForDoctor,
    createScheduleForAllDays
}
