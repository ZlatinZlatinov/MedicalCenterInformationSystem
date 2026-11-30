require('./setup');
const { test, beforeEach, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const { UniqueConstraintError } = require('sequelize');
const { sequelize } = require('../src/config/db');
const { transporter } = require('../src/config/mail');
const Appointments = require('../src/models/Appointment');
const Doctor = require('../src/models/Doctor');
const DoctorSchedule = require('../src/models/DoctorSchedule');
const { bookAppointment, cancelAppointment, getAvailableSlots } = require('../src/services/appointmentsService');

// Monday, 10:30 in Sofia, 08:30 UTC
const NOW = new Date('2026-11-30T08:30:00Z');
const PATIENT = { id: 'patient-1', email: 'p@example.bg', role: 'user' };
const SCHEDULE = { dayOfWeek: 'Monday', isAvailable: true, startTime: '08:00:00', endTime: '12:30:00', duration: 60, price: '20.00' };
const BOOKING = { doctorId: 1, appointmentDate: '2026-12-07', appointmentTime: '09:00' };

let doctor, schedule, existing, create, sendMail;

beforeEach(() => {
    mock.timers.enable({ apis: ['Date'], now: NOW });
    doctor = { id: 1, User: { username: 'Ivan' } };
    schedule = SCHEDULE;
    existing = { slot: null, patient: null };
    mock.method(sequelize, 'transaction', async (options, run) => run({ LOCK: { UPDATE: 'UPDATE' } }));
    mock.method(Doctor, 'findOne', async () => doctor);
    mock.method(DoctorSchedule, 'findOne', async () => schedule);
    mock.method(Appointments, 'findOne', async ({ where }) => where.doctorId ? existing.slot : existing.patient);
    mock.method(Appointments, 'findAll', async () => [{ appointmentTime: '11:00:00', duration: 60 }]);
    create = mock.method(Appointments, 'create', async (values) => ({ id: 7, ...values }));
    sendMail = mock.method(transporter, 'sendMail', async () => {});
    mock.method(console, 'error', () => {});
    mock.method(console, 'log', () => {});
});

afterEach(() => {
    mock.restoreAll();
    mock.timers.reset();
});

async function assertRefused(booking, statusCode, message) {
    await assert.rejects(bookAppointment(PATIENT, { ...BOOKING, ...booking }), { statusCode, message });
    assert.equal(create.mock.callCount(), 0);
    assert.equal(sendMail.mock.callCount(), 0);
}

test('booking creates a confirmed appointment for the actor, never for a given patientId', async () => {
    await bookAppointment(PATIENT, { ...BOOKING, patientId: 'someone-else', isInitial: true });
    assert.deepEqual(create.mock.calls[0].arguments[0], {
        doctorId: 1,
        patientId: 'patient-1',
        appointmentDate: '2026-12-07',
        appointmentTime: '09:00:00',
        duration: 60,
        price: '20.00',
        isNzok: false,
        isInitial: true,
        status: 'confirmed'
    });
});

test('booking without an actor is refused with 401', async () => {
    await assert.rejects(bookAppointment(undefined, BOOKING), { statusCode: 401 });
    assert.equal(create.mock.callCount(), 0);
});

test('AC-1 booking a reserved slot is refused with 409 and creates no row', async () => {
    existing.slot = { id: 3 };
    await assertRefused({}, 409, 'Time slot is already booked');
});

test('AC-1 losing the race for a slot is refused with 409', async () => {
    create.mock.mockImplementation(async () => { throw new UniqueConstraintError({}); });
    await assert.rejects(bookAppointment(PATIENT, BOOKING), { statusCode: 409, message: 'Time slot is already booked' });
});

test('an unexpected database error is passed on', async () => {
    create.mock.mockImplementation(async () => { throw new Error('connection lost'); });
    await assert.rejects(bookAppointment(PATIENT, BOOKING), { message: 'connection lost' });
});

test('a patient with another appointment at the same time is refused with 409', async () => {
    existing.patient = { id: 4 };
    await assertRefused({}, 409, 'You already have an appointment at this time');
});

test('AC-19 a past date is refused', async () => {
    await assertRefused({ appointmentDate: '2026-11-23' }, 400, 'Cannot book appointments in the past');
});

test('AC-19 a past time today is judged by the clock of the clinic, not of the server', async () => {
    // 10:00 in Sofia has passed, 10:00 UTC has not
    await assertRefused({ appointmentDate: '2026-11-30', appointmentTime: '10:00' }, 400, 'Cannot book appointments in the past');
});

test('a later slot today can be booked', async () => {
    await bookAppointment(PATIENT, { ...BOOKING, appointmentDate: '2026-11-30', appointmentTime: '11:00' });
    assert.equal(create.mock.callCount(), 1);
});

for (const appointmentTime of ['09:07', '09:00:30', '12:00']) {
    test(`AC-19 ${appointmentTime} is inside working hours but not a slot`, async () => {
        await assertRefused({ appointmentTime }, 400, 'Selected time is not one of the doctor\'s time slots');
    });
}

for (const appointmentTime of ['07:00', '12:30']) {
    test(`AC-19 ${appointmentTime} is outside working hours`, async () => {
        await assertRefused({ appointmentTime }, 400, 'Selected time is outside doctor\'s working hours');
    });
}

test('AC-19 a day without a schedule is refused', async () => {
    schedule = null;
    await assertRefused({}, 400, 'Doctor is not available on this day');
});

test('AC-19 a missing or inactive doctor is refused with 404', async () => {
    doctor = null;
    await assertRefused({}, 404, 'Doctor not found');
    assert.deepEqual(Doctor.findOne.mock.calls[0].arguments[0].where, { id: 1, isActive: true });
});

test('the confirmation email goes to the actor with the escaped name from the database', async () => {
    doctor.User.username = '<b>Ivan & "Co"</b>';
    await bookAppointment(PATIENT, { ...BOOKING, doctorName: 'Forged' });
    const { to, html } = sendMail.mock.calls[0].arguments[0];
    assert.equal(to, 'p@example.bg');
    assert.match(html, /Dr\. &lt;b&gt;Ivan &amp; &quot;Co&quot;&lt;\/b&gt;/);
    assert.doesNotMatch(html, /Forged/);
});

test('a failed email does not fail the booking', async () => {
    sendMail.mock.mockImplementation(async () => { throw new Error('smtp down'); });
    assert.equal((await bookAppointment(PATIENT, BOOKING)).id, 7);
});

test('available slots leave out booked ones', async () => {
    const { availableSlots, bookedSlots } = await getAvailableSlots(1, '2026-12-07');
    assert.deepEqual(availableSlots.map((s) => s.time), ['08:00:00', '09:00:00', '10:00:00']);
    assert.deepEqual(bookedSlots, [{ time: '11:00:00' }]);
});

test('AC-19 available slots leave out past ones', async () => {
    Appointments.findAll.mock.mockImplementation(async () => []);
    assert.deepEqual((await getAvailableSlots(1, '2026-11-30')).availableSlots.map((s) => s.time), ['11:00:00']);
    assert.deepEqual((await getAvailableSlots(1, '2026-11-23')).availableSlots, []);
});

const NO_SLOTS = { schedule: null, availableSlots: [], bookedSlots: [] };

test('AC-19 an inactive doctor has no available slots', async () => {
    doctor = null;
    assert.deepEqual(await getAvailableSlots(1, '2026-12-07'), NO_SLOTS);
});

test('a day without a schedule has no available slots', async () => {
    schedule = null;
    assert.deepEqual(await getAvailableSlots(1, '2026-12-07'), NO_SLOTS);
});

// dateTime is null, as in seeded rows: bulkCreate skips the hook that fills it
function stored(values = {}) {
    const appointment = {
        id: 7, doctorId: 1, patientId: 'patient-1', status: 'confirmed', dateTime: null,
        appointmentDate: '2026-12-07', appointmentTime: '09:00:00',
        update: mock.fn(async (changes) => Object.assign(appointment, changes)),
        ...values
    };
    mock.method(Appointments, 'findByPk', async () => appointment);
    return appointment;
}

test('AC-4 a patient cancels their upcoming appointment, also without dateTime', async () => {
    const appointment = stored();
    await cancelAppointment(7, PATIENT, 'ill');
    assert.equal(appointment.status, 'cancelled');
    assert.equal(appointment.cancelledBy, 'patient-1');
    assert.equal(appointment.cancellationReason, 'ill');
});

test('a past appointment cannot be cancelled', async () => {
    const appointment = stored({ appointmentDate: '2026-11-30', appointmentTime: '10:00:00' });
    await assert.rejects(cancelAppointment(7, PATIENT), { statusCode: 400, message: 'Cannot cancel past appointments' });
    assert.equal(appointment.update.mock.callCount(), 0);
});

test('a cancelled appointment cannot be cancelled again', async () => {
    stored({ status: 'cancelled' });
    await assert.rejects(cancelAppointment(7, PATIENT), { statusCode: 409 });
});

test('a missing appointment is 404', async () => {
    mock.method(Appointments, 'findByPk', async () => null);
    await assert.rejects(cancelAppointment(7, PATIENT), { statusCode: 404 });
});

test('AC-17 another patient cannot cancel', async () => {
    const appointment = stored();
    await assert.rejects(cancelAppointment(7, { id: 'patient-2', role: 'user' }), { statusCode: 403 });
    assert.equal(appointment.update.mock.callCount(), 0);
});

test('only the doctor of the appointment may cancel it', async () => {
    const appointment = stored();
    doctor = { id: 2 };
    await assert.rejects(cancelAppointment(7, { id: 'doctor-2', role: 'doctor' }), { statusCode: 403 });
    doctor = { id: 1 };
    await cancelAppointment(7, { id: 'doctor-1', role: 'doctor' });
    assert.equal(appointment.status, 'cancelled');
});
