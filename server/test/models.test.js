require('./setup');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Appointments = require('../src/models/Appointment');
const EmailToken = require('../src/models/EmailToken');
const User = require('../src/models/User');
const { createVerificationToken, getTokenRecord } = require('../src/services/tokenService');
const { toClinicDateTime, getDayOfWeek } = require('../src/utils/clinicTime');

const newUser = async (password) => {
    const user = User.build({ username: 'Ivan', email: 'i@b.bg', password });
    await User.runHooks('beforeCreate', user, {});
    return user;
};

test('a password is stored as a bcrypt hash that accepts only this password', async () => {
    const user = await newUser('secret1');
    assert.match(user.password, /^\$2b\$10\$/);
    assert.equal(await user.validatePassword('secret1'), true);
    assert.equal(await user.validatePassword('secret2'), false);
});

test('a user without a password cannot be signed in with any', async () => {
    const user = await newUser(null);
    assert.equal(user.password, null);
    assert.equal(await user.validatePassword(''), false);
});

test('a changed password is hashed, another change leaves the hash alone', async () => {
    const user = await newUser('secret1');
    user.isNewRecord = false;
    user.changed('password', false);
    const { password } = user;

    user.username = 'Other';
    await User.runHooks('beforeUpdate', user, {});
    assert.equal(user.password, password);

    user.password = 'secret2';
    await User.runHooks('beforeUpdate', user, {});
    assert.equal(await user.validatePassword('secret2'), true);

    user.password = null;
    await User.runHooks('beforeUpdate', user, {});
    assert.equal(user.password, null);
});

test('a user sent to the client has no password', async () => {
    assert.equal('password' in JSON.parse(JSON.stringify(await newUser('secret1'))), false);
});

test('AC-6 a verification token is random and valid for 24 hours', async (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-01T10:00:00Z') });
    const create = t.mock.method(EmailToken, 'create', async (values) => EmailToken.build(values));
    const [first, second] = [await createVerificationToken('u-1'), await createVerificationToken('u-1')];

    assert.deepEqual(create.mock.calls[0].arguments, [{ userId: 'u-1' }]);
    assert.match(first.token, /^[0-9a-f]{64}$/);
    assert.notEqual(first.token, second.token);
    assert.deepEqual(first.expiresAt, new Date('2026-12-02T10:00:00Z'));
});

test('a token is searched together with its user', async (t) => {
    const findOne = t.mock.method(EmailToken, 'findOne', async () => 'record');
    assert.equal(await getTokenRecord('abc'), 'record');
    assert.deepEqual(findOne.mock.calls[0].arguments, [{ where: { token: 'abc' }, include: User }]);
});

test('an appointment stores its moment in the time of the clinic, also after a move', async () => {
    const appointment = Appointments.build({ appointmentDate: '2026-12-07', appointmentTime: '09:00:00' });
    await Appointments.runHooks('beforeCreate', appointment, {});
    assert.deepEqual(appointment.dateTime, new Date('2026-12-07T07:00:00Z'));

    for (const [field, value, moment] of [['appointmentTime', '10:30:00', '2026-12-07T08:30:00Z'], ['appointmentDate', '2026-12-08', '2026-12-08T08:30:00Z']]) {
        appointment.isNewRecord = false;
        appointment.changed('appointmentTime', false);
        appointment.changed('appointmentDate', false);
        await Appointments.runHooks('beforeUpdate', appointment, {});
        appointment[field] = value;
        await Appointments.runHooks('beforeUpdate', appointment, {});
        assert.deepEqual(appointment.dateTime, new Date(moment));
    }
});

test('an appointment changed in something else keeps its moment', async () => {
    const appointment = Appointments.build({ appointmentDate: '2026-12-07', appointmentTime: '09:00:00' }, { isNewRecord: false });
    appointment.changed('appointmentDate', false);
    appointment.changed('appointmentTime', false);
    appointment.status = 'cancelled';
    await Appointments.runHooks('beforeUpdate', appointment, {});
    assert.equal(appointment.dateTime, undefined);
});

test('the day of the week is that of the clinic; another format is refused', () => {
    assert.equal(getDayOfWeek('2026-12-07'), 'Monday');
    assert.throws(() => getDayOfWeek('2026-12-07T23:00:00Z'), { message: /Invalid date format/ });
    // Summer time in Sofia is UTC+3
    assert.deepEqual(toClinicDateTime('2026-07-06', '09:00'), new Date('2026-07-06T06:00:00Z'));
});
