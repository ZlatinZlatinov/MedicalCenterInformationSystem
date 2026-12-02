import { request } from './http';

const END_POINT = '/api/internal';

export function getSpecialtiesAndDepartments(accessToken) {
    return request(`${END_POINT}/specialties-departments`, {
        token: accessToken,
        failMessage: 'Failed to fetch departments and specialties'
    });
}
