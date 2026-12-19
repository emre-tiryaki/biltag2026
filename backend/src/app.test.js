import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildApp } from './app.js';

// In-memory stand-in for the two queries the app runs.
function fakeDb() {
  const users = [];
  return {
    async query(sql, [email, hash]) {
      const found = users.find((u) => u.email === email);
      if (sql.startsWith('INSERT')) {
        if (found) return { rows: [] };
        users.push({ id: users.length + 1, email, password_hash: hash });
        return { rows: [{ id: users.length }] };
      }
      return { rows: found ? [found] : [] };
    },
  };
}

test('register, login, me', async () => {
  const app = buildApp({ db: fakeDb(), jwtSecret: 'test-secret' });
  const body = { email: 'A@b.com', password: 'password123' };

  const reg = await app.inject({ method: 'POST', url: '/api/register', payload: body });
  assert.equal(reg.statusCode, 201);

  const dup = await app.inject({ method: 'POST', url: '/api/register', payload: { ...body, email: 'a@b.com' } });
  assert.equal(dup.statusCode, 409);

  const bad = await app.inject({ method: 'POST', url: '/api/login', payload: { ...body, password: 'wrongpass1' } });
  assert.equal(bad.statusCode, 401);

  const short = await app.inject({ method: 'POST', url: '/api/register', payload: { email: 'x@y.com', password: '123' } });
  assert.equal(short.statusCode, 400);

  const login = await app.inject({ method: 'POST', url: '/api/login', payload: body });
  assert.equal(login.statusCode, 200);

  const me = await app.inject({ url: '/api/me', headers: { authorization: `Bearer ${login.json().token}` } });
  assert.deepEqual(me.json(), { email: 'a@b.com' });

  assert.equal((await app.inject({ url: '/api/me' })).statusCode, 401);
});
