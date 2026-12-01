import { request } from './http';

const END_POINT = '/api/doctor';

export function createSchedule(payload, accessToken) {
    return request(`${END_POINT}/schedule`, {
        method: 'POST', body: payload, token: accessToken,
        failMessage: 'The schedule could not be saved'
    });
}

// The saved week of the signed-in doctor
export function getOwnSchedule(accessToken) {
    return request(`${END_POINT}/schedule`, { token: accessToken, failMessage: 'The schedule could not be loaded' });
}

export function getAllDoctors(department, specialty) {
    const params = new URLSearchParams();

    if (department) {
        params.set('department', department);
    }

    if (specialty) {
        params.set('specialty', specialty);
    }

    const query = params.size ? `?${params}` : '';

    return request(`${END_POINT}/${query}`, { failMessage: 'The doctors could not be loaded' });
}

export function getDoctorById(doctorId) {
    return request(`${END_POINT}/${doctorId}`, { failMessage: 'Doctor not found' });
}

export function registerDoctor(payload, accessToken) {
    return request(`${END_POINT}/register`, {
        method: 'POST', body: payload, token: accessToken,
        failMessage: 'The application could not be sent'
    });
}

export function getDoctorSchedule(doctorId, date) {
    return request(`${END_POINT}/${doctorId}/schedule?date=${date}`, { failMessage: 'Failed to fetch schedule' });
}

export function approveDoctor(accessToken, doctorId) {
    return request(`${END_POINT}/${doctorId}/approve`, {
        method: 'PATCH', token: accessToken,
        failMessage: 'Failed to approve doctor'
    });
}

export function declineDoctor(accessToken, doctorId) {
    return request(`${END_POINT}/${doctorId}/decline`, {
        method: 'PATCH', token: accessToken,
        failMessage: 'Failed to decline doctor'
    });
}
