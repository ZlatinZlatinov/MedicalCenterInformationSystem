const { query } = require('express-validator');

const { validate } = require('../middlewares/validate');
const { getPendingUsers } = require('../services/adminService');
const { errorParser, getStatusCode } = require('../utils/errorParser');

const adminController = require('express').Router();

adminController.get('/staff',
    query('filter').optional().isString().withMessage('Invalid staff filter').bail()
        .isIn(['pending', 'doctors', 'declined', 'approved', 'nurses'])
        .withMessage('Invalid filter. Must be one of: pending, doctors, declined, approved, nurses'),
    validate,
    async (req, res) => {
        const { filter } = req.query;

        let payload = [];

        try {
            switch (filter) {
                case 'pending':
                case 'doctors':
                case 'declined':
                case 'approved':
                    payload = await getPendingUsers(req.user, filter);
                    break;
                case 'nurses': break;
                default: break;
            }

            res.json(payload);
        } catch (error) {
            console.error(error);
            const message = errorParser(error);
            res.status(getStatusCode(error)).json({ message });
        }
    });

module.exports = {
    adminController
}