const { sequelize, resetDatabase, addUser, addDoctor, actorOf } = require('./setup');
const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const { UniqueConstraintError } = require('sequelize');
const { DateTime } = require('luxon');
const { getDayOfWeek } = require('../src/utils/clinicTime');
const migration = require('../src/migrations/013-unique-doctor-schedule-day');
const { bookAppointment, getAvailableSlots } = require('../src/services/appointmentsService');
const { createScheduleForAllDays, getScheduleForDoctor } = require('../src/services/doctorSchedule');

const { Appointments, doctors_schedule: DoctorSchedule } = sequelize.models;
const DAYS = ['Monday', 'Tuesday', 'Wednesday'];

before(resetDatabase);

const week = (startTime, endTime, days = DAYS) => days.map((dayOfWeek) => ({ dayOfWeek, isAvailable: true, startTime, endTime }));

const saved = async ({ doctor }) => (await DoctorSchedule.findAll({ where: { doctorId: doctor.id }, order: ['id'] }))
    .map(({ dayOfWeek, startTime, endTime }) => [dayOfWeek, startTime, endTime]);

test('AC-5 saving a week creates one record for each day in doctors_schedule', async () => {
    const owner = await addDoctor();
    await createScheduleForAllDays(owner.actor, week('09:00', '12:00'), 30, false, 20);
    assert.deepEqual(await saved(owner), DAYS.map((day) => [day, '09:00:00', '12:00:00']));
});

test('AC-5 saving twice leaves one record for each day, with the new hours', async () => {
    const owner = await addDoctor();
    await createScheduleForAllDays(owner.actor, week('09:00', '12:00'), 30, false, 20);
    await createScheduleForAllDays(owner.actor, week('13:00', '15:00'), 30, false, 20);
    assert.deepEqual((await saved(owner)).sort(), DAYS.map((day) => [day, '13:00:00', '15:00:00']));
});

test('AC-5 a failure on the third day leaves the old week unchanged', async () => {
    const owner = await addDoctor();
    await createScheduleForAllDays(owner.actor, week('09:00', '12:00'), 30, false, 20);
    await assert.rejects(createScheduleForAllDays(owner.actor, week('13:00', '15:00', ['Monday', 'Tuesday', 'Funday']), 30, false, 20));
    assert.deepEqual((await saved(owner)).sort(), DAYS.map((day) => [day, '09:00:00', '12:00:00']));
});

test('AC-5 after a change, the free slots follow the new hours', async () => {
    const owner = await addDoctor();
    const date = DateTime.now().plus({ days: 10 }).toISODate();
    const days = [getDayOfWeek(date)];
    await createScheduleForAllDays(owner.actor, week('09:00', '11:00', days), 60, false, 20);
    await createScheduleForAllDays(owner.actor, week('13:00', '15:00', days), 60, false, 20);
    const { availableSlots } = await getAvailableSlots(owner.doctor.id, date);
    assert.deepEqual(availableSlots.map((slot) => slot.time), ['13:00:00', '14:00:00']);
});

test('AC-5 the database refuses a second record of one doctor for one day', async () => {
    const { doctor } = await addDoctor();
    const values = { doctorId: doctor.id, dayOfWeek: 'Monday', startTime: '09:00', endTime: '12:00' };
    await DoctorSchedule.create(values);
    await assert.rejects(DoctorSchedule.create(values), UniqueConstraintError);
});

test('AC-5 the saved week is read back, Monday first', async () => {
    const { actor } = await addDoctor();
    await createScheduleForAllDays(actor, [
        ...week('08:00', '12:00', ['Saturday', 'Monday']), { dayOfWeek: 'Sunday', isAvailable: false, startTime: null, endTime: null }
    ], 45, true, 35);

    assert.deepEqual(await getScheduleForDoctor(actor), {
        duration: 45, isFree: true, price: '35.00',
        weekDays: [
            ...week('08:00:00', '12:00:00', ['Monday', 'Saturday']), { dayOfWeek: 'Sunday', isAvailable: false, startTime: null, endTime: null }
        ]
    });
});

test('AC-5 saving a new week changes no other doctor and no booked appointment', async () => {
    const [owner, other] = [await addDoctor(), await addDoctor()];
    const date = DateTime.now().plus({ days: 10 }).toISODate();
    const days = [getDayOfWeek(date)];
    await createScheduleForAllDays(owner.actor, week('09:00', '11:00', days), 60, false, 20);
    await createScheduleForAllDays(other.actor, week('09:00', '11:00', days), 60, false, 20);
    const { id } = await bookAppointment(actorOf(await addUser()), {
        doctorId: owner.doctor.id, appointmentDate: date, appointmentTime: '09:00', isInitial: true
    });
    const before = (await Appointments.findByPk(id)).get({ plain: true });

    await createScheduleForAllDays(owner.actor, week('13:00', '15:00', days), 30, false, 50);
    assert.deepEqual((await Appointments.findByPk(id)).get({ plain: true }), before);
    assert.deepEqual(await saved(other), [[days[0], '09:00:00', '11:00:00']]);
});

test('AC-5 migration 013 keeps the newest record of each doctor and day, and can be undone and run again', async () => {
    const queryInterface = sequelize.getQueryInterface();
    const [owner, other] = [await addDoctor(), await addDoctor()];
    const add = ({ doctor }, dayOfWeek, startTime) => DoctorSchedule.create({ doctorId: doctor.id, dayOfWeek, startTime, endTime: '18:00' });

    await migration.down(queryInterface, sequelize.Sequelize);
    for (const startTime of ['09:00', '11:00', '10:00']) {
        await add(owner, 'Monday', startTime);
    }
    await add(owner, 'Tuesday', '08:00');
    await add(other, 'Monday', '07:00');

    await migration.up(queryInterface, sequelize.Sequelize);
    assert.deepEqual(await saved(owner), [['Monday', '10:00:00', '18:00:00'], ['Tuesday', '08:00:00', '18:00:00']]);
    assert.deepEqual(await saved(other), [['Monday', '07:00:00', '18:00:00']]);
    await assert.rejects(add(owner, 'Monday', '12:00'), UniqueConstraintError);
});
