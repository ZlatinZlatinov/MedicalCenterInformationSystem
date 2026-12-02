const { OAuth2Client } = require('google-auth-library');
const { sendVerificationEmail } = require('../config/mail');
const { blackList } = require('../utils/blacklist');
const { badRequest, conflict } = require('../utils/errors');
const { createToken } = require('../utils/jwt');
const { createVerificationToken, getTokenRecord } = require('./tokenService');
const { findUserByEmail, createUser } = require('./userServices');

async function loginUser(email, password) {
    const user = await findUserByEmail(email);

    if (!user) {
        throw new Error("Wrong email or password!");
    }

    if(!user.isVerified) {
        throw new Error("Please verify your email!");
    }

    const isValid = await user.validatePassword(password);

    if (!isValid) {
        throw new Error("Wrong email or password!");
    }

    const token = createToken(user);

    return {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        accessToken: token
    }
}

async function loginWithGoogle(idToken, customOAuthClient = null) {
    if (!idToken) {
        throw new Error("Google ID token is required!");
    }

    const client = customOAuthClient || new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
    let payload;

    try {
        const ticket = await client.verifyIdToken({
            idToken,
            audience: process.env.GOOGLE_CLIENT_ID,
        });
        payload = ticket.getPayload();
    } catch (err) {
        const error = new Error("Invalid Google token: " + err.message);
        error.statusCode = 401;
        throw error;
    }

    if (!payload || !payload.email) {
        const error = new Error("Invalid Google token payload!");
        error.statusCode = 400;
        throw error;
    }

    if (!payload.email_verified) {
        const error = new Error("Google email is not verified!");
        error.statusCode = 403;
        throw error;
    }

    let user = await findUserByEmail(payload.email);

    if (user) {
        // Link Google account to existing user if not yet linked
        let shouldSave = false;

        if (!user.googleId) {
            user.googleId = payload.sub;
            shouldSave = true;
        }

        if (!user.isVerified) {
            // Nobody has proven that this address is theirs, so the password may belong to somebody else
            user.password = null;
            user.isVerified = true;
            shouldSave = true;
        }

        if (shouldSave) {
            await user.save();
        }
    } else {
        // Create new user with Google provider and null password
        user = await createUser({
            username: payload.name || payload.email.split('@')[0],
            email: payload.email,
            password: null,
            googleId: payload.sub,
            provider: 'google',
            isVerified: true,
            role: 'user',
            phoneNumber: null
        });
    }

    const token = createToken(user);

    return {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        accessToken: token
    };
}

// The user cannot sign in before the email is verified
async function registerUser({ username, email, password, phoneNumber }) {
    const isExisting = await findUserByEmail(email);

    if (isExisting) {
        throw conflict("User already exists!");
    }

    const user = await createUser({ username, email, password, phoneNumber });
    const { token } = await createVerificationToken(user.id);

    await sendVerificationEmail(email, token);
}

async function verifyEmail(token) {
    const tokenRecord = await getTokenRecord(token);

    if (!tokenRecord?.User) {
        throw badRequest("Invalid token!");
    }

    if (tokenRecord.expiresAt < new Date()) {
        await tokenRecord.destroy();
        throw badRequest("Token expired!");
    }

    tokenRecord.User.isVerified = true;

    await tokenRecord.User.save();
    await tokenRecord.destroy();
}

async function logOutUser(token) {
    blackList.add(token);
}

module.exports = {
    loginUser,
    loginWithGoogle,
    logOutUser,
    registerUser,
    verifyEmail
}