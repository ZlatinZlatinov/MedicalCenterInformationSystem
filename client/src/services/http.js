// The one place that talks to the server: timeout, readable errors, expired session.

// Long enough for a free server that has been asleep
const TIMEOUT_MS = 45000;

export const CONNECTION_MESSAGE = 'We could not reach MediCare. Check your connection and try again.';
export const SESSION_MESSAGE = 'Your session has expired. Please log in again.';

// The server also answers 401 to a signed-in user with the wrong role
const WRONG_ROLE_MESSAGE = 'You are not authorized!';

let sessionExpiredListener = null;

export function onSessionExpired(listener) {
    sessionExpiredListener = listener;
    return () => { sessionExpiredListener = null; };
}

export class HttpError extends Error {
    constructor(message, status) {
        super(message);
        this.name = 'HttpError';
        this.status = status;
    }
}

function buildOptions({ method = 'GET', body, token }) {
    const isForm = body instanceof FormData;
    const headers = {};

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    if (body && !isForm) {
        headers['Content-Type'] = 'application/json';
    }

    return {
        method,
        headers,
        body: isForm || !body ? body : JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS)
    };
}

// `failMessage` is shown when the server gives no sentence of its own
export async function request(path, { failMessage, connectionMessage = CONNECTION_MESSAGE, ...options } = {}) {
    let response;

    try {
        response = await fetch(import.meta.env.VITE_SERVER_URL + path, buildOptions(options));
    } catch {
        throw new HttpError(connectionMessage, 0);
    }

    if (response.ok && options.asBlob) {
        return response.blob();
    }

    // Empty for 204, HTML when a proxy answers for the server
    const data = await response.json().catch(() => null);

    if (response.ok) {
        return data;
    }

    if (response.status === 401 && options.token && data?.message !== WRONG_ROLE_MESSAGE) {
        sessionExpiredListener?.();
        throw new HttpError(SESSION_MESSAGE, 401);
    }

    // A server error may carry technical text, so it is never shown
    const message = response.status < 500 && typeof data?.message === 'string' && data.message.trim();
    throw new HttpError(message || failMessage || 'Something went wrong. Please try again.', response.status);
}
