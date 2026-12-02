require('dotenv').config();
const { sequelize } = require('../config/db');
const User = require('../models/User');
const Departments = require('../models/Departments');
const Specialties = require('../models/Specialties');
const Doctor = require('../models/Doctor');
const DoctorSpecialty = require('../models/DoctorSpecialty');
const Nurse = require('../models/Nurse');
const DoctorSchedule = require('../models/DoctorSchedule');
const Appointments = require('../models/Appointment');
const {
    departmentNames,
    specialtyNames,
} = require('../constants/departments');

// Unsplash photo IDs for profile pictures
const DOCTOR_PHOTOS = [
    '1612349317150-e413f6a5b16d',
    '1559839734-2b71ea197ec2',
    '1582750433139-0321e93e927f',
    '1551601651-2a8555f1a136',
    '1576091160399-112ba8d25d1f',
    '1607990281513-53c54ed90e93',
    '1594824476965-e3819d0d8e5b',
    '1607990281513-53c54ed90e93',
    '1594824476967-48c8b964273f',
    '1612349317150-e413f6a5b16d',
    '1582750433139-0321e93e927f',
    '1559839734-2ae71ceb95a6',
    '1576091160399-112ba8d25d1f',
    '1607990281513-53c54ed90e93',
    '1594824476965-e3819d0d8e5b'
];

const NURSE_PHOTOS = [
    '1559839734-2ae71ceb95a6',
    '1612349317150-e413f6a5b16d',
    '1582750433139-0321e93e927f',
    '1551601651-2a8555f1a136',
    '1576091160399-112ba8d25d1f'
];

// English mock data arrays
const ENGLISH_FIRST_NAMES = [
    'John', 'Mary', 'George', 'Helen', 'Michael', 'Anna', 'Peter', 'Sophia',
    'Nicholas', 'Emily', 'Daniel', 'Laura', 'Christopher', 'Grace', 'David',
    'Natalie', 'Victor', 'Olivia', 'Stephen', 'Julia', 'Alexander', 'Emma',
    'Martin', 'Rachel', 'Thomas', 'Samantha', 'Caleb', 'Chloe', 'Ryan', 'Simone'
];

const ENGLISH_LAST_NAMES = [
    'Smith', 'Johnson', 'Brown', 'Taylor', 'Williams', 'Jones', 'Miller',
    'Davis', 'Garcia', 'Rodriguez', 'Martinez', 'Hernandez', 'Lopez', 'Gonzalez',
    'Wilson', 'Anderson', 'Thomas', 'Jackson', 'White', 'Harris', 'Martin',
    'Thompson', 'Moore', 'Walker', 'Hall', 'Allen', 'Young', 'King'
];

const MEDICAL_DESCRIPTIONS = [
    'Experienced specialist focused on clear communication and patient outcomes.',
    'Board-certified physician dedicated to evidence-based, compassionate care.',
    'Clinician skilled in modern diagnostics and collaborative treatment plans.',
    'Patient-centered professional emphasizing prevention and long-term health.',
    'Physician with strong clinical judgment and a personalized care approach.',
    'Known for thorough evaluations and practical, effective treatment plans.',
    'Seasoned expert in managing complex medical cases with multidisciplinary care.',
    'Committed to using up-to-date clinical guidelines to achieve the best results.'
];

const EDUCATION_OPTIONS = [
    'Harvard Medical School',
    'Johns Hopkins University School of Medicine',
    'University of Oxford Medical Sciences',
    'Stanford University School of Medicine',
    'Mayo Clinic Alix School of Medicine'
];

// Department to specialty mapping (prefer matched specialties; fallback allowed)
const departmentSpecialtyMap = {
    Cardiology: ['Cardiologist'],
    Neurology: ['Neurologist'],
    Pediatrics: ['Pediatrician'],
    Orthopedics: ['Orthopedist'],
    Dermatology: ['Dermatologist'],
    Nephrology: ['Nephrologist'],
    Ophthalmology: ['Ophthalmologist'],
    Dentistry: ['Dentist'],
    Psychiatry: ['Psychiatrist'],
};

