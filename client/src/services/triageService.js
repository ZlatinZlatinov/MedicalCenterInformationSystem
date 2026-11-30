import { request } from './http';

const END_POINT = '/api/triage';
const CONNECTION_MESSAGE = 'We could not reach the symptom assistant. Check your connection and try again.';

export function getTriageSuggestion(symptoms, accessToken) {
    return request(END_POINT, {
        method: 'POST', body: { symptoms }, token: accessToken,
        connectionMessage: CONNECTION_MESSAGE,
        failMessage: 'The symptom assistant is not available right now. Please try again later.'
    });
}
