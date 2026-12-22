import request from 'supertest';
import { test } from 'vitest';
import { app } from './app.js';

test('the empty API handles requests without exposing routes', async () => {
  await request(app).get('/').expect(404);
});
