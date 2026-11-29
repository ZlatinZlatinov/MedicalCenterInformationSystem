const { body } = require('express-validator');

const { validate } = require('../middlewares/validate');
const { suggestSpecialty, MIN_SYMPTOMS_LENGTH, MAX_SYMPTOMS_LENGTH } = require('../services/aiTriageService');
const { getStatusCode } = require('../utils/errorParser');

const triageController = require('express').Router();

// The request body is health data: it must not reach the logs
triageController.post('/',
    body('symptoms').isString().withMessage('Please describe your symptoms').bail()
        .trim().isLength({ min: MIN_SYMPTOMS_LENGTH, max: MAX_SYMPTOMS_LENGTH })
        .withMessage(`Describe your symptoms in ${MIN_SYMPTOMS_LENGTH} to ${MAX_SYMPTOMS_LENGTH} characters`),
    validate,
    async (req, res) => {
        try {
            const result = await suggestSpecialty(req.user, req.body.symptoms);
            res.json(result);
        } catch (error) {
            const status = getStatusCode(error);
            const message = status === 500 ? 'The symptom assistant is not available right now. Please try again later.' : error.message;
            res.status(status).json({ message });
        }
    });

module.exports = {
    triageController
}
