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
// Nor another real service
process.env.AZURE_STORAGE_CONNECTION_STRING = 'DefaultEndpointsProtocol=http;AccountName=test;AccountKey=dGVzdA==;BlobEndpoint=http://127.0.0.1:1/test';
process.env.AZURE_STORAGE_CONTAINER_NAME = 'test-documents';
process.env.GOOGLE_CLIENT_ID = 'test-client-id';
process.env.SMTP_HOST = '127.0.0.1';
process.env.SMTP_PORT = '1';
process.env.SMTP_USER = '';
process.env.SMTP_PASS = '';
process.env.SMTP_SENDER = 'medicare@example.bg';
process.env.CLOUDINARY_CLOUD_NAME = '';
process.env.CLOUDINARY_API_KEY = '';
process.env.CLOUDINARY_API_SECRET = '';
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.SERVER_URL = 'http://localhost:3033';
