const fs = require('fs');
const { validationResult } = require('express-validator');
const { errorParser } = require('../utils/errorParser');

// Never echo the submitted value back: it may be a password
const formatError = ({ path, msg }) => ({ field: path, msg });

// Runs after the express-validator chains of a route and stops the request with a 400 if any of them failed
function validate(req, res, next) {
    const errors = validationResult(req)
        .formatWith(formatError)
        .array({ onlyFirstError: true });

    if (errors.length === 0) {
        return next();
    }

    // Multer (disk storage) has already saved the file of the rejected request
    if (req.file?.path) {
        fs.unlink(req.file.path, (err) => {
            if (err) {
                console.error("Failed to remove rejected upload: ", err.message);
            }
        });
    }

    res.status(400).json({ message: errorParser(errors), errors });
}

module.exports = {
    validate
}