// Helper function to get random element from array
function getRandomElement(array) {
    return array[Math.floor(Math.random() * array.length)];
}

// Helper function to get random number in range
function getRandomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Helper function to generate random date
function getRandomDate(start, end) {
    return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
}

// Helper function to format time as HH:MM
function formatTime(hours, minutes = 0) {
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:00`;
}

// Helper function to get Unsplash URL
function getUnsplashUrl(photoId, width = 400, height = 400) {
    return `https://images.unsplash.com/photo-${photoId}?w=${width}&h=${height}&fit=crop`;
}

// Clear all tables in reverse dependency order
async function clearTables() {
    console.log('Clearing existing data...');
    try {
        await Appointments.destroy({ where: {}, force: true });
        await DoctorSchedule.destroy({ where: {}, force: true });
        await DoctorSpecialty.destroy({ where: {}, force: true });
        await Doctor.destroy({ where: {}, force: true });
        await Nurse.destroy({ where: {}, force: true });
        await User.destroy({ where: {}, force: true });
        await Specialties.destroy({ where: {}, force: true });
        await Departments.destroy({ where: {}, force: true });
        console.log('All tables cleared successfully.');
    } catch (error) {
        console.error('Error clearing tables:', error);
        throw error;
    }
}

// Seed Departments
async function seedDepartments(transaction) {
    const departments = departmentNames.map(name => ({ name }));
    const createdDepartments = await Departments.bulkCreate(departments, { transaction });
    console.log(`✓ Seeded ${createdDepartments.length} departments`);
    return createdDepartments;
}

// Seed Specialties
async function seedSpecialties(transaction) {
    const specialties = specialtyNames.map(name => ({ name }));
    const createdSpecialties = await Specialties.bulkCreate(specialties, { transaction });
    console.log(`✓ Seeded ${createdSpecialties.length} specialties`);
    return createdSpecialties;
}

// Seed Users
async function seedUsers(transaction) {
    const users = [];
    const defaultPassword =  '$2a$10$2Z/7V4Yb31SBjlJIHV5EcePr4fC7KIL8bGdWtgn8W32KQ0whkX7ne'; //Password123!

    // Admin users (1-2)
    const adminCount = getRandomInt(1, 2);
    for (let i = 0; i < adminCount; i++) {
        const firstName = getRandomElement(ENGLISH_FIRST_NAMES);
        const lastName = getRandomElement(ENGLISH_LAST_NAMES);
        users.push({
            username: `${firstName.toLowerCase()}.${lastName.toLowerCase()}`,
            email: `admin${i + 1}@medicalcenter.bg`,
            password: defaultPassword,
            role: 'admin',
            provider: 'local',
            isVerified: true,
            phoneNumber: `+3598${getRandomInt(10000000, 99999999)}`
        });
    }

    // Patient users (5-10)
    const patientCount = getRandomInt(5, 10);
    for (let i = 0; i < patientCount; i++) {
        const firstName = getRandomElement(ENGLISH_FIRST_NAMES);
        const lastName = getRandomElement(ENGLISH_LAST_NAMES);
        users.push({
            username: `${firstName.toLowerCase()}.${lastName.toLowerCase()}.patient`,
            email: `patient${i + 1}@example.bg`,
            password: defaultPassword,
            role: 'user',
            provider: 'local',
            isVerified: true,
            phoneNumber: `+3598${getRandomInt(10000000, 99999999)}`
        });
    }

    // Doctor users (8-15)
    const doctorCount = getRandomInt(8, 15);
    for (let i = 0; i < doctorCount; i++) {
        const firstName = getRandomElement(ENGLISH_FIRST_NAMES);
        const lastName = getRandomElement(ENGLISH_LAST_NAMES);
        users.push({
            username: `dr.${firstName.toLowerCase()}.${lastName.toLowerCase()}`,
            email: `doctor${i + 1}@medicalcenter.bg`,
            password: defaultPassword,
            role: 'doctor',
            provider: 'local',
            isVerified: true,
            phoneNumber: `+3598${getRandomInt(10000000, 99999999)}`
        });
    }

    // Nurse users (3-5)
    const nurseCount = getRandomInt(3, 5);
    for (let i = 0; i < nurseCount; i++) {
        const firstName = getRandomElement(ENGLISH_FIRST_NAMES);
        const lastName = getRandomElement(ENGLISH_LAST_NAMES);
        users.push({
            username: `${firstName.toLowerCase()}.${lastName.toLowerCase()}.nurse`,
            email: `nurse${i + 1}@medicalcenter.bg`,
            password: defaultPassword,
            role: 'nurse',
            provider: 'local',
            isVerified: true,
            phoneNumber: `+3598${getRandomInt(10000000, 99999999)}`
        });
    }

    const createdUsers = await User.bulkCreate(users, { transaction });
    console.log(`✓ Seeded ${createdUsers.length} users (${adminCount} admin, ${patientCount} patients, ${doctorCount} doctors, ${nurseCount} nurses)`);
    return createdUsers;
}

