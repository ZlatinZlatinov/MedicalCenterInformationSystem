require('./setup');
const { test, beforeEach, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const { sequelize } = require('../src/config/db');
const { transporter } = require('../src/config/mail');
const { createToken } = require('../src/utils/jwt');
const Appointments = require('../src/models/Appointment');
const Doctor = require('../src/models/Doctor');
const DoctorSchedule = require('../src/models/DoctorSchedule');
const { handleLine } = require('../../mcp-server/protocol');

// The real tools and services run; only the models are replaced
const row = (values) => ({ ...values, get: () => values });
const BOOKING = { doctorId: 1, date: '2099-12-07', time: '09:00' };
let booked, stored;

const signIn = (role = 'user', id = 'patient-1') => {
    process.env.MCP_TOKEN = createToken({ id, email: 'p@example.bg', role, username: 'p' });
};

beforeEach(() => {
    signIn();
    booked = null;
    stored = {
        id: 7, doctorId: 1, patientId: 'patient-1', status: 'confirmed', appointmentDate: '2099-12-07', appointmentTime: '09:00:00',
        update: mock.fn(async (changes) => Object.assign(stored, changes))
    };
    mock.method(sequelize, 'transaction', async (options, run) => run({ LOCK: { UPDATE: 'UPDATE' } }));
    mock.method(Doctor, 'findOne', async () => ({ id: 1, User: { username: 'Ivan' } }));
    mock.method(Doctor, 'findAll', async () => [row({
        id: 1, profilePicture: 'x.jpg', experience: 5, User: { username: 'Ivan' }, Department: { name: 'Cardiology' },
        Specialties: [{ name: 'Cardiologist', DoctorSpecialty: { isPrimary: true } }]
    })]);
    mock.method(DoctorSchedule, 'findOne', async () => ({ startTime: '08:00:00', endTime: '10:00:00', duration: 60, price: '20.00' }));
    mock.method(Appointments, 'findOne', async () => booked);
    mock.method(Appointments, 'findAll', async () => []);
    mock.method(Appointments, 'findByPk', async () => stored);
    mock.method(Appointments, 'create', async (values) => ({ id: 8, ...values }));
    mock.method(transporter, 'sendMail', async () => {});
    mock.method(console, 'error', () => {});
    mock.method(console, 'log', () => {});
});

afterEach(() => {
    mock.restoreAll();
    delete process.env.MCP_TOKEN;
});

async function call(name, args) {
    const { result } = await handleLine(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }));
    const [{ text }] = result.content;
    return { isError: result.isError, text, data: result.isError ? null : JSON.parse(text) };
}

test('AC-7 list_doctors returns the active doctors from the service', async () => {
    const { data } = await call('list_doctors', { specialty: 'Cardiologist' });
    assert.deepEqual(data, [{
        doctorId: 1, name: 'Ivan', department: 'Cardiology', specialty: 'Cardiologist', specialties: ['Cardiologist'], experienceYears: 5
    }]);
    const query = Doctor.findAll.mock.calls[0].arguments[0];
    assert.deepEqual(query.where, { isActive: true });
    assert.deepEqual(query.include[2].where, { name: 'Cardiologist' });
});

test('list_doctors works without arguments', async () => {
    assert.equal((await call('list_doctors')).data.length, 1);
});

test('check_available_slots returns the free slots', async () => {
    Appointments.findAll.mock.mockImplementation(async () => [{ appointmentTime: '08:00:00' }]);
    const { data } = await call('check_available_slots', { doctorId: 1, date: '2099-12-07' });
    assert.deepEqual(data, { doctorId: 1, date: '2099-12-07', durationMinutes: 60, price: '20.00', availableSlots: ['09:00'] });
});

test('check_available_slots returns an empty list on a day without a schedule', async () => {
    DoctorSchedule.findOne.mock.mockImplementation(async () => null);
    const { data } = await call('check_available_slots', { doctorId: 1, date: '2099-12-07' });
    assert.deepEqual(data.availableSlots, []);
});

test('AC-21 list_my_appointments asks only for the rows of the user of the token', async () => {
    Appointments.findAll.mock.mockImplementation(async () => [row({
        id: 7, doctorId: 1, appointmentDate: '2099-12-07', appointmentTime: '09:00:00', status: 'confirmed',
        Doctor: { User: { username: 'Ivan', email: 'doctor@example.bg' } }
    })]);
    const { data, text } = await call('list_my_appointments', { status: 'confirmed' });
    assert.deepEqual(data, [{ appointmentId: 7, doctorId: 1, doctorName: 'Ivan', date: '2099-12-07', time: '09:00', status: 'confirmed' }]);
    assert.doesNotMatch(text, /@/);
    const { where } = Appointments.findAll.mock.calls[0].arguments[0];
    assert.equal(where.patientId, 'patient-1');
    assert.equal(where.status, 'confirmed');
});

test('AC-21 list_my_appointments does not take the ID of another patient', async () => {
    assert.ok((await call('list_my_appointments', { patientId: 'patient-2' })).isError);
    assert.equal(Appointments.findAll.mock.callCount(), 0);
});

