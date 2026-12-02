// Keeps the signed-in user for the life of the tab. It only decides what the page shows:
// the server checks the token on every request.
const TOKEN_KEY = 'accessToken';
const USER_KEY = 'authUser';

export const GUEST = Object.freeze({
    id: '',
    role: '',
    email: '',
    username: '',
    isLoggedIn: false,
    accessToken: null
});

function isExpired(token) {
    try {
        const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
        return JSON.parse(atob(payload)).exp * 1000 <= Date.now();
    } catch {
        return true;
    }
}

export function saveSession({ id, role, email, username, isLoggedIn, accessToken }) {
    if (!isLoggedIn) {
        sessionStorage.removeItem(TOKEN_KEY);
        sessionStorage.removeItem(USER_KEY);
        return;
    }

    sessionStorage.setItem(TOKEN_KEY, accessToken);
    sessionStorage.setItem(USER_KEY, JSON.stringify({ id, role, email, username }));
}

export function loadSession() {
    const accessToken = sessionStorage.getItem(TOKEN_KEY);

    if (!accessToken || isExpired(accessToken)) {
        return GUEST;
    }

    try {
        const { id, role, email, username } = JSON.parse(sessionStorage.getItem(USER_KEY));
        return { id, role, email, username, isLoggedIn: true, accessToken };
    } catch {
        return GUEST;
    }
}
