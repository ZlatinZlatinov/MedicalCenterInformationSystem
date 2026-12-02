require('./setup');
const { test, beforeEach, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const { UniqueConstraintError } = require('sequelize');
const { sequelize } = require('../src/config/db');
const Doctor = require('../src/models/Doctor');
const DoctorSchedule = require('../src/models/DoctorSchedule');
const service = require('../src/services/doctorSchedule');

const DOCTOR = { id: 'doctor-1', role: 'doctor' };
const WEEK = [
    { dayOfWeek: 'Monday', isAvailable: true, startTime: '09:00', endTime: '12:00' },
    { dayOfWeek: 'Tuesday', isAvailable: false, startTime: null, endTime: null }
];
const REFUSED = [
    ['a guest', undefined, {}, 401], ['a patient', { id: 'patient-1', role: 'user' }, {}, 403], ['an administrator', { id: 'a', role: 'admin' }, {}, 403],
    ['a doctor without a profile', DOCTOR, null, 403], ['a doctor who is not approved', DOCTOR, { id: 1, isActive: false }, 403]
];
let profile, rows;

beforeEach(() => {
    profile = { id: 1, isActive: true };
    rows = [];
    mock.method(Doctor, 'findOne', async () => profile);
    mock.method(sequelize, 'transaction', async (options, run) => run({}));
    mock.method(DoctorSchedule, 'destroy', async () => {});
    mock.method(DoctorSchedule, 'create', async (values) => { rows.push(values); });
    mock.method(DoctorSchedule, 'findAll', async () => rows);
});

afterEach(() => mock.restoreAll());

test('AC-5 saving a week creates one record for each day, for the profile of the signed-in doctor', async () => {
    assert.deepEqual(await service.createScheduleForAllDays(DOCTOR, WEEK, 30, false, 20), { message: 'Created!' });
    const common = { doctorId: 1, duration: 30, isFree: false, price: 20 };
    assert.deepEqual(rows, [{ ...common, ...WEEK[0] }, { ...common, ...WEEK[1] }]);
    assert.deepEqual(Doctor.findOne.mock.calls[0].arguments[0].where, { userId: 'doctor-1' });
});

for (const [name, actor, stored, statusCode] of REFUSED) {
    test(`AC-5 saving a schedule is refused with ${statusCode} for ${name}, and nothing is saved`, async () => {
        profile = stored;
        await assert.rejects(service.createScheduleForAllDays(actor, WEEK, 30, false, 20), { statusCode });
        assert.deepEqual(rows, []);
    });
}

test('AC-5 saving removes the old week of this doctor first, all in one transaction', async () => {
    const transaction = { id: 'transaction-1' };
    const order = [];
    sequelize.transaction.mock.mockImplementation(async (options, run) => run(transaction));
    DoctorSchedule.destroy.mock.mockImplementation(async (options) => { order.push(['destroy', options.where, options.transaction]); });
    DoctorSchedule.create.mock.mockImplementation(async ({ dayOfWeek }, options) => { order.push(['create', dayOfWeek, options.transaction]); });

    await service.createScheduleForAllDays(DOCTOR, WEEK, 30, false, 20);
    assert.deepEqual(order, [['destroy', { doctorId: 1 }, transaction], ['create', 'Monday', transaction], ['create', 'Tuesday', transaction]]);
});

test('AC-5 a schedule saved twice at once is a 409 with a sentence; another error is passed on', async () => {
    DoctorSchedule.create.mock.mockImplementation(async () => { throw new UniqueConstraintError({}); });
    await assert.rejects(service.createScheduleForAllDays(DOCTOR, WEEK, 30, false, 20), { statusCode: 409, message: /just changed/ });

    const failure = new Error('connection lost');
    DoctorSchedule.create.mock.mockImplementation(async () => { throw failure; });
    await assert.rejects(service.createScheduleForAllDays(DOCTOR, WEEK, 30, false, 20), failure);
});

const row = (values) => ({ ...values, get: (key) => (typeof key === 'string' ? values[key] : values) });

test('AC-5 a doctor reads the saved week, Monday first', async () => {
    const day = (dayOfWeek, startTime) => ({ dayOfWeek, isAvailable: true, startTime, endTime: '17:00:00' });
    const saved = [day('Wednesday', '10:00:00'), day('Monday', '09:00:00'), day('Friday', '11:00:00')];
    rows = saved.map((values) => row({ id: 1, doctorId: 1, duration: 30, isFree: false, price: '20.00', ...values }));

    assert.deepEqual(await service.getScheduleForDoctor(DOCTOR), {
        duration: 30, isFree: false, price: '20.00', weekDays: [saved[1], saved[0], saved[2]]
    });
    assert.equal(DoctorSchedule.findAll.mock.calls[0].arguments[0].where.doctorId, 1);
});

test('AC-5 a doctor without a saved week reads an empty one', async () => {
    assert.deepEqual((await service.getScheduleForDoctor(DOCTOR)).weekDays, []);
});

for (const [name, actor, stored, statusCode] of REFUSED) {
    test(`AC-5 reading a schedule is refused with ${statusCode} for ${name}`, async () => {
        profile = stored;
        assert.equal(typeof service.getScheduleForDoctor, 'function');
        await assert.rejects(async () => service.getScheduleForDoctor(actor), { statusCode });
        assert.equal(DoctorSchedule.findAll.mock.callCount(), 0);
    });
}
