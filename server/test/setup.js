// Must be required first. dotenv does not override variables that already exist, so the
// real key from .env can never reach a test.
process.env.GEMINI_API_KEY = '';
process.env.MODEL_PROVIDER = 'gemini';
process.env.MODEL_NAME = '';
process.env.MODEL_TIMEOUT_MS = '';
process.env.MODEL_BASE_URL = '';
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';
// Nothing may reach a real database either
process.env.DB_HOST = '127.0.0.1';
process.env.DB_PORT = '1';
