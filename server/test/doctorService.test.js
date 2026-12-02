require('./setup');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { transporter } = require('../src/config/mail');
const Doctor = require('../src/models/Doctor');
const DoctorSpecialty = require('../src/models/DoctorSpecialty');
const { getDoctorById, getDoctorsByFilters, createDoctor, approveDoctor, declineDoctor } = require('../src/services/doctorService');

for (const filters of [undefined, { specialty: 'Dentist' }, { department: 'Dentistry' }]) {
    test(`AC-7 only active doctors are listed for ${JSON.stringify(filters)}`, async (t) => {
        const findAll = t.mock.method(Doctor, 'findAll', async () => []);
        await getDoctorsByFilters(filters);
        assert.deepEqual(findAll.mock.calls[0].arguments[0].where, { isActive: true });
    });
}

const ADMIN = { id: 'a', role: 'admin' };
const specialty = (name, isPrimary = false) => ({ id: 1, name, DoctorSpecialty: { isPrimary } });
const DETAILS = {
    id: 1, profilePicture: 'x.jpg', experience: 5, description: 'Heart', education: 'MU Sofia', isNzok: true, isActive: false,
    User: { id: 'u-1', email: 'd@example.bg', username: 'Ivan', phoneNumber: '0888' }, Department: { name: 'Cardiology' },
    Specialties: [specialty('Dentist'), specialty('Cardiologist', true)]
};

// A stored doctor whose changes are visible in `values`
function stored(t, changes = {}) {
    const values = { ...DETAILS, ...changes };
    const user = { ...values.User, role: 'user' };
    const doctor = {
        get: () => values,
        update: t.mock.fn(async (update) => Object.assign(values, update)),
        User: { update: t.mock.fn(async (update) => Object.assign(user, update)) }
    };
    t.mock.method(Doctor, 'findOne', async () => doctor);
    t.mock.method(console, 'log', () => {});
    t.mock.method(console, 'error', () => {});
    return { values, user, doctor, sendMail: t.mock.method(transporter, 'sendMail', async () => {}) };
}

test('AC-10 the list has the name, specialty, department and picture of each doctor', async (t) => {
    t.mock.method(Doctor, 'findAll', async () => [{ get: () => DETAILS }]);
    assert.deepEqual(await getDoctorsByFilters(), [{
        username: 'Ivan', doctorId: 1, profilePicture: 'x.jpg', department: 'Cardiology',
        specialty: 'Cardiologist', specialties: ['Dentist', 'Cardiologist'], experience: 5
    }]);
});

test('the list shows the first specialty if none is primary, and null for what is missing', async (t) => {
    t.mock.method(Doctor, 'findAll', async () => [
        { get: () => ({ id: 1, Specialties: [specialty('Dentist')] }) }, { get: () => ({ id: 2 }) }
    ]);
    const [first, second] = await getDoctorsByFilters();
    assert.equal(first.specialty, 'Dentist');
    assert.deepEqual(second, {
        username: null, doctorId: 2, profilePicture: undefined, department: null, specialty: null, specialties: [], experience: undefined
    });
});

test('the filters are exact names of a department and a specialty', async (t) => {
    const findAll = t.mock.method(Doctor, 'findAll', async () => []);
    await getDoctorsByFilters({ department: 'Cardiology', specialty: 'Dentist' });
    const [, department, specialties] = findAll.mock.calls[0].arguments[0].include;
    assert.deepEqual([department.where, department.required], [{ name: 'Cardiology' }, true]);
    assert.deepEqual([specialties.where, specialties.required], [{ name: 'Dentist' }, true]);
});

test('without filters no department or specialty is required', async (t) => {
    const findAll = t.mock.method(Doctor, 'findAll', async () => []);
    await getDoctorsByFilters({});
    for (const include of findAll.mock.calls[0].arguments[0].include) {
        assert.deepEqual([include.where, include.required], [undefined, false]);
    }
});

test('the details of a doctor', async (t) => {
    stored(t);
    assert.deepEqual(await getDoctorById(1), {
        id: 1, imgSrc: 'x.jpg', doctorName: 'Ivan', department: 'Cardiology', specialty: 'Cardiologist', specialties: ['Dentist', 'Cardiologist'],
        experience: 5, description: 'Heart', education: 'MU Sofia', phoneNumber: '0888', isNzok: true
    });
    assert.deepEqual(Doctor.findOne.mock.calls[0].arguments[0].where, { id: 1 });
});

test('the details without a user, department or primary specialty', async (t) => {
    stored(t, { User: null, Department: null, Specialties: [specialty('Dentist')] });
    const first = await getDoctorById(1);
    assert.deepEqual([first.doctorName, first.phoneNumber, first.department, first.specialty], [undefined, undefined, null, 'Dentist']);

    stored(t, { Specialties: undefined });
    const second = await getDoctorById(1);
    assert.deepEqual([second.specialty, second.specialties], [null, []]);
});

test('the details of a missing doctor are 404', async (t) => {
    t.mock.method(Doctor, 'findOne', async () => null);
    await assert.rejects(getDoctorById(1), { statusCode: 404, message: 'Doctor not found!' });
});

test('the details of a doctor who is not approved are not public', { todo: 'B9, todo 10.9' }, async (t) => {
    stored(t, { isActive: false });
    await getDoctorById(1);
    assert.equal(Doctor.findOne.mock.calls[0].arguments[0].where.isActive, true);
});

