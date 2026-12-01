const doctorController = require('express').Router();
const { body, param, header, query } = require('express-validator');

const { isDoctor, hasUser, isAdmin } = require('../middlewares/guard');
const { validate } = require('../middlewares/validate');
const { createScheduleForAllDays, getScheduleForDoctor } = require('../services/doctorSchedule');
const { getDoctorById, getDoctorsByFilters, createDoctor, approveDoctor, declineDoctor } = require('../services/doctorService');
const { errorParser, getStatusCode } = require('../utils/errorParser');
const { upload, handleMulterError, resolveProfilePictureUrl } = require('../config/fileStorage');
const { getAvailableSlots } = require('../services/appointmentsService');

const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

function hasUniqueDays(weekDays) {
    const days = weekDays.map((day) => day?.dayOfWeek);
    return new Set(days).size === days.length;
}

// A working day needs both times, in order; times of the same format compare as text
function hasValidWorkingHours(day) {
    if (!day || typeof day !== 'object') {
        return false;
    }

    const { isAvailable, startTime, endTime } = day;

    if (!startTime || !endTime) {
        return isAvailable === false && !startTime && !endTime;
    }

    return String(startTime).slice(0, 5) < String(endTime).slice(0, 5);
}

// Save the schedule: replaces the whole week
doctorController.post('/schedule', isDoctor(),
    header('Authorization').trim().notEmpty().bail()
        .withMessage("Authorization header is required!"),
    body('duration').not().isArray().withMessage("Enter valid schedule duration!").bail()
        .isInt({ gt: 0, lt: 61 }).withMessage("Enter valid schedule duration!").bail()
        .toInt(),
    body('isFree').not().isArray().withMessage("Enter valid boolean option!").bail()
        .isBoolean().withMessage("Enter valid boolean option!").bail()
        .toBoolean(),
    body('price').optional().not().isArray().withMessage("Enter valid price number between 0 and 500!").bail()
        .isFloat({ min: 0, max: 500 })
        .withMessage("Enter valid price number between 0 and 500!"),
    body('weekDays').isArray({ min: 1, max: 7 }).withMessage("Enter between 1 and 7 week days!").bail()
        .custom(hasUniqueDays)
        .withMessage("Each week day can be entered only once!"),
    body('weekDays.*.dayOfWeek').isString().withMessage("Enter valid day of week!").bail()
        .isIn(DAYS_OF_WEEK)
        .withMessage("Enter valid day of week!"),
    body('weekDays.*.isAvailable').not().isArray().withMessage("Enter valid availability option!").bail()
        .isBoolean().withMessage("Enter valid availability option!").bail()
        .toBoolean(),
    body(['weekDays.*.startTime', 'weekDays.*.endTime']).optional({ values: 'falsy' })
        .isString().withMessage("Enter valid time in HH:MM format!").bail()
        .matches(TIME_PATTERN)
        .withMessage("Enter valid time in HH:MM format!"),
    body('weekDays.*').custom(hasValidWorkingHours)
        .withMessage("Start time should be before end time!"),
    validate,
    async (req, res) => {
        const { weekDays, duration, isFree, price } = req.body;

        try {
            const payload = await createScheduleForAllDays(req.user, weekDays, duration, isFree, price);
            res.json(payload);
        } catch (error) {
            console.log("Oops, something went wrong: ", error);
            const status = getStatusCode(error);
            const message = status === 500 ? 'The schedule could not be saved' : errorParser(error);
            res.status(status).json({ message });
        }
    });

// Get the saved schedule of the signed-in doctor. Must stay before /:doctorId
doctorController.get('/schedule', isDoctor(),
    async (req, res) => {
        try {
            const payload = await getScheduleForDoctor(req.user);
            res.json(payload);
        } catch (error) {
            console.log("Oops, something went wrong: ", error);
            const status = getStatusCode(error);
            const message = status === 500 ? 'The schedule could not be loaded' : errorParser(error);
            res.status(status).json({ message });
        }
    });

// Get doctor details
doctorController.get('/:doctorId',
    param('doctorId').trim().isInt({ min: 1 })
        .withMessage("Invalid doctor ID"),
    validate,
    async (req, res) => {
        const doctorId = req.params.doctorId;
        try {
            const payload = await getDoctorById(doctorId);
            res.json(payload);
        } catch (error) {
            console.log("Oops, something went wrong, ", error);
            const status = getStatusCode(error);
            const message = status === 500 ? 'The doctor could not be loaded' : errorParser(error);
            res.status(status).json({ message });
        }
    });

