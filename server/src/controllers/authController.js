const authController = require('express').Router();
const { body, header } = require('express-validator');

const { sendVerificationEmail } = require('../config/mail');
const { loginUser, loginWithGoogle, logOutUser } = require('../services/authService');
const { createVerificationToken, getTokenRecord } = require('../services/tokenService');
const { createUser, findUserByEmail } = require('../services/userServices');
const { errorParser } = require('../utils/errorParser');
const { hasUser, isGuest } = require('../middlewares/guard');
const { validate } = require('../middlewares/validate');

authController.post('/login', isGuest(),
    body('email').isString().withMessage("Please enter valid email address!").bail()
        .trim().escape().isEmail()
        .withMessage("Please enter valid email address!"),
    body('password').isString().withMessage("Password is required!").bail()
        .trim().escape().isLength({ min: 6 })
        .withMessage("Password should be at least 6 characters long!"),
    validate,
    async (req, res) => {
        const email = req.body.email;
        const password = req.body.password;

        try {
            const payload = await loginUser(email, password);
            res.json(payload);
        } catch (error) {
            console.log("Oops, something went wrong: ", error);

            const message = errorParser(error);
            res.status(401).json({ message });
        }
    });

authController.post('/google', isGuest(),
    body('idToken').isString().withMessage('Google ID token is required!').bail()
        .trim().notEmpty().withMessage('Google ID token is required!'),
    validate,
    async (req, res) => {
        try {
            const payload = await loginWithGoogle(req.body.idToken);
            res.json(payload);
        } catch (error) {
            console.error("Google authentication error: ", error);

            const message = errorParser(error);
            const statusCode = error.statusCode || 401;
            res.status(statusCode).json({ message });
        }
    });

authController.post('/register', isGuest(),
    body('username').isString().withMessage("Username is required!").bail()
        .trim().escape().isLength({ min: 5, max: 255 })
        .withMessage("Username should be between 5 and 255 characters long!"),
    body('email').isString().withMessage("Please enter valid email address!").bail()
        .trim().escape().isEmail()
        .withMessage("Please enter valid email address!"),
    body('phoneNumber').isString().withMessage("Please enter valid phone number!").bail()
        .trim().escape().isLength({ min: 10, max: 13 })
        .withMessage("Please enter valid phone number!").bail()
        .isMobilePhone('bg-BG')
        .withMessage("Please enter valid phone number!"),
    body('password').isString().withMessage("Password is required!").bail()
        .trim().escape().isLength({ min: 6 })
        .withMessage("Password should be at least 6 characters long!"),
    body('confirmPassword').isString().withMessage("Confirm password is required!").bail()
        .trim().escape().custom((value, { req }) => value === req.body.password)
        .withMessage("Password and confirm password fields should be equal!"),
    validate,
    async (req, res) => {
        const username = req.body.username;
        const email = req.body.email;
        const phoneNumber = req.body.phoneNumber;
        const password = req.body.password;

        try {
            const isExisting = await findUserByEmail(email);

            if (isExisting) {
                return res.status(409).json({ message: "User already exists!" });
            }

            const user = await createUser({ username, email, password, phoneNumber });
            const token = await createVerificationToken(user.id);

            await sendVerificationEmail(email, token.token);

            res.status(201).json({ message: 'Verification email sent successfully!' });
        } catch (error) {
            console.log("Something went wrong", error);

            const message = errorParser(error);

            res.status(400).json({ message });
        }
    });

authController.get('/logout', hasUser(),
    header('Authorization').trim().notEmpty().bail()
        .withMessage("Authorization header is required!"),
    validate,
    async (req, res) => {
        const token = req.token;
        
        try {
            await logOutUser(token);
            res.status(204).json({ message: "User logged out." });
        } catch (error) {
            const message = errorParser(error);
            console.log(error);
            res.status(400).json({ message });
        }
    });

authController.post('/verify-email',
    // 32 random bytes in hex, see EmailToken
    body('verificationToken').isString().withMessage("Invalid verification token!").bail()
        .trim().isHexadecimal().withMessage("Invalid verification token!").bail()
        .isLength({ min: 64, max: 64 })
        .withMessage("Invalid verification token!"),
    validate,
    async (req, res) => {
        try {
            const token = req.body.verificationToken;

            const tokenRecord = await getTokenRecord(token);

            if (!tokenRecord?.User) {
                return res.status(400).json({ message: "Invalid token!" });
            }

            if (tokenRecord.expiresAt < new Date()) {
                await tokenRecord.destroy();

                return res.status(400).json({ message: "Token expired!" });
            }

            tokenRecord.User.isVerified = true;

            await tokenRecord.User.save();
            await tokenRecord.destroy();

            res.status(202).json({ message: "Email verified successfully." })
        } catch (error) {
            console.error("Oops, something went wrong: ", error);
            const message = errorParser(error);

            res.status(400).json({ message });
        }
    });

module.exports = {
    authController
}