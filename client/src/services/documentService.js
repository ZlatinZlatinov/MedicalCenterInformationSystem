import { request } from './http';

const END_POINT = '/api/document';

export function uploadDocument(payload, accessToken) {
    return request(`${END_POINT}/`, {
        method: 'POST', body: payload, token: accessToken,
        failMessage: 'The document could not be uploaded'
    });
}

export function getDocuments(accessToken) {
    return request(`${END_POINT}/`, {
        token: accessToken,
        failMessage: 'Your documents could not be loaded'
    });
}

export function downloadDocument(documentId, accessToken) {
    return request(`${END_POINT}/${documentId}/download`, {
        token: accessToken, asBlob: true,
        failMessage: 'The document could not be downloaded'
    });
}
