const { OAuth2Client } = require('google-auth-library');
const { blackList } = require('../utils/blacklist');
const { createToken } = require('../utils/jwt');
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

async function registerUser(userData) {
    const isExisting = await findUserByEmail(userData.email);

    if (isExisting) {
        throw new Error("User already exists!");
    }

    const user = await createUser(userData);

    return createToken(user);
}

async function logOutUser(token) {
    blackList.add(token);
}

module.exports = {
    loginUser,
    loginWithGoogle,
    logOutUser,
    registerUser
}