//Get all doctors 
doctorController.get('/',
    query('department').optional().trim().isString()
        .withMessage('Department must be a valid string.'),
    query('specialty').optional().trim().isString()
        .withMessage('Specialty must be a valid string.'),
    validate,
    async (req, res) => {
        const queryParams = req.query;

        try {
            const filters = {};
            if (queryParams.department) {
                filters.department = queryParams.department;
            }
            if (queryParams.specialty) {
                filters.specialty = queryParams.specialty;
            }

            const payload = await getDoctorsByFilters(filters);
            res.json(payload);
        } catch (error) {
            console.log("Oops, something went wrong, ", error);
            const status = getStatusCode(error);
            const message = status === 500 ? 'The doctors could not be loaded' : errorParser(error);
            res.status(status).json({ message });
        }
    });

// Register for a doctor
doctorController.post('/register', hasUser(), upload.single('profilePicture'), handleMulterError,
    body('departmentId').not().isArray().withMessage('Please choose a department!').bail()
        .isInt({ min: 1 })
        .withMessage('Please choose a department!'),
    body('specialtyId').not().isArray().withMessage('Please choose a specialty!').bail()
        .isInt({ min: 1 })
        .withMessage('Please choose a specialty!'),
    body('licenseNumber').isString().withMessage('License number is required!').bail()
        .trim().isLength({ min: 1, max: 255 })
        .withMessage('License number should be between 1 and 255 characters long!'),
    body('education').optional({ values: 'null' }).isString().withMessage('Education must be text!').bail()
        .trim().isLength({ max: 255 })
        .withMessage('Education should be up to 255 characters long!'),
    body('description').isString().withMessage('Description is required!').bail()
        .trim().isLength({ min: 1, max: 5000 })
        .withMessage('Description should be between 1 and 5000 characters long!'),
    body('experience').not().isArray().withMessage('Experience should be between 0 and 80 years!').bail()
        .isInt({ min: 0, max: 80 })
        .withMessage('Experience should be between 0 and 80 years!'),
    body('profilePicture').custom((value, { req }) => Boolean(req.file))
        .withMessage('Profile picture is required.'),
    validate,
    async (req, res) => {
        const { specialtyId, departmentId, licenseNumber,
            education, description, experience } = req.body;
        const userId = req.user.id;

        try {
            const profilePicture = await resolveProfilePictureUrl(req.file);

            const payload = await createDoctor({
                userId,
                specialtyId,
                departmentId,
                licenseNumber,
                education,
                description,
                experience,
                profilePicture,
            });

            res.json(payload);
        } catch (error) {
            console.log("Oops, something went wrong: \n", error);
            const message = errorParser(error);
            res.status(400).json({ message });
        }
    });

// Get availble time slots for a doctor on a specific date
doctorController.get('/:doctorId/schedule',
    param('doctorId').trim().isInt({ min: 1 })
        .withMessage("Invalid doctor ID"),
    query('date').isString().withMessage("Date parameter is required!").bail()
        .isDate({ format: 'YYYY-MM-DD', strictMode: true })
        .withMessage("Invalid date format. Use YYYY-MM-DD"),
    validate,
    async (req, res) => {
        try {
            const doctorId = req.params.doctorId;
            const { date } = req.query;

            const payload = await getAvailableSlots(doctorId, date);
            res.json(payload);
        } catch (error) {
            console.log("Oops, something went wrong: ", error);
            res.status(400).json({ message: "Failed to fetch schedule." });
        }
    });

doctorController.patch('/:doctorId/approve', isAdmin(),
    param('doctorId').trim().isInt({ min: 1 })
        .withMessage("Invalid doctor ID"),
    validate,
    async (req, res) => {
        const doctorId = req.params.doctorId;

        try {
            const payload = await approveDoctor(req.user, doctorId);
            res.json(payload);
        } catch (error) {
            console.error(error);
            const message = errorParser(error);
            res.status(getStatusCode(error, 400)).json({ message });
        }
    });

doctorController.patch('/:doctorId/decline', isAdmin(),
    param('doctorId').trim().isInt({ min: 1 })
        .withMessage("Invalid doctor ID"),
    validate,
    async (req, res) => {
        const doctorId = req.params.doctorId;

        try {
            const payload = await declineDoctor(req.user, doctorId);
            res.json(payload);
        } catch (error) {
            console.error(error);
            const message = errorParser(error);
            res.status(getStatusCode(error, 400)).json({ message });
        }
    });

module.exports = {
    doctorController
}