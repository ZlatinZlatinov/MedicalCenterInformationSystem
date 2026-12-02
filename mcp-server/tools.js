const doctorService = require('../server/src/services/doctorService');
const appointmentsService = require('../server/src/services/appointmentsService');

// Every tool calls the service function that the HTTP route calls. No tool takes a user ID:
// the user is always the actor. Results leave out emails, phone numbers and pictures.

const READ_ONLY = { readOnlyHint: true, openWorldHint: false };

const doctorId = { type: 'integer', minimum: 1, description: 'Doctor ID, a positive whole number from list_doctors' };
const date = { type: 'string', format: 'date', description: 'Date as YYYY-MM-DD, in the clinic time zone Europe/Sofia' };

function inputSchema(properties = {}, required = []) {
    return { type: 'object', properties, required, additionalProperties: false };
}

const hoursAndMinutes = (time) => time.slice(0, 5);

const tools = [
    {
        name: 'list_doctors',
        description: 'List the active doctors with their ID, specialties, department and years of experience. Use it to find a doctor or a doctor ID. Both filters need the exact English name, so call it without filters first if you are not sure.',
        inputSchema: inputSchema({
            department: { type: 'string', maxLength: 255, description: 'Exact department name, up to 255 characters' },
            specialty: { type: 'string', maxLength: 255, description: 'Exact specialty name, up to 255 characters' }
        }),
        annotations: READ_ONLY,
        async run(actor, args) {
            const doctors = await doctorService.getDoctorsByFilters(args);

            return doctors.map((doctor) => ({
                doctorId: doctor.doctorId,
                name: doctor.username,
                department: doctor.department,
                specialty: doctor.specialty,
                specialties: doctor.specialties,
                experienceYears: doctor.experience
            }));
        }
    },
    {
        name: 'check_available_slots',
        description: 'Show the free time slots of one doctor on one date, with duration and price. Use it before book_appointment. An empty list means that nothing can be booked on that date.',
        inputSchema: inputSchema({ doctorId, date }, ['doctorId', 'date']),
        annotations: READ_ONLY,
        async run(actor, args) {
            const { schedule, availableSlots } = await appointmentsService.getAvailableSlots(args.doctorId, args.date);

            return {
                doctorId: args.doctorId,
                date: args.date,
                durationMinutes: schedule?.duration ?? null,
                price: schedule?.price ?? null,
                availableSlots: availableSlots.map((slot) => hoursAndMinutes(slot.time))
            };
        }
    },
    {
        name: 'list_my_appointments',
        description: 'List the upcoming appointments that the signed-in user has as a patient, with their IDs. Cancelled ones are left out unless asked for by status. Use it to find an appointment ID for cancel_appointment.',
        inputSchema: inputSchema({
            status: {
                type: 'string',
                enum: ['pending', 'confirmed', 'completed', 'cancelled', 'no-show'],
                description: 'One of pending, confirmed, completed, cancelled, no-show'
            }
        }),
        annotations: READ_ONLY,
        async run(actor, args) {
            const appointments = await appointmentsService.getAppointmentsForPatient(actor, actor.id, args.status);

            return appointments.map((appointment) => ({
                appointmentId: appointment.id,
                doctorId: appointment.doctorId,
                doctorName: appointment.username,
                date: appointment.appointmentDate,
                time: hoursAndMinutes(appointment.appointmentTime),
                status: appointment.status
            }));
        }
    },
    {
        name: 'book_appointment',
        description: 'Book an appointment for the signed-in user with a doctor, in a free slot returned by check_available_slots. The user gets a confirmation email. Confirm the doctor, date and time with the user first.',
        inputSchema: inputSchema({
            doctorId,
            date,
            time: { type: 'string', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$', description: 'Start of the slot as HH:MM, 24-hour clock' },
            isInitial: { type: 'boolean', description: 'true for a first visit, false for a follow-up' },
            isNzok: { type: 'boolean', description: 'true if the visit is covered by NHIF (NZOK), otherwise false' }
        }, ['doctorId', 'date', 'time']),
        annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
        async run(actor, args) {
            const appointment = await appointmentsService.bookAppointment(actor, {
                doctorId: args.doctorId,
                appointmentDate: args.date,
                appointmentTime: args.time,
                isInitial: args.isInitial,
                isNzok: args.isNzok
            });

            return {
                appointmentId: appointment.id,
                doctorId: appointment.doctorId,
                date: appointment.appointmentDate,
                time: hoursAndMinutes(appointment.appointmentTime),
                price: appointment.price,
                status: appointment.status
            };
        }
    },
    {
        name: 'cancel_appointment',
        description: 'Cancel an upcoming appointment by its ID. Allowed for its patient and for its doctor. It cannot be undone, so confirm with the user first.',
        inputSchema: inputSchema({
            appointmentId: { type: 'integer', minimum: 1, description: 'Appointment ID, a positive whole number from list_my_appointments' },
            reason: { type: 'string', maxLength: 500, description: 'Reason for the cancellation, up to 500 characters' }
        }, ['appointmentId']),
        annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
        async run(actor, args) {
            const appointment = await appointmentsService.cancelAppointment(args.appointmentId, actor, args.reason);

            return { appointmentId: appointment.id, status: appointment.status };
        }
    }
];

module.exports = {
    tools
}
