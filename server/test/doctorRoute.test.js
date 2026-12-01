require('./setup');
const { test, beforeEach, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { startApp, USERS } = require('./helpers/app');
const { sequelize } = require('../src/config/db');
const { transporter } = require('../src/config/mail');
const Appointments = require('../src/models/Appointment');
const Doctor = require('../src/models/Doctor');
const DoctorSchedule = require('../src/models/DoctorSchedule');
const DoctorSpecialty = require('../src/models/DoctorSpecialty');

const request = startApp();
const uploads = path.join(process.cwd(), 'uploads');
const MONDAY = { dayOfWeek: 'Monday', isAvailable: true, startTime: '09:00', endTime: '12:00' };
const SCHEDULE = { duration: 30, isFree: false, price: 20, weekDays: [MONDAY] };
let doctor, saved, uploadedBefore;

beforeEach(() => {
    doctor = {
        isActive: false,
        get: () => ({ id: 1, User: { email: 'd@example.bg', username: 'Ivan' }, Specialties: [] }),
        update: mock.fn(async (changes) => Object.assign(doctor, changes)),
        User: { update: mock.fn(async () => {}) }
    };
    saved = [];
    uploadedBefore = new Set(fs.readdirSync(uploads));
    mock.method(Doctor, 'findOne', async () => doctor);
    mock.method(Doctor, 'findAll', async () => []);
    mock.method(Doctor, 'create', async (values) => ({ id: 9, ...values }));
    mock.method(DoctorSpecialty, 'bulkCreate', async () => {});
    mock.method(sequelize, 'transaction', async (options, run) => run({}));
    mock.method(DoctorSchedule, 'destroy', async () => {});
    mock.method(DoctorSchedule, 'create', async (values) => { saved.push(values); });
    mock.method(DoctorSchedule, 'findOne', async () => null);
    mock.method(DoctorSchedule, 'findAll', async () => []);
    mock.method(Appointments, 'findAll', async () => []);
    mock.method(transporter, 'sendMail', async () => {});
    mock.method(console, 'log', () => {});
    mock.method(console, 'error', () => {});
});

const uploaded = () => fs.readdirSync(uploads).filter((file) => !uploadedBefore.has(file));

afterEach(() => {
    uploaded().forEach((file) => fs.unlinkSync(path.join(uploads, file)));
    mock.restoreAll();
});

const save = (changes, as = 'doctor') => request('POST', '/doctor/schedule', { as, body: { ...SCHEDULE, ...changes } });

test('AC-5 POST /api/doctor/schedule saves the week of the signed-in doctor', async () => {
    doctor = { id: 1, isActive: true };
    assert.equal((await save({ duration: '30', isFree: 'false' })).status, 200);
    assert.deepEqual(saved, [{ doctorId: 1, duration: 30, isFree: false, price: 20, ...MONDAY }]);
});

test('AC-5 a free day needs no times', async () => {
    doctor = { id: 1, isActive: true };
    assert.equal((await save({ weekDays: [{ dayOfWeek: 'Sunday', isAvailable: false }], price: undefined })).status, 200);
    assert.equal(saved.length, 1);
});

for (const [name, changes] of [
    ['the same day twice', { weekDays: [MONDAY, MONDAY] }], ['no days', { weekDays: [] }], ['days that are not objects', { weekDays: [null] }],
    ['an unknown day', { weekDays: [{ ...MONDAY, dayOfWeek: 'Funday' }] }], ['an end before the start', { weekDays: [{ ...MONDAY, endTime: '08:00' }] }],
    ['a working day without times', { weekDays: [{ dayOfWeek: 'Monday', isAvailable: true }] }], ['only a start', { weekDays: [{ ...MONDAY, endTime: '' }] }],
    ['a wrong time', { weekDays: [{ ...MONDAY, startTime: '25:00' }] }], ['a wrong duration', { duration: 61 }], ['a wrong price', { price: 501 }],
    ['a wrong isFree', { isFree: 'maybe' }], ['a list instead of a duration', { duration: [30] }]
]) {
    test(`AC-5 a schedule with ${name} is refused with 400`, async () => {
        doctor = { id: 1, isActive: true };
        assert.equal((await save(changes)).status, 400);
        assert.deepEqual(saved, []);
    });
}

test('AC-5 a doctor who is not approved gets 403; a patient and a guest 401', async () => {
    doctor = { id: 1, isActive: false };
    assert.equal((await save({})).status, 403);
    assert.equal((await save({}, 'user')).status, 401);
    assert.equal((await save({}, null)).status, 401);
    assert.deepEqual(saved, []);
});

test('AC-5 GET /api/doctor/schedule answers the week of the signed-in doctor, and is not taken for a doctor ID', async () => {
    doctor = { id: 1, isActive: true };
    const { status, data } = await request('GET', '/doctor/schedule', { as: 'doctor' });
    assert.equal(status, 200);
    assert.deepEqual(data.weekDays, []);
});

test('AC-5 GET /api/doctor/schedule is refused with 401 for a guest and a patient', async () => {
    assert.equal((await request('GET', '/doctor/schedule')).status, 401);
    assert.equal((await request('GET', '/doctor/schedule', { as: 'user' })).status, 401);
});

test('AC-5 a doctor who is not approved gets 403 for the saved schedule', async () => {
    doctor = { id: 1, isActive: false };
    const { status, data } = await request('GET', '/doctor/schedule', { as: 'doctor' });
    assert.deepEqual([status, data.message], [403, 'Your doctor profile has not been approved yet']);
});

test('AC-5 an unexpected error is 500 without the text of the database', async () => {
    doctor = { id: 1, isActive: true };
    DoctorSchedule.findAll.mock.mockImplementation(async () => { throw new Error('SELECT'); });
    DoctorSchedule.create.mock.mockImplementation(async () => { throw new Error('INSERT'); });
    const answers = [await request('GET', '/doctor/schedule', { as: 'doctor' }), await save({})];
    assert.deepEqual(answers.map(({ status, data }) => [status, data.message]), [
        [500, 'The schedule could not be loaded'], [500, 'The schedule could not be saved']
    ]);
});

test('the details of a doctor are public; a missing doctor is 404, a wrong ID 400', async () => {
    assert.equal((await request('GET', '/doctor/1')).data.doctorName, 'Ivan');
    doctor = null;
    assert.deepEqual(await request('GET', '/doctor/1').then(({ status, data }) => [status, data.message]), [404, 'Doctor not found!']);
    assert.equal((await request('GET', '/doctor/abc')).status, 400);
});

test('the list of doctors passes the filters on', async () => {
    await request('GET', '/doctor?department=Cardiology&specialty=Dentist');
    const { include } = Doctor.findAll.mock.calls[0].arguments[0];
    assert.deepEqual([include[1].where, include[2].where], [{ name: 'Cardiology' }, { name: 'Dentist' }]);
    assert.deepEqual((await request('GET', '/doctor')).data, []);
    assert.equal((await request('GET', '/doctor?department=a&department=b')).status, 400);
});

test('a database error is not shown in the list, the details or the slots', async () => {
    for (const method of ['findOne', 'findAll']) {
        Doctor[method].mock.mockImplementation(async () => { throw new Error('SELECT secret'); });
    }

    for (const [url, status] of [['/doctor', 500], ['/doctor/1', 500], ['/doctor/1/schedule?date=2099-12-07', 400]]) {
        const answer = await request('GET', url);
        assert.equal(answer.status, status);
        assert.doesNotMatch(JSON.stringify(answer.data), /SELECT/);
    }
});

test('a known error of the list keeps its status and message', async () => {
    Doctor.findAll.mock.mockImplementation(async () => { throw Object.assign(new Error('Too many filters'), { statusCode: 422 }); });
    const { status, data } = await request('GET', '/doctor');
    assert.deepEqual([status, data.message], [422, 'Too many filters']);
});

test('the slots of a doctor need a date', async () => {
    assert.deepEqual((await request('GET', '/doctor/1/schedule?date=2099-12-07')).data, { schedule: null, availableSlots: [], bookedSlots: [] });
    assert.equal((await request('GET', '/doctor/1/schedule')).status, 400);
    assert.equal((await request('GET', '/doctor/1/schedule?date=07.12.2099')).status, 400);
});

for (const [decision, isActive] of [['approve', true], ['decline', false]]) {
    test(`AC-3 PATCH ${decision} is only for administrators`, async () => {
        for (const as of ['user', 'doctor', undefined]) {
            assert.equal((await request('PATCH', `/doctor/1/${decision}`, { as })).status, 401);
        }
        assert.equal(doctor.update.mock.callCount(), 0);

        assert.equal((await request('PATCH', `/doctor/1/${decision}`, { as: 'admin' })).status, 200);
        assert.equal(doctor.isActive, isActive);
    });

    test(`AC-3 PATCH ${decision} answers 404 for a missing doctor and 400 for a wrong ID`, async () => {
        doctor = null;
        assert.equal((await request('PATCH', `/doctor/1/${decision}`, { as: 'admin' })).status, 404);
        assert.equal((await request('PATCH', `/doctor/x/${decision}`, { as: 'admin' })).status, 400);
    });
}

const APPLICATION = { departmentId: 1, specialtyId: 4, licenseNumber: 'L-1', description: 'Heart', experience: 5 };

function apply(changes = {}, { as = 'user', type = 'image/png', size = 10, field = 'profilePicture', name = 'снимка 1.png' } = {}) {
    const body = new FormData();
    for (const [key, value] of Object.entries({ ...APPLICATION, ...changes })) {
        body.append(key, String(value));
    }
    if (field) {
        body.append(field, new Blob([Buffer.alloc(size)], { type }), name);
    }
    return request('POST', '/doctor/register', { as, body });
}

test('an application is saved for the signed-in user, with the picture', async () => {
    const { status, data } = await apply({ userId: USERS.admin.id, isActive: true, education: 'MU Sofia' });

    assert.equal(status, 200);
    assert.equal(data.userId, USERS.user.id);
    assert.equal(data.isActive, undefined);
    assert.match(data.profilePicture, /^http:\/\/localhost:3033\/uploads\/\d+-[\w.-]+\.png$/);
    assert.equal(uploaded().length, 1);
    assert.deepEqual(DoctorSpecialty.bulkCreate.mock.calls[0].arguments[0], [{ doctorId: 9, specialtyId: '4', isPrimary: true }]);
});

test('an application that cannot be saved answers 400', async () => {
    Doctor.create.mock.mockImplementation(async () => { throw new Error('License is taken'); });
    assert.deepEqual(await apply().then(({ status, data }) => [status, data.message]), [400, 'License is taken']);
});

for (const [name, changes, file] of [
    ['a wrong department', { departmentId: 'x' }], ['a wrong specialty', { specialtyId: 0 }], ['no license', { licenseNumber: ' ' }],
    ['no description', { description: '' }], ['a wrong experience', { experience: 81 }], ['no picture', {}, { field: null }],
    ['a picture of another type', {}, { type: 'text/html' }], ['a picture over 5MB', {}, { size: 5 * 1024 * 1024 + 1 }],
    ['a file in another field', {}, { field: 'other' }]
]) {
    test(`an application with ${name} is refused with 400 and leaves no file`, async () => {
        assert.equal((await apply(changes, file)).status, 400);
        assert.equal(Doctor.create.mock.callCount(), 0);
        await new Promise((resolve) => setTimeout(resolve, 50));
        assert.deepEqual(uploaded(), []);
    });
}

test('a rejected file that cannot be removed is reported in the log', async () => {
    mock.method(fs, 'unlink', (file, callback) => callback(new Error('no access')));
    assert.equal((await apply({ experience: 81 })).status, 400);
    assert.match(console.error.mock.calls[0].arguments[0], /Failed to remove/);
});

test('a guest cannot apply', async () => {
    assert.equal((await apply({}, { as: null })).status, 401);
});