// Seed Doctors and M:N DoctorSpecialties
async function seedDoctors(users, departments, specialties, transaction) {
    const doctorUsers = users.filter(u => u.role === 'doctor');
    const doctors = [];
    let photoIndex = 0;
    const specialtiesByName = Object.fromEntries(specialties.map(s => [s.name, s]));
    const fallbackSpecialties = specialties;

    for (let i = 0; i < doctorUsers.length; i++) {
        const user = doctorUsers[i];
        const department = getRandomElement(departments);

        doctors.push({
            userId: user.id,
            departmentId: department.id,
            licenseNumber: `MD-${getRandomInt(10000, 99999)}-${getRandomInt(2000, 2024)}`,
            education: getRandomElement(EDUCATION_OPTIONS),
            description: getRandomElement(MEDICAL_DESCRIPTIONS),
            experience: getRandomInt(2, 25),
            isActive: Math.random() > 0.2, // 80% active
            isNzok: Math.random() > 0.4, // 60% accept NZOK
            profilePicture: getUnsplashUrl(DOCTOR_PHOTOS[photoIndex % DOCTOR_PHOTOS.length])
        });
        photoIndex++;
    }

    const createdDoctors = await Doctor.bulkCreate(doctors, { transaction });
    console.log(`✓ Seeded ${createdDoctors.length} doctors`);

    // Seed DoctorSpecialty entries (M:N)
    const doctorSpecialtyEntries = [];
    for (let i = 0; i < createdDoctors.length; i++) {
        const doc = createdDoctors[i];
        const department = departments.find(d => d.id === doc.departmentId) || departments[0];
        const allowedSpecialtyNames = departmentSpecialtyMap[department.name] || specialtyNames;
        const allowedSpecialties = allowedSpecialtyNames
            .map(name => specialtiesByName[name])
            .filter(Boolean);
        const pool = allowedSpecialties.length ? allowedSpecialties : fallbackSpecialties;

        // Primary specialty
        const primarySpecialty = getRandomElement(pool);
        doctorSpecialtyEntries.push({
            doctorId: doc.id,
            specialtyId: primarySpecialty.id,
            isPrimary: true
        });

        // 50% chance of a second (secondary) specialty to demonstrate M:N
        if (Math.random() > 0.4 && fallbackSpecialties.length > 1) {
            // Pick a secondary specialty different from primary
            const otherSpecialties = fallbackSpecialties.filter(s => s.id !== primarySpecialty.id);
            const secondarySpecialty = getRandomElement(otherSpecialties);
            if (secondarySpecialty) {
                doctorSpecialtyEntries.push({
                    doctorId: doc.id,
                    specialtyId: secondarySpecialty.id,
                    isPrimary: false
                });
            }
        }
    }

    const createdDoctorSpecialties = await DoctorSpecialty.bulkCreate(doctorSpecialtyEntries, { transaction });
    console.log(`✓ Seeded ${createdDoctorSpecialties.length} doctor-specialty M:N associations`);

    return createdDoctors;
}

