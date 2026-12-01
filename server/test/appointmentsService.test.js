require('./setup');
const { test, beforeEach, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const { Op, UniqueConstraintError } = require('sequelize');
const { sequelize } = require('../src/config/db');
const { transporter } = require('../src/config/mail');
const Appointments = require('../src/models/Appointment');
const Doctor = require('../src/models/Doctor');
const DoctorSchedule = require('../src/models/DoctorSchedule');
const {
    bookAppointment, cancelAppointment, getAvailableSlots, getAppointmentsForPatient, getAppointmentsForDoctor
} = require('../src/services/appointmentsService');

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

// The doctor changed the duration after somebody booked 08:30: slots of 60 minutes now start at 08:00 and 09:00
test('a slot that overlaps a booked appointment is not offered', { todo: 'todo 10.10' }, async () => {
    Appointments.findAll.mock.mockImplementation(async () => [{ appointmentTime: '08:30:00', duration: 60 }]);
    const { availableSlots } = await getAvailableSlots(1, '2026-12-07');
    assert.deepEqual(availableSlots.map(({ time }) => time), ['10:00:00', '11:00:00']);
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

test('an administrator cancels any appointment', async () => {
    const appointment = stored();
    await cancelAppointment(7, { id: 'admin-1', role: 'admin' }, 'doctor is ill');
    assert.equal(appointment.status, 'cancelled');
    assert.equal(appointment.cancelledBy, 'admin-1');
    assert.deepEqual(appointment.cancelledAt, NOW);
});

test('a doctor without a profile, and a guest, cannot cancel', async () => {
    const appointment = stored();
    doctor = null;
    await assert.rejects(cancelAppointment(7, { id: 'doctor-3', role: 'doctor' }), { statusCode: 403 });
    await assert.rejects(cancelAppointment(7, undefined), { statusCode: 401 });
    assert.equal(appointment.update.mock.callCount(), 0);
});

test('booking stores the NZOK choice and keeps a time with seconds', async () => {
    await bookAppointment(PATIENT, { ...BOOKING, appointmentTime: '09:00:00', isNzok: true });
    const { isNzok, appointmentTime } = create.mock.calls[0].arguments[0];
    assert.deepEqual([isNzok, appointmentTime], [true, '09:00:00']);
});

test('booking a doctor whose user is missing still works', async () => {
    doctor = { id: 1 };
    assert.equal((await bookAppointment(PATIENT, BOOKING)).id, 7);
});

test('the log of a failed email has its code and no address', async () => {
    sendMail.mock.mockImplementation(async () => { throw Object.assign(new Error('p@example.bg refused'), { code: 'EENVELOPE' }); });
    await bookAppointment(PATIENT, BOOKING);
    assert.equal(console.error.mock.calls[0].arguments[1], 'EENVELOPE');
});

const row = (values) => ({ get: () => values });
const UPCOMING = [{ appointmentDate: { [Op.gt]: '2026-11-30' } }, {
    [Op.and]: [{ appointmentDate: '2026-11-30' }, { appointmentTime: { [Op.gte]: '10:30:00' } }]
}];
const NOT_CANCELLED = { [Op.notIn]: ['cancelled'] };

function found(...rows) {
    Appointments.findAll.mock.mockImplementation(async () => rows.map(row));
    return () => Appointments.findAll.mock.calls.at(-1).arguments[0].where;
}

test('AC-21 a patient lists their own upcoming appointments, without the cancelled ones', async () => {
    const where = found({
        id: 7, doctorId: 1, patientId: 'patient-1', appointmentDate: '2026-12-07', appointmentTime: '09:00:00', status: 'confirmed', isInitial: true,
        price: 20, Doctor: { User: { username: 'Ivan', email: 'd@example.bg' } }
    }, { id: 8, Doctor: null }, { id: 9, Doctor: {} });
    const [first, ...others] = await getAppointmentsForPatient(PATIENT, 'patient-1');

    assert.deepEqual(first, {
        id: 7, doctorId: 1, username: 'Ivan', email: 'd@example.bg', appointmentDate: '2026-12-07', appointmentTime: '09:00:00',
        status: 'confirmed', isInitial: true
    });
    assert.deepEqual(others.map((appointment) => appointment.username), [undefined, undefined]);
    assert.deepEqual(where(), { patientId: 'patient-1', [Op.or]: UPCOMING, status: NOT_CANCELLED });
});

test('a patient can ask for the cancelled ones', async () => {
    const where = found();
    await getAppointmentsForPatient(PATIENT, 'patient-1', 'cancelled');
    assert.equal(where().status, 'cancelled');
});

test('an administrator lists the appointments of a patient', async () => {
    const where = found();
    await getAppointmentsForPatient({ id: 'admin-1', role: 'admin' }, 'patient-1');
    assert.equal(where().patientId, 'patient-1');
});

for (const [actor, statusCode] of [[undefined, 401], [{ id: 'patient-2', role: 'user' }, 403], [{ id: 'doctor-1', role: 'doctor' }, 403]]) {
    test(`AC-21 the appointments of a patient are refused with ${statusCode} for ${actor?.id}`, async () => {
        await assert.rejects(getAppointmentsForPatient(actor, 'patient-1'), { statusCode });
        assert.equal(Appointments.findAll.mock.callCount(), 0);
    });
}

const DOCTOR = { id: 'doctor-1', role: 'doctor' };
const TODAY = { appointmentDate: '2026-11-30', appointmentTime: { [Op.gte]: '10:30:00' } };

for (const [filter, expected] of [
    ['today', TODAY],
    ['week', { [Op.or]: UPCOMING, appointmentDate: { [Op.lte]: '2026-12-07' } }],
    ['month', { [Op.or]: UPCOMING, appointmentDate: { [Op.lte]: '2026-12-30' } }],
    ['all', { [Op.or]: UPCOMING }], [undefined, { [Op.or]: UPCOMING }], ['unknown', { [Op.or]: UPCOMING }]
]) {
    test(`a doctor lists their own appointments, filter ${filter}`, async () => {
        const where = found({
            id: 7, appointmentDate: '2026-12-07', appointmentTime: '09:00:00', status: 'confirmed', isInitial: false,
            User: { id: 'patient-1', username: 'Petar', email: 'p@example.bg' }
        });
        assert.deepEqual(await getAppointmentsForDoctor(DOCTOR, 'doctor-1', filter), [{
            id: 7, patientId: 'patient-1', username: 'Petar', email: 'p@example.bg', appointmentDate: '2026-12-07', appointmentTime: '09:00:00',
            status: 'confirmed', isInitial: false
        }]);
        assert.deepEqual(where(), { ...expected, status: NOT_CANCELLED });
        assert.deepEqual(Appointments.findAll.mock.calls[0].arguments[0].include[0].where, { userId: 'doctor-1' });
    });
}

for (const [actor, statusCode] of [
    [undefined, 401], [PATIENT, 403], [{ id: 'admin-1', role: 'admin' }, 403], [{ id: 'doctor-2', role: 'doctor' }, 403]
]) {
    test(`the appointments of a doctor are refused with ${statusCode} for ${actor?.id}`, async () => {
        await assert.rejects(getAppointmentsForDoctor(actor, 'doctor-1'), { statusCode });
        assert.equal(Appointments.findAll.mock.callCount(), 0);
    });
}

test('the appointments of a doctor without a profile are 404', async () => {
    doctor = null;
    await assert.rejects(getAppointmentsForDoctor(DOCTOR, 'doctor-1'), { statusCode: 404 });
});
