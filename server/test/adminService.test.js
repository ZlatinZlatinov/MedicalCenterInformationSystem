require('./setup');
const { test, beforeEach, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const Departments = require('../src/models/Departments');
const Doctor = require('../src/models/Doctor');
const Specialties = require('../src/models/Specialties');
const { getPendingUsers } = require('../src/services/adminService');
const { getSpecialtiesAndDepartments } = require('../src/services/internalService');

const ADMIN = { id: 'a', role: 'admin' };
const row = (values) => ({ get: () => values });
let rows;

beforeEach(() => {
    rows = [];
    mock.method(Doctor, 'findAll', async () => rows);
    mock.method(console, 'log', () => {});
});

afterEach(() => mock.restoreAll());

const where = async (filter) => {
    await getPendingUsers(ADMIN, filter);
    return Doctor.findAll.mock.calls.at(-1).arguments[0].where;
};

for (const [filter, expected] of [
    ['pending', { isActive: false }], ['declined', { isActive: false }], ['doctors', { isActive: true }], ['approved', { isActive: true }], [undefined, {}]
]) {
    test(`the staff filter ${filter} searches ${JSON.stringify(expected)}`, async () => assert.deepEqual(await where(filter), expected));
}

test('pending and declined doctors are different lists', { todo: 'B4, todo 10.2' }, async () => {
    assert.notDeepEqual(await where('pending'), await where('declined'));
});

for (const [actor, statusCode] of [[undefined, 401], [{ id: 'd', role: 'doctor' }, 403], [{ id: 'u', role: 'user' }, 403]]) {
    test(`the staff list is refused with ${statusCode} for ${actor?.role}`, async () => {
        await assert.rejects(getPendingUsers(actor, 'pending'), { statusCode });
        assert.equal(Doctor.findAll.mock.callCount(), 0);
    });
}

test('the staff list shows the primary specialty, or the first, or none', async () => {
    const User = { id: 'u-1', username: 'ivan', email: 'i@b.bg', role: 'user' };
    const specialty = (name, isPrimary) => ({ name, DoctorSpecialty: { isPrimary } });
    rows = [
        row({ id: 1, profilePicture: 'a.jpg', User, Specialties: [specialty('Dentist', false), specialty('Cardiologist', true)] }),
        row({ id: 2, User, Specialties: [specialty('Dentist', false)] }),
        row({ id: 3, User, Specialties: [] }),
        row({ id: 4, User: null })
    ];
    const result = await getPendingUsers(ADMIN, 'pending');

    assert.deepEqual(result[0], {
        userId: 'u-1', username: 'ivan', email: 'i@b.bg', type: 'user', doctorId: 1, profilePicture: 'a.jpg', specialization: 'Cardiologist'
    });
    assert.deepEqual(result.map((doctor) => doctor.specialization), ['Cardiologist', 'Dentist', null, null]);
    assert.equal(result[3].username, undefined);
});

test('the forms get all specialties and departments', async () => {
    mock.method(Specialties, 'findAll', async () => ['s']);
    mock.method(Departments, 'findAll', async () => ['d']);
    assert.deepEqual(await getSpecialtiesAndDepartments(), { specialties: ['s'], departments: ['d'] });
});
