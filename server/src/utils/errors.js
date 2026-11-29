class AppError extends Error {
    constructor(message, statusCode = 500) {
        super(message);
        this.name = 'AppError';
        this.statusCode = statusCode;
    }
}

const badRequest = (message = 'Bad request') => new AppError(message, 400);
const unauthorized = (message = 'Please login!') => new AppError(message, 401);
const forbidden = (message = 'You are not authorized to perform this action') => new AppError(message, 403);
const notFound = (message = 'Not found') => new AppError(message, 404);
const conflict = (message = 'Conflict') => new AppError(message, 409);

module.exports = {
    AppError,
    badRequest,
    unauthorized,
    forbidden,
    notFound,
    conflict
}
