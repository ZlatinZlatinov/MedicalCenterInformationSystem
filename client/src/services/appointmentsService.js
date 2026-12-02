import { request } from './http';

const END_POINT = '/api/appointments';

export function bookAppointment(payload, accessToken) {
    return request(`${END_POINT}/`, {
        method: 'POST', body: payload, token: accessToken,
        failMessage: 'Failed to book an appointment'
    });
}

export function getUpcommingAppointments(accessToken, userId, filter, path) {
    const query = path === 'doctor' ? 'filter' : 'status';

    return request(`${END_POINT}/${path}/${userId}?${query}=${encodeURIComponent(filter)}`, {
        token: accessToken,
        failMessage: 'Failed to fetch appointments'
    });
}

export function cancelAppointment(id, accessToken, reason = 'Cancelled by user') {
    return request(`${END_POINT}/${id}/cancel`, {
        method: 'PATCH', body: { reason }, token: accessToken,
        failMessage: 'Failed to cancel appointment'
    });
}
