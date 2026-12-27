import { defineConfig } from '@playwright/test';
import config from './playwright.config';

export default defineConfig({
  ...config,
  testIgnore: [],
  testMatch: ['chat.spec.ts', 'chat.api.spec.ts'],
  outputDir: 'test-results/chat',
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report/chat' }]],
});
