const { hasUser, isDoctor } = require('../middlewares/guard');
const { validate } = require('../middlewares/validate');
const { bookAppointment, getAppointmentsForPatient, cancelAppointment, getAppointmentsForDoctor } = require('../services/appointmentsService');
const { errorParser, getStatusCode } = require('../utils/errorParser');
const { body, param, query } = require('express-validator');

const appontintmentsController = require('express').Router();

appontintmentsController.post('/', hasUser(),
    body('doctorId').not().isArray().withMessage('Invalid doctor ID').bail()
        .isInt({ min: 1 })
        .withMessage('Invalid doctor ID'),
    body('appointmentDate').isString().withMessage('Invalid appointment date. Use YYYY-MM-DD').bail()
        .isDate({ format: 'YYYY-MM-DD', strictMode: true })
        .withMessage('Invalid appointment date. Use YYYY-MM-DD'),
    body('appointmentTime').isString().withMessage('Invalid appointment time. Use HH:MM').bail()
        .matches(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/)
        .withMessage('Invalid appointment time. Use HH:MM'),
    body('isInitial').optional().not().isArray().withMessage('isInitial must be true or false').bail()
        .isBoolean().withMessage('isInitial must be true or false').bail()
        .toBoolean(),
    body('isNzok').optional().not().isArray().withMessage('isNzok must be true or false').bail()
        .isBoolean().withMessage('isNzok must be true or false').bail()
        .toBoolean(),
    validate,
    async (req, res) => {
        const { doctorId, isInitial, isNzok, appointmentDate, appointmentTime } = req.body;

        try {
            const appointment = await bookAppointment(req.user, {
                doctorId: parseInt(doctorId),
                isInitial,
                appointmentDate,
                appointmentTime,
                isNzok: isNzok || false
            });

            res.status(201).json({
                message: 'Appointment booked successfully',
                appointment: {
                    id: appointment.id,
                    doctorId: appointment.doctorId,
                    appointmentDate: appointment.appointmentDate,
                    appointmentTime: appointment.appointmentTime,
                    status: appointment.status,
                    price: appointment.price
                }
            });
        } catch (error) {
            console.log(error);
            const statusCode = getStatusCode(error);
            const message = statusCode === 500 ? "Failed to book appointment" : errorParser(error);
            res.status(statusCode).json({ message })
        }
    });

// Get upcoming appointments for a patient
appontintmentsController.get('/patient/:patientId',
    hasUser(),
    param('patientId')
        .isUUID()
        .withMessage('Invalid patient ID format'),
    query('status')
        .optional()
        .isIn(['pending', 'confirmed', 'completed', 'cancelled', 'no-show'])
        .withMessage('Invalid status. Must be one of: pending, confirmed, completed, cancelled, no-show'),
    validate,
    async (req, res) => {
        try {
            const { patientId } = req.params;
            const { status } = req.query;

            const payload = await getAppointmentsForPatient(req.user, patientId, status);

            res.status(200).json(payload);
        } catch (error) {
            console.error("Error fetching patient appointments: ", error);
            const statusCode = getStatusCode(error);
            const message = statusCode === 500 ? "Failed to fetch appointments" : errorParser(error);
            res.status(statusCode).json({ message });
        }
    }
);

// Get upcoming appointments for doctor
appontintmentsController.get('/doctor/:doctorId',
    isDoctor(),
    param('doctorId')
        .isUUID()
        .withMessage('Invalid doctor ID format'),
    query('filter')
        .optional()
        .isIn(['today', 'week', 'month', 'all'])
        .withMessage('Invalid filter. Must be one of: today, week, month, all'),
    validate,
    async (req, res) => {
        try {
            const doctorId = req.params.doctorId;
            const { filter = 'all' } = req.query;

            const payload = await getAppointmentsForDoctor(req.user, doctorId, filter);

            res.status(200).json(payload);
        } catch (error) {
            console.error("Error fetching doctor appointments: ", error);
            const statusCode = getStatusCode(error);
            const message = statusCode === 500 ? "Failed to fetch appointments" : errorParser(error);
            res.status(statusCode).json({ message });
        }
    }
);

// Cancel an appointment 
appontintmentsController.patch('/:id/cancel',
    hasUser(),
    param('id').isInt({ min: 1 })
        .withMessage('Invalid appointment ID'),
    body('reason').optional({ values: 'null' }).isString().withMessage('Cancellation reason must be text').bail()
        .trim().isLength({ max: 500 })
        .withMessage('Cancellation reason should be up to 500 characters long'),
    validate,
    async (req, res) => {
        const { id } = req.params;
        const reason = req.body?.reason;

        try {
            const appointment = await cancelAppointment(id, req.user, reason);
            res.json(appointment);
        } catch (error) {
            console.error("Oops, something went wrong: ", error);
            const statusCode = getStatusCode(error, null);
            const message = statusCode ? errorParser(error) : "Failed to cancel appointment";
            res.status(statusCode ?? 400).json({ message });
        }
    });

module.exports = {
    appontintmentsController
}