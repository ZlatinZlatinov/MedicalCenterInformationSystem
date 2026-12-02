function errorParser(eror) {
    if (Array.isArray(eror)) {
        return eror.map((e) => e.msg).join('\n');
    } else if (eror.name == 'validationError') {
        return Object.values(eror.errors).map(v => v.message).join('\n');
    } else {
        return eror.message;
    }
}

// Status code chosen by the service layer; anything unexpected stays a 500
function getStatusCode(error, fallback = 500) {
    return error?.statusCode ?? error?.status ?? fallback;
}

module.exports = {
    errorParser,
    getStatusCode
}