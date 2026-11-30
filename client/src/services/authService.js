import { HttpError, request } from './http';

const END_POINT = '/api/auth';

export async function loginUser(userData) {
    try {
        return await request(`${END_POINT}/login`, { method: 'POST', body: userData });
    } catch (error) {
        // One sentence for every refusal, so it does not tell which accounts exist
        if (error.status === 400 || error.status === 401) {
            throw new HttpError('Login failed! Wrong email or password!', error.status);
        }

        throw error;
    }
}

export function loginWithGoogle(idToken) {
    return request(`${END_POINT}/google`, {
        method: 'POST', body: { idToken },
        failMessage: 'Google sign-in failed!'
    });
}

export function registerUser(userData) {
    return request(`${END_POINT}/register`, {
        method: 'POST', body: userData,
        failMessage: 'Registration failed!'
    });
}

export function logOutUser(accessToken) {
    return request(`${END_POINT}/logout`, { token: accessToken, failMessage: 'Logout failed!' });
}

export function verifyEmail(verificationToken) {
    return request(`${END_POINT}/verify-email`, {
        method: 'POST', body: { verificationToken },
        failMessage: 'Email verification failed!'
    });
}
