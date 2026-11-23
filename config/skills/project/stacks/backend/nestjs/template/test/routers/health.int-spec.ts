import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createTestApp, type TestApp } from '../support/test-app';

describe('GET /health', () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp();
  });

  afterAll(async () => {
    await testApp.app.close();
  });

  it('answers ok when the database answers', async () => {
    const response = await request(testApp.server).get('/health');
    const body: unknown = response.body;

    expect(response.status).toBe(200);
    expect(body).toEqual({ status: 'ok' });
  });
});
