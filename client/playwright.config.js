import { defineConfig } from '@playwright/test';

// The server is never called: e2e/app.js answers instead of it, so no database is needed
export default defineConfig({
    testDir: './e2e',
    fullyParallel: true,
    reporter: 'list',
    use: { baseURL: 'http://localhost:5199', trace: 'retain-on-failure' },
    webServer: {
        command: 'npx vite --port 5199 --strictPort',
        url: 'http://localhost:5199',
        env: { VITE_SERVER_URL: 'http://localhost:3999', VITE_GOOGLE_CLIENT_ID: '' },
        reuseExistingServer: false
    }
});