// Seed Nurses
async function seedNurses(users, departments, specialties, transaction) {
    const nurseUsers = users.filter(u => u.role === 'nurse');
    const nurses = [];
    let photoIndex = 0;
    const specialtiesByName = Object.fromEntries(specialties.map(s => [s.name, s]));
    const fallbackSpecialties = specialties;

    for (let i = 0; i < nurseUsers.length; i++) {
        const user = nurseUsers[i];
        const department = getRandomElement(departments);
        const allowedSpecialtyNames = departmentSpecialtyMap[department.name] || specialtyNames;
        const allowedSpecialties = allowedSpecialtyNames
            .map(name => specialtiesByName[name])
            .filter(Boolean);
        const specialty = getRandomElement(allowedSpecialties.length ? allowedSpecialties : fallbackSpecialties);

        nurses.push({
            userId: user.id,
            departmentId: department.id,
            specialtyId: specialty.id,
            licenseNumber: `RN-${getRandomInt(10000, 99999)}-${getRandomInt(2000, 2024)}`,
            experience: getRandomInt(1, 20),
            profilePicture: getUnsplashUrl(NURSE_PHOTOS[photoIndex % NURSE_PHOTOS.length]),
            isActive: Math.random() > 0.2 // 80% active
        });
        photoIndex++;
    }

    const createdNurses = await Nurse.bulkCreate(nurses, { transaction });
    console.log(`✓ Seeded ${createdNurses.length} nurses`);
    return createdNurses;
}

// Seed Doctor Schedules
async function seedDoctorSchedules(doctors, transaction) {
    const schedules = [];
    const daysOfWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const timeSlots = [
        { start: 8, end: 12 },   // Morning
        { start: 13, end: 17 },  // Afternoon
        { start: 9, end: 13 },   // Mid-morning
        { start: 14, end: 18 }   // Mid-afternoon
    ];

    for (const doctor of doctors) {
        if (!doctor.isActive) continue;

        // One for the whole week, as in the schedule form
        const duration = getRandomElement([30, 45, 60]);
        const isFree = Math.random() > 0.3; // 70% free appointments
        const price = isFree ? 0 : getRandomInt(50, 200);

        // Each doctor has schedule for weekdays (Monday-Friday)
        for (let dayIndex = 0; dayIndex < 5; dayIndex++) {
            const day = daysOfWeek[dayIndex];
            const timeSlot = getRandomElement(timeSlots);
            const isAvailable = Math.random() > 0.1; // 90% available

            if (isAvailable) {
                schedules.push({
                    doctorId: doctor.id,
                    dayOfWeek: day,
                    isAvailable: true,
                    startTime: formatTime(timeSlot.start),
                    endTime: formatTime(timeSlot.end),
                    duration,
                    isFree,
                    price
                });
            }
        }
    }

    const createdSchedules = await DoctorSchedule.bulkCreate(schedules, { transaction });
    console.log(`✓ Seeded ${createdSchedules.length} doctor schedule entries`);
    return createdSchedules;
}

