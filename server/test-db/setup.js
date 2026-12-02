// Must be required first. These tests delete everything in the database they use, so only
// TEST_DB_* are read, never the DB_* of .env, and only a local database whose name ends in _test is accepted.
require('../test/setup');
const { after, mock } = require('node:test');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const { TEST_DB_HOST = '127.0.0.1', TEST_DB_PORT = '3306', TEST_DB_USER, TEST_DB_PASS = '', TEST_DB_NAME } = process.env;

if (!TEST_DB_USER || !TEST_DB_NAME) {
    throw new Error('Set TEST_DB_USER, TEST_DB_PASS and TEST_DB_NAME (and TEST_DB_HOST, TEST_DB_PORT): see README, Tests and Checks');
}

if (!['127.0.0.1', 'localhost'].includes(TEST_DB_HOST) || !/^\w+_test$/.test(TEST_DB_NAME)) {
    throw new Error('Refused: the database tests run only on this machine, in a database whose name ends in _test');
}

Object.assign(process.env, {
    DB_HOST: TEST_DB_HOST, DB_PORT: TEST_DB_PORT, DB_USER: TEST_DB_USER, DB_PASS: TEST_DB_PASS, DB_NAME: TEST_DB_NAME, DB_SSL: 'false'
});

const { sequelize } = require('../src/config/db');
const { transporter } = require('../src/config/mail');
require('../src/models');

const serverDir = path.join(__dirname, '..');
const sentEmails = [];

mock.method(transporter, 'sendMail', async (message) => { sentEmails.push(message); });
mock.method(console, 'log', () => {});
after(() => sequelize.close());

function run(...args) {
    const { status, stdout, stderr } = spawnSync(process.execPath, args, {
        cwd: serverDir, encoding: 'utf8', env: { ...process.env, NODE_ENV: 'development' }
    });

    if (status !== 0) {
        throw new Error(`${args.join(' ')} failed:\n${stdout}\n${stderr}`);
    }
}

// The same command as npm run db:migrate
const migrate = (command = 'db:migrate') => run('node_modules/sequelize-cli/lib/sequelize', command);
const seed = () => run('src/utils/seedDatabase.js');

// An empty database with the schema of the migrations
async function resetDatabase() {
    await sequelize.getQueryInterface().dropAllTables();
    migrate();
}

let count = 0;

async function addUser(values = {}) {
    count++;
    return sequelize.models.User.create({
        username: `User ${count}`, email: `user${count}@example.bg`, password: 'secret1', isVerified: true, phoneNumber: `+35988800${1000 + count}`, ...values
    });
}

async function addDoctor(values = {}) {
    const { User, Doctor, Departments, Specialties, DoctorSpecialty } = sequelize.models;
    const user = await addUser({ role: 'doctor' });
    const [department] = await Departments.findOrCreate({ where: { name: 'Cardiology' } });
    const [specialty] = await Specialties.findOrCreate({ where: { name: 'Cardiologist' } });
    const doctor = await Doctor.create({
        userId: user.id, departmentId: department.id, licenseNumber: 'L-1', description: 'Heart', experience: 5, isActive: true, profilePicture: 'a.jpg', ...values
    });
    await DoctorSpecialty.create({ doctorId: doctor.id, specialtyId: specialty.id, isPrimary: true });

    return { user, doctor, actor: actorOf(await User.findByPk(user.id)) };
}

const actorOf = ({ id, email, role }) => ({ id, email, role });

module.exports = { sequelize, sentEmails, migrate, seed, resetDatabase, addUser, addDoctor, actorOf };
