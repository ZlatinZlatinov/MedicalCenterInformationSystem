const { sequelize, sentEmails, resetDatabase, addUser, addDoctor, actorOf } = require('./setup');
const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const { BlockBlobClient } = require('@azure/storage-blob');
const { UniqueConstraintError } = require('sequelize');
const { DateTime } = require('luxon');
const { createToken } = require('../src/utils/jwt');
const { getDayOfWeek } = require('../src/utils/clinicTime');
const { suggestSpecialty } = require('../src/services/aiTriageService');
const { bookAppointment, cancelAppointment, getAvailableSlots, getAppointmentsForPatient } = require('../src/services/appointmentsService');
const { loginUser, loginWithGoogle, registerUser, verifyEmail } = require('../src/services/authService');
const { approveDoctor, createDoctor, getDoctorsByFilters } = require('../src/services/doctorService');
const { createDocument, getDocumentBuffer, listDocumentsForUser, softDeleteDocument } = require('../src/services/documentsService');
const { handleLine } = require('../../mcp-server/protocol');

const { Appointments, Doctor, DoctorSpecialty, Document, EmailToken, TriageLog, User, doctors_schedule: DoctorSchedule } = sequelize.models;
const DATE = DateTime.now().plus({ days: 10 }).toISODate();

before(resetDatabase);

// A doctor who works on DATE, and what is needed to book 09:00
async function bookable() {
    const { doctor, actor } = await addDoctor();
    await DoctorSchedule.create({
        doctorId: doctor.id, dayOfWeek: getDayOfWeek(DATE), isAvailable: true, startTime: '09:00', endTime: '12:00', duration: 60, price: 20
    });
    return { doctorActor: actor, booking: { doctorId: doctor.id, appointmentDate: DATE, appointmentTime: '09:00', isInitial: true } };
}

const patient = async () => actorOf(await addUser());

test('AC-1 of two patients who book one slot at the same time, one gets it and the other 409', async () => {
    const { booking } = await bookable();
    const actors = [await patient(), await patient()];
    const results = await Promise.allSettled(actors.map((actor) => bookAppointment(actor, booking)));
    const refused = results.filter(({ status }) => status === 'rejected').map(({ reason }) => [reason.statusCode, reason.message]);

    assert.deepEqual(refused, [[409, 'Time slot is already booked']]);
    assert.equal(await Appointments.count({ where: { doctorId: booking.doctorId } }), 1);
});

test('AC-1 the database itself refuses a second active appointment in one slot', async () => {
    const { booking } = await bookable();
    const values = { ...booking, patientId: (await patient()).id, status: 'confirmed' };
    await Appointments.create(values);
    await assert.rejects(Appointments.create(values), UniqueConstraintError);
});

test('AC-16 book_appointment for a reserved slot is an error and adds no row', async () => {
    const { booking } = await bookable();
    await bookAppointment(await patient(), booking);
    process.env.MCP_TOKEN = createToken({ ...(await patient()), username: 'p' });

    const { result } = await handleLine(JSON.stringify({
        jsonrpc: '2.0', id: 1, method: 'tools/call',
        params: { name: 'book_appointment', arguments: { doctorId: booking.doctorId, date: DATE, time: '09:00' } }
    }));
    delete process.env.MCP_TOKEN;

    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /Time slot is already booked/);
    assert.equal(await Appointments.count({ where: { doctorId: booking.doctorId } }), 1);
});

test('AC-4 a cancelled appointment leaves the list, keeps its row, and its slot can be booked again', async () => {
    const { booking } = await bookable();
    const actor = await patient();
    const { id } = await bookAppointment(actor, booking);
    assert.deepEqual((await getAppointmentsForPatient(actor, actor.id)).map((appointment) => appointment.id), [id]);

    await cancelAppointment(id, actor, 'ill');
    const row = await Appointments.findByPk(id);
    assert.deepEqual([row.status, row.cancelledBy, row.cancellationReason], ['cancelled', actor.id, 'ill']);
    assert.deepEqual(await getAppointmentsForPatient(actor, actor.id), []);

    await bookAppointment(await patient(), booking);
    assert.equal(await Appointments.count({ where: { doctorId: booking.doctorId } }), 2);
    const { availableSlots } = await getAvailableSlots(booking.doctorId, DATE);
    assert.deepEqual(availableSlots.map((slot) => slot.time), ['10:00:00', '11:00:00']);
});

test('AC-17 AC-21 another patient cannot cancel or list an appointment', async () => {
    const { booking } = await bookable();
    const owner = await patient();
    const other = await patient();
    const { id } = await bookAppointment(owner, booking);

    await assert.rejects(cancelAppointment(id, other), { statusCode: 403 });
    await assert.rejects(getAppointmentsForPatient(other, owner.id), { statusCode: 403 });
    assert.equal((await Appointments.findByPk(id)).status, 'confirmed');
});

