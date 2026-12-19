import Fastify from 'fastify';
import jwt from '@fastify/jwt';
import bcrypt from 'bcryptjs';

const credentials = {
  body: {
    type: 'object',
    required: ['email', 'password'],
    properties: {
      email: { type: 'string', format: 'email', maxLength: 254 },
      password: { type: 'string', minLength: 8, maxLength: 72 }, // bcrypt ignores bytes past 72
    },
  },
};

export function buildApp({ db, jwtSecret, logger = false }) {
  const app = Fastify({ logger });
  app.register(jwt, { secret: jwtSecret });

  app.post('/api/register', { schema: credentials }, async (req, reply) => {
    const email = req.body.email.toLowerCase();
    const hash = await bcrypt.hash(req.body.password, 10);
    const { rows } = await db.query(
      'INSERT INTO users (email, password_hash) VALUES ($1, $2) ON CONFLICT (email) DO NOTHING RETURNING id',
      [email, hash],
    );
    if (!rows.length) return reply.code(409).send({ error: 'Email already registered' });
    return reply.code(201).send({ token: app.jwt.sign({ id: rows[0].id, email }) });
  });

  app.post('/api/login', { schema: credentials }, async (req, reply) => {
    const email = req.body.email.toLowerCase();
    const { rows } = await db.query('SELECT id, password_hash FROM users WHERE email = $1', [email]);
    if (!rows.length || !(await bcrypt.compare(req.body.password, rows[0].password_hash))) {
      return reply.code(401).send({ error: 'Invalid email or password' });
    }
    return { token: app.jwt.sign({ id: rows[0].id, email }) };
  });

  app.get('/api/me', async (req, reply) => {
    try {
      await req.jwtVerify();
    } catch {
      return reply.code(401).send({ error: 'Unauthorized' });
    }
    return { email: req.user.email };
  });

  return app;
}
