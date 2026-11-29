const DoctorSchedule = require('../models/DoctorSchedule');
const { requireRole, getDoctorForUser } = require('./authorization');
const { forbidden } = require('../utils/errors');

async function createSchedule(scheduleData) {
    return DoctorSchedule.create(scheduleData);
}

async function createScheduleForAllDays(actor, weekDays, duration, isFree, price) {
    requireRole(actor, 'doctor');

    // A doctor may only create a schedule for their own, approved doctor profile
    const doctorDetails = await getDoctorForUser(actor.id);

    if (!doctorDetails) {
        throw forbidden('Only registered doctors can create a schedule');
    }

    if (!doctorDetails.isActive) {
        throw forbidden('Your doctor profile has not been approved yet');
    }

    const doctorId = doctorDetails.id;

    for (let { dayOfWeek, isAvailable, startTime, endTime } of weekDays) {
        await createSchedule({
            doctorId: doctorId,
            dayOfWeek,
            isAvailable,
            startTime,
            endTime,
            duration,
            isFree,
            price
        });
    }

    return { message: "Created!" };
}

module.exports = {
    createSchedule,
    createScheduleForAllDays
}