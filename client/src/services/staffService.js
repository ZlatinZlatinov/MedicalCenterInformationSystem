import { request } from './http';

const END_POINT = '/api/admin';

export function getStaffByFilters(accessToken, filter) {
    return request(`${END_POINT}/staff?filter=${encodeURIComponent(filter)}`, {
        token: accessToken,
        failMessage: 'Failed to fetch staff'
    });
}