for (const [name, ids, attached] of [
    ['several specialties, the first is primary', { specialtyIds: [4, 5] }, [[4, true], [5, false]]],
    ['one specialty', { specialtyId: 4 }, [[4, true]]],
    ['an empty list and one specialty', { specialtyIds: [], specialtyId: 4 }, [[4, true]]],
    ['no specialty', {}, null]
]) {
    test(`an application with ${name}`, async (t) => {
        const create = t.mock.method(Doctor, 'create', async () => ({ id: 9 }));
        const bulkCreate = t.mock.method(DoctorSpecialty, 'bulkCreate', async () => {});
        assert.deepEqual(await createDoctor({ userId: 'u-1', licenseNumber: 'L1', ...ids }), { id: 9 });
        assert.deepEqual(create.mock.calls[0].arguments, [{ userId: 'u-1', licenseNumber: 'L1' }]);
        assert.deepEqual(bulkCreate.mock.calls[0]?.arguments[0] ?? null, attached && attached.map(([specialtyId, isPrimary]) => ({
            doctorId: 9, specialtyId, isPrimary
        })));
    });
}

test('a user cannot apply twice', { todo: 'B7, todo 10.5' }, async (t) => {
    t.mock.method(Doctor, 'findOne', async () => ({ id: 8, userId: 'u-1' }));
    t.mock.method(DoctorSpecialty, 'bulkCreate', async () => {});
    const create = t.mock.method(Doctor, 'create', async () => ({ id: 9 }));
    await assert.rejects(createDoctor({ userId: 'u-1', specialtyId: 4 }), { statusCode: 409 });
    assert.equal(create.mock.callCount(), 0);
});

test('AC-3 approving sets isActive and the role doctor, and sends an email', async (t) => {
    const { values, user, sendMail } = stored(t);
    const result = await approveDoctor(ADMIN, 1);

    assert.equal(values.isActive, true);
    assert.equal(user.role, 'doctor');
    assert.equal(sendMail.mock.calls[0].arguments[0].to, 'd@example.bg');
    assert.deepEqual(result, {
        imgSrc: 'x.jpg', doctorName: 'Ivan', specialty: 'Cardiologist', specialties: ['Dentist', 'Cardiologist'],
        experience: 5, description: 'Heart', education: 'MU Sofia'
    });
});

test('AC-3 a failed email does not fail the approval', async (t) => {
    const { values, sendMail } = stored(t);
    sendMail.mock.mockImplementation(async () => { throw new Error('smtp down'); });
    assert.equal((await approveDoctor(ADMIN, 1)).doctorName, 'Ivan');
    assert.equal(values.isActive, true);

    sendMail.mock.mockImplementation(async () => { throw Object.assign(new Error('d@example.bg refused'), { code: 'EENVELOPE' }); });
    await approveDoctor(ADMIN, 1);
    assert.deepEqual(console.error.mock.calls.map((call) => call.arguments[1]), ['Error', 'EENVELOPE']);
});

test('the approval email escapes the name', { todo: 'B3, todo 10.1' }, async (t) => {
    const { sendMail } = stored(t, { User: { email: 'd@example.bg', username: '<b>Ivan</b>' } });
    await approveDoctor(ADMIN, 1);
    assert.match(sendMail.mock.calls[0].arguments[0].html, /&lt;b&gt;Ivan/);
});

test('declining sets isActive to false', async (t) => {
    const { values, sendMail } = stored(t, { isActive: true });
    assert.deepEqual(await declineDoctor(ADMIN, 1), {
        imgSrc: 'x.jpg', doctorName: 'Ivan', specialty: 'Cardiologist', specialties: ['Dentist', 'Cardiologist'],
        experience: 5, description: 'Heart', education: 'MU Sofia'
    });
    assert.equal(values.isActive, false);
    assert.equal(sendMail.mock.callCount(), 0);
});

test('declining takes the role doctor away', { todo: 'B5, todo 10.3' }, async (t) => {
    const { user } = stored(t, { isActive: true });
    user.role = 'doctor';
    await declineDoctor(ADMIN, 1);
    assert.equal(user.role, 'user');
});

for (const decide of [approveDoctor, declineDoctor]) {
    test(`${decide.name} shows the first specialty if none is primary, or none`, async (t) => {
        stored(t, { Specialties: [specialty('Dentist')] });
        assert.equal((await decide(ADMIN, 1)).specialty, 'Dentist');
        stored(t, { Specialties: undefined });
        const { specialty: none, specialties } = await decide(ADMIN, 1);
        assert.deepEqual([none, specialties], [null, []]);
    });

    test(`${decide.name} answers 404 for a missing doctor`, async (t) => {
        t.mock.method(Doctor, 'findOne', async () => null);
        await assert.rejects(decide(ADMIN, 1), { statusCode: 404 });
    });

    for (const [actor, statusCode] of [[undefined, 401], [{ id: 'u', role: 'user' }, 403], [{ id: 'd', role: 'doctor' }, 403]]) {
        test(`AC-3 ${decide.name} is refused with ${statusCode} for ${actor?.role} and changes nothing`, async (t) => {
            const { doctor } = stored(t);
            await assert.rejects(decide(actor, 1), { statusCode });
            assert.equal(doctor.update.mock.callCount(), 0);
            assert.equal(doctor.User.update.mock.callCount(), 0);
        });
    }
}