test('book_appointment books for the user of the token', async () => {
    const { data } = await call('book_appointment', { ...BOOKING, isInitial: true });
    assert.deepEqual(data, { appointmentId: 8, doctorId: 1, date: '2099-12-07', time: '09:00', price: '20.00', status: 'confirmed' });
    assert.equal(Appointments.create.mock.calls[0].arguments[0].patientId, 'patient-1');
    assert.equal(transporter.sendMail.mock.callCount(), 1);
});

test('AC-16 book_appointment for a reserved slot is an error result and adds no row', async () => {
    booked = { id: 3 };
    const { isError, text } = await call('book_appointment', BOOKING);
    assert.ok(isError);
    assert.equal(text, 'Time slot is already booked');
    assert.equal(Appointments.create.mock.callCount(), 0);
});

for (const [name, changes] of [['a past date', { date: '2020-01-06' }], ['a time that is not a slot', { time: '09:07' }]]) {
    test(`AC-19 book_appointment for ${name} is an error result`, async () => {
        assert.ok((await call('book_appointment', { ...BOOKING, ...changes })).isError);
        assert.equal(Appointments.create.mock.callCount(), 0);
    });
}

test('AC-19 book_appointment with an inactive doctor is an error result', async () => {
    Doctor.findOne.mock.mockImplementation(async () => null);
    assert.equal((await call('book_appointment', BOOKING)).text, 'Doctor not found');
    assert.equal(Appointments.create.mock.callCount(), 0);
});

test('cancel_appointment cancels the own appointment', async () => {
    const { data } = await call('cancel_appointment', { appointmentId: 7, reason: 'ill' });
    assert.deepEqual(data, { appointmentId: 7, status: 'cancelled' });
    assert.equal(stored.cancelledBy, 'patient-1');
});

test('AC-17 cancel_appointment for another patient is an error result and changes nothing', async () => {
    signIn('user', 'patient-2');
    const { isError, text } = await call('cancel_appointment', { appointmentId: 7 });
    assert.ok(isError);
    assert.match(text, /not authorized/);
    assert.equal(stored.update.mock.callCount(), 0);
});

const CALLS = {
    list_doctors: {},
    check_available_slots: { doctorId: 1, date: '2099-12-07' },
    list_my_appointments: {},
    book_appointment: BOOKING,
    cancel_appointment: { appointmentId: 7 }
};

for (const [name, args] of Object.entries(CALLS)) {
    test(`AC-18 ${name} refuses a missing, an invalid and an admin token before any service runs`, async () => {
        delete process.env.MCP_TOKEN;
        assert.match((await call(name, args)).text, /MCP_TOKEN is not set/);
        process.env.MCP_TOKEN = 'abc';
        assert.match((await call(name, args)).text, /invalid or expired/);
        signIn('admin');
        assert.match((await call(name, args)).text, /administrator/);

        for (const query of [Doctor.findAll, Doctor.findOne, Appointments.findAll, Appointments.findByPk, Appointments.create]) {
            assert.equal(query.mock.callCount(), 0);
        }
    });
}

const BAD_ARGUMENTS = [
    ['list_doctors', [], 'object'],
    ['list_doctors', { specialty: 5 }, 'specialty'],
    ['list_doctors', { constructor: 'x' }, 'constructor'],
    ['check_available_slots', { doctorId: 1 }, 'date'],
    ['check_available_slots', { doctorId: 1, date: '2099-02-30' }, 'date'],
    ['check_available_slots', { doctorId: 1, date: '2099-13-01' }, 'date'],
    ['check_available_slots', { doctorId: 1, date: '01.12.2099' }, 'date'],
    ['check_available_slots', { doctorId: 0, date: '2099-12-07' }, 'doctorId'],
    ['check_available_slots', { doctorId: '1 OR 1=1', date: '2099-12-07' }, 'doctorId'],
    ['list_my_appointments', { status: 'all' }, 'status'],
    ['book_appointment', { ...BOOKING, time: '25:00' }, 'time'],
    ['book_appointment', { ...BOOKING, isInitial: 'yes' }, 'isInitial'],
    ['book_appointment', { ...BOOKING, patientId: 'patient-2' }, 'patientId'],
    ['cancel_appointment', { appointmentId: 1.5 }, 'appointmentId'],
    ['cancel_appointment', { appointmentId: 7, reason: 'x'.repeat(501) }, 'reason']
];

for (const [name, args, argument] of BAD_ARGUMENTS) {
    test(`${name} refuses ${JSON.stringify(args).slice(0, 60)}`, async () => {
        const { isError, text } = await call(name, args);
        assert.ok(isError);
        assert.ok(text.includes(argument));
        assert.equal(Appointments.create.mock.callCount(), 0);
        assert.equal(stored.update.mock.callCount(), 0);
    });
}

test('an unexpected error is hidden and only its name is logged', async () => {
    Doctor.findAll.mock.mockImplementation(async () => { throw new Error('SELECT secret'); });
    const { isError, text } = await call('list_doctors', {});
    assert.ok(isError);
    assert.equal(text, 'Something went wrong. Please try again later.');
    assert.deepEqual(console.error.mock.calls.map((c) => c.arguments.join(' ')), ['Tool list_doctors failed: Error']);
});
