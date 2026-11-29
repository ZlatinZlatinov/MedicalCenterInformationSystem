const userController = require('express').Router();
const { body, param, matchedData } = require('express-validator');

const { validate } = require('../middlewares/validate');
const { findUserById, createUser, updateUser, deleteUser } = require('../services/userServices');
const { getStatusCode } = require('../utils/errorParser');

const validateUserId = param('id').isUUID()
    .withMessage('Invalid user ID format');

userController.get('/:id', validateUserId, validate, async (req, res) => {
    try {
        const user = await findUserById(req.user, req.params.id);
        res.status(200).json(user);
    } catch (error) {
        res.status(getStatusCode(error)).json({ message: error.message });
    }
});

userController.post('/',
    body('username').isString().withMessage("Username is required!").bail()
        .trim().escape().isLength({ min: 5, max: 255 })
        .withMessage("Username should be between 5 and 255 characters long!"),
    body('email').isString().withMessage("Please enter valid email address!").bail()
        .trim().escape().isEmail()
        .withMessage("Please enter valid email address!"),
    body('phoneNumber').isString().withMessage("Please enter valid phone number!").bail()
        .trim().escape().isMobilePhone('bg-BG')
        .withMessage("Please enter valid phone number!"),
    body('password').isString().withMessage("Password is required!").bail()
        .trim().escape().isLength({ min: 6 })
        .withMessage("Password should be at least 6 characters long!"),
    validate,
    async (req, res) => {
        try {
            const user = await createUser(matchedData(req, { locations: ['body'] }));
            res.status(201).json(user);
        } catch (error) {
            res.status(getStatusCode(error)).json({ message: error.message });
        }
    });

userController.put('/:id', validateUserId,
    body('username').optional().isString().withMessage("Username must be text!").bail()
        .trim().escape().isLength({ min: 5, max: 255 })
        .withMessage("Username should be between 5 and 255 characters long!"),
    body('phoneNumber').optional().isString().withMessage("Please enter valid phone number!").bail()
        .trim().escape().isMobilePhone('bg-BG')
        .withMessage("Please enter valid phone number!"),
    validate,
    async (req, res) => {
        try {
            const user = await updateUser(req.user, req.params.id, matchedData(req, { locations: ['body'] }));
            res.status(200).json(user);
        } catch (error) {
            res.status(getStatusCode(error)).json({ message: error.message });
        }
    });

userController.delete('/:id', validateUserId, validate, async (req, res) => {
    try {
        const user = await deleteUser(req.user, req.params.id);
        res.status(200).json(user);
    } catch (error) {
        res.status(getStatusCode(error)).json({ message: error.message });
    }
});

module.exports = userController;