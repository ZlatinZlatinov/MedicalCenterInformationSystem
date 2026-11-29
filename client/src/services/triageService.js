const END_POINT = '/api/triage';

// Longer than the server's own model timeout: a sleeping server or a local model may be slow
const REQUEST_TIMEOUT_MS = 45000;
const CONNECTION_MESSAGE = "We could not reach the symptom assistant. Check your connection and try again.";

export async function getTriageSuggestion(symptoms, accessToken) {
    let response;
    let data;

    try {
        response = await fetch(import.meta.env.VITE_SERVER_URL + END_POINT, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${accessToken}`
            },
            body: JSON.stringify({ symptoms }),
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
        });
        data = await response.json();
    } catch {
        throw new Error(CONNECTION_MESSAGE);
    }

    if (response.status === 401) {
        throw new Error("Your session has expired. Please log in again.");
    }

    if (!response.ok) {
        throw new Error(data?.message || CONNECTION_MESSAGE);
    }

    return data;
}