// Seed Appointments
async function seedAppointments(doctors, users, transaction) {
    const patientUsers = users.filter(u => u.role === 'user');
    const activeDoctors = doctors.filter(d => d.isActive);
    const appointments = [];
    const statuses = ['pending', 'confirmed', 'completed', 'cancelled', 'no-show'];

    // Track used time slots to avoid duplicates (doctorId + date + time)
    const usedSlots = new Set();

    // Generate appointments for the past 30 days and next 60 days
    const today = new Date();
    const pastDate = new Date(today);
    pastDate.setDate(pastDate.getDate() - 30);
    const futureDate = new Date(today);
    futureDate.setDate(futureDate.getDate() + 60);

    const appointmentCount = getRandomInt(20, 40);
    let attempts = 0;
    const maxAttempts = appointmentCount * 10; // Prevent infinite loops

    while (appointments.length < appointmentCount && attempts < maxAttempts) {
        attempts++;
        const doctor = getRandomElement(activeDoctors);
        const patient = getRandomElement(patientUsers);
        const appointmentDate = getRandomDate(pastDate, futureDate);
        const dateStr = appointmentDate.toISOString().split('T')[0];

        // Generate random time between 8:00 and 17:00
        const hour = getRandomInt(8, 17);
        const minute = getRandomElement([0, 15, 30, 45]);
        const appointmentTime = formatTime(hour, minute);

        // Check for duplicate slot
        const slotKey = `${doctor.id}-${dateStr}-${appointmentTime}`;
        if (usedSlots.has(slotKey)) {
            continue; // Skip this iteration, try again
        }
        usedSlots.add(slotKey);

        const status = getRandomElement(statuses);
        const isInitial = Math.random() > 0.5;
        const isNzok = doctor.isNzok && Math.random() > 0.4;
        const duration = getRandomElement([30, 45, 60]);
        const price = isNzok ? 0 : getRandomInt(50, 200);

        const appointment = {
            doctorId: doctor.id,
            patientId: patient.id,
            appointmentDate: dateStr,
            appointmentTime: appointmentTime,
            status: status,
            isInitial: isInitial,
            isNzok: isNzok,
            duration: duration,
            price: price
        };

        // Add cancellation info if cancelled
        if (status === 'cancelled') {
            appointment.cancelledAt = new Date(appointmentDate.getTime() - getRandomInt(1, 7) * 24 * 60 * 60 * 1000);
            appointment.cancelledBy = Math.random() > 0.5 ? patient.id : null;
            appointment.cancellationReason = getRandomElement([
                'Schedule change',
                'Personal reasons',
                'Illness',
                'Other reason'
            ]);
        }

        appointments.push(appointment);
    }

    if (appointments.length < appointmentCount) {
        console.log(`⚠ Warning: Only created ${appointments.length} appointments (requested ${appointmentCount}) due to slot conflicts`);
    }

    const createdAppointments = await Appointments.bulkCreate(appointments, { transaction });
    console.log(`✓ Seeded ${createdAppointments.length} appointments`);
    return createdAppointments;
}

// Main seeding function
async function seedDatabase(clearFirst = false) {
    const transaction = await sequelize.transaction();

    try {
        await sequelize.authenticate();
        console.log('Database connection established.');

        if (clearFirst) {
            await clearTables();
        }

        console.log('\nStarting database seeding...\n');

        // Seed in dependency order
        const departments = await seedDepartments(transaction);
        const specialties = await seedSpecialties(transaction);
        const users = await seedUsers(transaction);
        const doctors = await seedDoctors(users, departments, specialties, transaction);
        const nurses = await seedNurses(users, departments, specialties, transaction);
        const schedules = await seedDoctorSchedules(doctors, transaction);
        const appointments = await seedAppointments(doctors, users, transaction);

        await transaction.commit();

        console.log('\n✓ Database seeding completed successfully!');
        console.log('\nSummary:');
        console.log(`  - Departments: ${departments.length}`);
        console.log(`  - Specialties: ${specialties.length}`);
        console.log(`  - Users: ${users.length}`);
        console.log(`  - Doctors: ${doctors.length}`);
        console.log(`  - Nurses: ${nurses.length}`);
        console.log(`  - Doctor Schedules: ${schedules.length}`);
        console.log(`  - Appointments: ${appointments.length}`);
        console.log('\nDefault password for all users: Password123!');

        process.exit(0);
    } catch (error) {
        await transaction.rollback();
        console.error('\n✗ Database seeding failed:', error);
        process.exit(1);
    }
}

// Check for --clear flag
const clearFirst = process.argv.includes('--clear');

// Run seeding
seedDatabase(clearFirst);

