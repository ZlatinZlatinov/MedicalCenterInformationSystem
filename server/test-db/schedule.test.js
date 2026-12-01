const { sequelize, resetDatabase, addDoctor } = require('./setup');
const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const { UniqueConstraintError } = require('sequelize');
const { DateTime } = require('luxon');
const { getDayOfWeek } = require('../src/utils/clinicTime');
const { getAvailableSlots } = require('../src/services/appointmentsService');
const { createScheduleForAllDays } = require('../src/services/doctorSchedule');

const { doctors_schedule: DoctorSchedule } = sequelize.models;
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

// Written before the logic: todo 9.10
const todo = 'AC-5 is not implemented, todo 9.10.1 and 9.10.2';

test('AC-5 saving twice leaves one record for each day, with the new hours', { todo }, async () => {
    const owner = await addDoctor();
    await createScheduleForAllDays(owner.actor, week('09:00', '12:00'), 30, false, 20);
    await createScheduleForAllDays(owner.actor, week('13:00', '15:00'), 30, false, 20);
    assert.deepEqual((await saved(owner)).sort(), DAYS.map((day) => [day, '13:00:00', '15:00:00']));
});

test('AC-5 a failure on the third day leaves the old week unchanged', { todo }, async () => {
    const owner = await addDoctor();
    await createScheduleForAllDays(owner.actor, week('09:00', '12:00'), 30, false, 20);
    await assert.rejects(createScheduleForAllDays(owner.actor, week('13:00', '15:00', ['Monday', 'Tuesday', 'Funday']), 30, false, 20));
    assert.deepEqual((await saved(owner)).sort(), DAYS.map((day) => [day, '09:00:00', '12:00:00']));
});

test('AC-5 after a change, the free slots follow the new hours', { todo }, async () => {
    const owner = await addDoctor();
    const date = DateTime.now().plus({ days: 10 }).toISODate();
    const days = [getDayOfWeek(date)];
    await createScheduleForAllDays(owner.actor, week('09:00', '11:00', days), 60, false, 20);
    await createScheduleForAllDays(owner.actor, week('13:00', '15:00', days), 60, false, 20);
    const { availableSlots } = await getAvailableSlots(owner.doctor.id, date);
    assert.deepEqual(availableSlots.map((slot) => slot.time), ['13:00:00', '14:00:00']);
});

test('AC-5 the database refuses a second record of one doctor for one day', { todo }, async () => {
    const { doctor } = await addDoctor();
    const values = { doctorId: doctor.id, dayOfWeek: 'Monday', startTime: '09:00', endTime: '12:00' };
    await DoctorSchedule.create(values);
    await assert.rejects(DoctorSchedule.create(values), UniqueConstraintError);
});
