require('./setup');
const { test, beforeEach, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const { BlockBlobClient } = require('@azure/storage-blob');
const { startApp, USERS } = require('./helpers/app');
const Appointments = require('../src/models/Appointment');
const Departments = require('../src/models/Departments');
const Doctor = require('../src/models/Doctor');
const Document = require('../src/models/Document');
const Specialties = require('../src/models/Specialties');

const request = startApp();
const DOC = '/document/55555555-5555-4555-8555-555555555555';
const BROKEN = async () => { throw new Error('SELECT secret'); };
let document, appointment;

beforeEach(() => {
    document = {
        documentId: '55555555-5555-4555-8555-555555555555', ownerId: USERS.user.id, uploadedBy: USERS.user.id, documentName: 'Кръв.pdf',
        documentPath: 'a/b.pdf', mimeType: 'application/pdf', status: 'active', save: async () => {}, destroy: async () => {}
    };
    appointment = {
        id: 7, doctorId: 1, patientId: USERS.user.id, status: 'confirmed', appointmentDate: '2099-12-07', appointmentTime: '09:00:00',
        update: async (changes) => Object.assign(appointment, changes)
    };
    mock.method(Document, 'create', async (values) => ({ ...values, createdAt: 'now' }));
    mock.method(Document, 'findByPk', async () => document);
    mock.method(Document, 'findAll', async () => [document]);
    mock.method(BlockBlobClient.prototype, 'uploadData', async () => {});
    mock.method(BlockBlobClient.prototype, 'downloadToBuffer', async () => Buffer.from('content'));
    mock.method(Appointments, 'findByPk', async () => appointment);
    mock.method(Appointments, 'findAll', async () => []);
    mock.method(Doctor, 'findOne', async () => ({ id: 1 }));
    mock.method(Doctor, 'findAll', async () => []);
    mock.method(Specialties, 'findAll', async () => [{ id: 1, name: 'Dentist' }]);
    mock.method(Departments, 'findAll', async () => []);
    mock.method(console, 'log', () => {});
    mock.method(console, 'error', () => {});
});

afterEach(() => mock.restoreAll());

for (const [method, path] of [
    ['GET', '/admin/staff'], ['GET', '/document'], ['POST', '/document'], ['GET', `${DOC}/download`], ['DELETE', DOC],
    ['GET', '/internal/specialties-departments'], ['POST', '/appointments'], ['PATCH', '/appointments/7/cancel'],
    ['GET', `/appointments/patient/${USERS.user.id}`], ['GET', `/appointments/doctor/${USERS.doctor.id}`]
]) {
    test(`${method} ${path} is refused with 401 for a guest, and for a wrong or empty token`, async () => {
        assert.equal((await request(method, path)).status, 401);
        assert.equal((await request(method, path, { token: 'a.b.c' })).status, 401);
        assert.equal((await request(method, path, { headers: { Authorization: 'Bearer' } })).status, 401);
    });
}

test('the staff list is only for administrators, with a known filter', async () => {
    assert.equal((await request('GET', '/admin/staff', { as: 'doctor' })).status, 401);
    assert.equal((await request('GET', '/admin/staff?filter=all', { as: 'admin' })).status, 400);

    for (const filter of ['pending', 'doctors', 'declined', 'approved']) {
        assert.equal((await request('GET', `/admin/staff?filter=${filter}`, { as: 'admin' })).status, 200);
    }
    assert.equal(Doctor.findAll.mock.callCount(), 4);
});

test('nurses and no filter give an empty staff list', async () => {
    assert.deepEqual((await request('GET', '/admin/staff?filter=nurses', { as: 'admin' })).data, []);
    assert.deepEqual((await request('GET', '/admin/staff', { as: 'admin' })).data, []);
    assert.equal(Doctor.findAll.mock.callCount(), 0);
});

test('a staff list that cannot be loaded answers 500', async () => {
    Doctor.findAll.mock.mockImplementation(BROKEN);
    assert.equal((await request('GET', '/admin/staff?filter=pending', { as: 'admin' })).status, 500);
});

test('a signed-in user gets the specialties and departments', async () => {
    const url = '/internal/specialties-departments';
    assert.deepEqual((await request('GET', url, { as: 'user' })).data, { specialties: [{ id: 1, name: 'Dentist' }], departments: [] });
    Departments.findAll.mock.mockImplementation(BROKEN);
    assert.equal((await request('GET', url, { as: 'user' })).status, 500);
});

function upload(fields = {}, { as = 'user', type = 'application/pdf', size = 10 } = {}) {
    const body = new FormData();
    for (const [key, value] of Object.entries({ documentType: 'lab_result', ...fields })) {
        body.append(key, value);
    }
    if (size) {
        body.append('file', new Blob([Buffer.alloc(size)], { type }), 'Кръв.pdf');
    }
    return request('POST', '/document', { as, body });
}

test('a document is uploaded under its own name, also in Cyrillic', async () => {
    const { status, data } = await upload();
    assert.equal(status, 201);
    assert.deepEqual(Object.keys(data), ['documentId', 'documentName', 'documentType', 'createdAt']);
    assert.equal(data.documentName, 'Кръв.pdf');
});

for (const [name, fields, file] of [
    ['no file', {}, { size: 0 }], ['another type of file', {}, { type: 'text/html' }], ['a file over 10MB', {}, { size: 10 * 1024 * 1024 + 1 }],
    ['an unknown document type', { documentType: 'selfie' }], ['a wrong owner ID', { ownerId: '5' }], ['a long name', { documentName: 'x'.repeat(256) }]
]) {
    test(`a document with ${name} is refused with 400`, async () => {
        assert.equal((await upload(fields, file)).status, 400);
        assert.equal(Document.create.mock.callCount(), 0);
    });
}

test('a patient cannot upload for another, a doctor can', async () => {
    assert.equal((await upload({ ownerId: USERS.nurse.id })).status, 403);
    assert.equal((await upload({ ownerId: USERS.user.id }, { as: 'doctor' })).status, 201);
});

test('documents are listed, and a failure answers 500', async () => {
    assert.equal((await request('GET', '/document', { as: 'user' })).data.length, 1);
    Document.findAll.mock.mockImplementation(BROKEN);
    assert.equal((await request('GET', '/document', { as: 'user' })).status, 500);
});

test('a document is downloaded with its name and type; another patient gets 403', async () => {
    const { status, headers, data } = await request('GET', `${DOC}/download`, { as: 'user' });
    assert.deepEqual([status, data, headers.get('content-type')], [200, 'content', 'application/pdf']);
    assert.ok(headers.get('content-disposition').includes(encodeURIComponent('Кръв.pdf')));
    assert.equal((await request('GET', `${DOC}/download`, { as: 'nurse' })).status, 403);
    assert.equal((await request('GET', '/document/5/download', { as: 'user' })).status, 400);
});

test('a document is deleted; another patient gets 403, a missing one 404', async () => {
    assert.equal((await request('DELETE', DOC, { as: 'nurse' })).status, 403);
    assert.equal(document.status, 'active');
    assert.equal((await request('DELETE', DOC, { as: 'user' })).status, 204);
    assert.equal(document.status, 'deleted');
    document = null;
    assert.equal((await request('DELETE', DOC, { as: 'user' })).status, 404);
});

const PATIENT_LIST = `/appointments/patient/${USERS.user.id}`;
const DOCTOR_LIST = `/appointments/doctor/${USERS.doctor.id}`;

test('AC-21 a patient lists their own appointments over HTTP, another gets 403', async () => {
    assert.equal((await request('GET', PATIENT_LIST, { as: 'user' })).status, 200);
    assert.equal((await request('GET', PATIENT_LIST, { as: 'nurse' })).status, 403);
    assert.equal((await request('GET', `${PATIENT_LIST}?status=unknown`, { as: 'user' })).status, 400);
    assert.equal((await request('GET', '/appointments/patient/5', { as: 'user' })).status, 400);
});

test('a doctor lists their own appointments over HTTP; another role gets 401', async () => {
    assert.equal((await request('GET', `${DOCTOR_LIST}?filter=week`, { as: 'doctor' })).status, 200);
    assert.equal((await request('GET', DOCTOR_LIST, { as: 'doctor' })).status, 200);
    assert.equal((await request('GET', DOCTOR_LIST, { as: 'user' })).status, 401);
    assert.equal((await request('GET', `/appointments/doctor/${USERS.user.id}`, { as: 'doctor' })).status, 403);
    assert.equal((await request('GET', `${DOCTOR_LIST}?filter=year`, { as: 'doctor' })).status, 400);
});

test('lists of appointments that cannot be loaded hide the reason', async () => {
    Appointments.findAll.mock.mockImplementation(BROKEN);

    for (const [url, as] of [[PATIENT_LIST, 'user'], [DOCTOR_LIST, 'doctor']]) {
        const { status, data } = await request('GET', url, { as });
        assert.deepEqual([status, data.message], [500, 'Failed to fetch appointments']);
    }
});

const cancel = (as, body) => request('PATCH', '/appointments/7/cancel', { as, body });

test('AC-4 PATCH cancel sets the status and stores the reason', async () => {
    assert.equal((await cancel('user', { reason: ' ill ' })).status, 200);
    assert.deepEqual([appointment.status, appointment.cancellationReason], ['cancelled', 'ill']);
});

test('cancelling needs no reason', async () => assert.equal((await cancel('user')).status, 200));

test('AC-17 another patient gets 403 over HTTP and the status does not change', async () => {
    assert.equal((await cancel('nurse')).status, 403);
    assert.equal(appointment.status, 'confirmed');
});

test('a wrong reason or ID is 400, and a database error is not shown', async () => {
    assert.equal((await cancel('user', { reason: 5 })).status, 400);
    assert.equal((await request('PATCH', '/appointments/x/cancel', { as: 'user' })).status, 400);
    Appointments.findByPk.mock.mockImplementation(BROKEN);
    assert.deepEqual(await cancel('user').then(({ status, data }) => [status, data.message]), [400, 'Failed to cancel appointment']);
});
