require('./setup');
const { test, before, after, beforeEach, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const session = require('../src/middlewares/session');
const { createToken } = require('../src/utils/jwt');
const { sequelize } = require('../src/config/db');
const { transporter } = require('../src/config/mail');
const Appointments = require('../src/models/Appointment');
const Doctor = require('../src/models/Doctor');
const DoctorSchedule = require('../src/models/DoctorSchedule');
const { appontintmentsController } = require('../src/controllers/appointmentsController');

const token = createToken({ id: 'patient-1', email: 'p@example.bg', role: 'user', username: 'p' });
const BODY = { doctorId: 1, doctorName: 'Ignored', appointmentDate: '2099-12-07', appointmentTime: '09:00' };
let server, existing, doctor;

before(async () => {
    const app = express();
    app.use(express.json());
    app.use(session());
    app.use('/', appontintmentsController);
    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
});

after(() => server.close());

beforeEach(() => {
    existing = null;
    doctor = { id: 1, User: { username: 'Ivan' } };
    mock.method(sequelize, 'transaction', async (options, run) => run({ LOCK: { UPDATE: 'UPDATE' } }));
    mock.method(Doctor, 'findOne', async () => doctor);
    mock.method(DoctorSchedule, 'findOne', async () => ({ startTime: '08:00:00', endTime: '12:00:00', duration: 60, price: '20.00' }));
    mock.method(Appointments, 'findOne', async () => existing);
    mock.method(Appointments, 'create', async (values) => ({ id: 7, ...values }));
    mock.method(transporter, 'sendMail', async () => {});
    mock.method(console, 'log', () => {});
});

afterEach(() => mock.restoreAll());

async function book(changes = {}) {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ...BODY, ...changes })
    });
    return { status: response.status, data: await response.json() };
}

test('POST /api/appointments books for the signed-in user and answers 201', async () => {
    const { status, data } = await book({ patientId: 'someone-else' });
    assert.equal(status, 201);
    assert.deepEqual(data, {
        message: 'Appointment booked successfully',
        appointment: { id: 7, doctorId: 1, appointmentDate: '2099-12-07', appointmentTime: '09:00:00', status: 'confirmed', price: '20.00' }
    });
    assert.equal(Appointments.create.mock.calls[0].arguments[0].patientId, 'patient-1');
});

test('AC-1 POST /api/appointments answers 409 for a reserved slot', async () => {
    existing = { id: 3 };
    const { status, data } = await book();
    assert.equal(status, 409);
    assert.equal(data.message, 'Time slot is already booked');
});

for (const [name, changes] of [['a past date', { appointmentDate: '2020-01-06' }], ['a time that is not a slot', { appointmentTime: '09:07' }]]) {
    test(`AC-19 POST /api/appointments answers 400 for ${name}`, async () => {
        assert.equal((await book(changes)).status, 400);
        assert.equal(Appointments.create.mock.callCount(), 0);
    });
}

test('AC-19 POST /api/appointments answers 404 for an inactive doctor', async () => {
    doctor = null;
    assert.equal((await book()).status, 404);
    assert.equal(Appointments.create.mock.callCount(), 0);
});