test('AC-3 an application is inactive and not listed; approving makes it active and its user a doctor', async () => {
    const { doctor: { departmentId } } = await addDoctor();
    const applicant = await addUser();
    const { specialtyId } = await DoctorSpecialty.findOne();
    const { id } = await createDoctor({ userId: applicant.id, departmentId, specialtyId, licenseNumber: 'L-2', description: 'Heart' });
    const isListed = async () => (await getDoctorsByFilters({ specialty: 'Cardiologist' })).some(({ doctorId }) => doctorId === id);

    assert.equal((await Doctor.findByPk(id)).isActive, false);
    assert.equal(await isListed(), false);

    await approveDoctor(actorOf(await addUser({ role: 'admin' })), id);
    assert.equal((await Doctor.findByPk(id)).isActive, true);
    assert.equal((await User.findByPk(applicant.id)).role, 'doctor');
    assert.equal(await isListed(), true);
});

test('AC-6 a new user cannot sign in before the link, can after it, and the link works once', async () => {
    const email = 'new@example.bg';
    await registerUser({ username: 'New User', email, password: 'secret1', phoneNumber: '+359888111222' });
    const user = await User.findOne({ where: { email } });

    assert.equal(user.isVerified, false);
    assert.match(user.password, /^\$2b\$/);
    await assert.rejects(loginUser(email, 'secret1'), { message: 'Please verify your email!' });

    const token = sentEmails.at(-1).html.match(/verify-email\?token=([0-9a-f]{64})/)[1];
    await verifyEmail(token);
    assert.equal((await user.reload()).isVerified, true);
    assert.ok((await loginUser(email, 'secret1')).accessToken);

    await assert.rejects(verifyEmail(token), { statusCode: 400 });
    assert.equal(await EmailToken.count({ where: { userId: user.id } }), 0);
});

const google = (email) => ({ verifyIdToken: async () => ({ getPayload: () => ({ email, email_verified: true, sub: `g-${email}`, name: 'Google User' }) }) });

test('a Google sign-in uses the account with the same email, and the password of an unverified one stops working', async () => {
    const verified = await addUser();
    assert.equal((await loginWithGoogle('t', google(verified.email))).id, verified.id);
    assert.ok(await loginUser(verified.email, 'secret1'));

    const unverified = await addUser({ isVerified: false });
    assert.equal((await loginWithGoogle('t', google(unverified.email))).id, unverified.id);
    await assert.rejects(loginUser(unverified.email, 'secret1'), { message: 'Wrong email or password!' });
    assert.equal(await User.count({ where: { email: unverified.email } }), 1);
});

test('a new Google user has one account without a password', async () => {
    const { id } = await loginWithGoogle('t', google('first@example.bg'));
    assert.equal((await loginWithGoogle('t', google('first@example.bg'))).id, id);
    assert.equal((await User.findByPk(id)).password, null);
});

test('AC-8 AC-12 a suggestion adds one row without symptoms or a user ID', async () => {
    await addDoctor();
    const before = await TriageLog.count();
    const actor = await patient();
    const result = await suggestSpecialty(actor, 'I have a problem with my heart rhythm', { modelClient: null });
    const [rows] = await sequelize.query('SELECT * FROM triage_logs ORDER BY id DESC');

    assert.equal(rows.length, before + 1);
    assert.deepEqual(Object.keys(rows[0]).sort(), ['created_at', 'duration_ms', 'fallback_reason', 'id', 'model', 'source', 'specialty_id']);
    assert.equal(rows[0].fallback_reason, 'not_configured');
    assert.equal(rows[0].specialty_id, result.specialty?.id ?? null);
    assert.doesNotMatch(JSON.stringify(rows), new RegExp(`heart|${actor.id}`));
});

test('a document is saved, listed, downloaded and deleted only by its owner, and its row is kept', async (t) => {
    t.mock.method(BlockBlobClient.prototype, 'uploadData', async () => {});
    t.mock.method(BlockBlobClient.prototype, 'downloadToBuffer', async () => Buffer.from('content'));
    const owner = await patient();
    const other = await patient();
    const file = { originalname: 'Кръв.pdf', buffer: Buffer.from('content'), mimetype: 'application/pdf', size: 7 };
    const { documentId } = await createDocument(owner, { file, documentType: 'lab_result' });

    assert.deepEqual((await listDocumentsForUser(owner)).map((document) => document.documentName), ['Кръв.pdf']);
    assert.deepEqual(await listDocumentsForUser(other), []);
    assert.equal((await getDocumentBuffer(documentId, owner)).buffer.toString(), 'content');
    await assert.rejects(getDocumentBuffer(documentId, other), { status: 403 });
    await assert.rejects(softDeleteDocument(documentId, other), { status: 403 });

    await softDeleteDocument(documentId, owner);
    assert.deepEqual(await listDocumentsForUser(owner), []);
    await assert.rejects(getDocumentBuffer(documentId, owner), { status: 404 });
    assert.equal((await Document.findByPk(documentId, { paranoid: false })).status, 'deleted');
});
