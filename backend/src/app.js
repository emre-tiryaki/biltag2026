import Fastify from 'fastify';
import jwt from '@fastify/jwt';
import bcrypt from 'bcryptjs';

const email = { type: 'string', format: 'email', maxLength: 254 };
const password = { type: 'string', minLength: 8, maxLength: 72 }; // bcrypt ignores bytes past 72
const name = { type: 'string', minLength: 1, maxLength: 50, pattern: '\\S' };
const role = { enum: ['anne', 'baba'] };
const interestIds = { type: 'array', maxItems: 50, uniqueItems: true, items: { type: 'integer', minimum: 1 } };

export const DISABILITIES = ['İşitme', 'Görme', 'Fiziksel', 'Otizm', 'Dikkat eksikliği', 'Öğrenme güçlüğü', 'Down sendromu', 'Diğer'];
const DEVELOPMENT_GOALS = [
  'Bilişsel Gelişim', 'Dil Gelişimi', 'İnce Motor Gelişimi', 'Kaba Motor Gelişimi',
  'Sosyal ve Duygusal Gelişim', 'Öz Bakım Becerileri',
];

const credentials = {
  body: { type: 'object', required: ['email', 'password'], properties: { email, password } },
};

const registration = {
  body: {
    type: 'object',
    additionalProperties: false,
    required: ['email', 'password', 'firstName', 'lastName', 'role', 'interests', 'materials', 'children'],
    properties: {
      email,
      password,
      firstName: name,
      lastName: name,
      role,
      interests: interestIds,
      // optional second parent who logs in separately but sees the same children
      partner: { type: 'object', additionalProperties: false, required: ['email', 'password'], properties: { email, password } },
      materials: { type: 'array', maxItems: 30, uniqueItems: true, items: { type: 'string', minLength: 1, maxLength: 50 } },
      children: {
        type: 'array',
        minItems: 1,
        maxItems: 10,
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['name', 'gender', 'birthDate', 'school', 'disability', 'interests'],
          properties: {
            name,
            gender: { enum: ['kiz', 'erkek'] },
            birthDate: { type: 'string', format: 'date' },
            school: { enum: [null, 'anaokulu', 'ilkokul'] },
            disability: { enum: [null, ...DISABILITIES] },
            interests: interestIds,
            developmentGoals: { type: 'array', maxItems: DEVELOPMENT_GOALS.length, uniqueItems: true, items: { enum: DEVELOPMENT_GOALS } },
          },
        },
      },
    },
  },
};

export function buildApp({ db, jwtSecret, logger = false }) {
  const app = Fastify({ logger });
  app.register(jwt, { secret: jwtSecret });

  app.get('/api/interests', async () => (await db.query('SELECT id, name, icon FROM interests ORDER BY id')).rows);

  app.get('/api/materials', async () => (await db.query('SELECT id, name, icon FROM materials ORDER BY id')).rows);

  app.post('/api/register', { schema: registration }, async (req, reply) => {
    const { firstName, lastName, role, interests, materials, children, partner } = req.body;
    const email = req.body.email.toLowerCase();
    const partnerEmail = partner?.email.toLowerCase();
    if (partnerEmail === email) return reply.code(400).send({ error: 'Partner email must differ' });
    const hash = await bcrypt.hash(req.body.password, 10);
    const client = await db.connect();
    try {
      await client.query('BEGIN');
      const { rows } = await client.query(
        `INSERT INTO users (email, password_hash, first_name, last_name, materials, role) VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (email) DO NOTHING RETURNING id`,
        [email, hash, firstName.trim(), lastName.trim(), materials, role],
      );
      if (!rows.length) {
        await client.query('ROLLBACK');
        return reply.code(409).send({ error: 'Email already registered' });
      }
      const userId = rows[0].id;
      if (partner) {
        // shortcut: partner always gets the other role, add partner.role if same-role parents must be supported
        const added = await client.query(
          `INSERT INTO users (email, password_hash, family_id, role) VALUES ($1, $2, $3, $4) ON CONFLICT (email) DO NOTHING RETURNING id`,
          [partnerEmail, await bcrypt.hash(partner.password, 10), userId, role === 'anne' ? 'baba' : 'anne'],
        );
        if (!added.rows.length) {
          await client.query('ROLLBACK');
          return reply.code(409).send({ error: 'Partner email already registered' });
        }
      }
      await client.query('INSERT INTO user_interests (user_id, interest_id) SELECT $1, unnest($2::int[])', [userId, interests]);
      for (const c of children) {
        const child = await client.query(
          `INSERT INTO children (user_id, name, gender, birth_date, school, disability, development_goals)
           VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
          [userId, c.name.trim(), c.gender, c.birthDate, c.school, c.disability, c.developmentGoals ?? []],
        );
        await client.query('INSERT INTO child_interests (child_id, interest_id) SELECT $1, unnest($2::int[])', [
          child.rows[0].id,
          c.interests,
        ]);
      }
      await client.query('COMMIT');
      return reply.code(201).send({ token: app.jwt.sign({ id: userId, email, familyId: userId }) });
    } catch (err) {
      await client.query('ROLLBACK');
      // 23503 = foreign key violation: an interest id that does not exist
      if (err.code === '23503') return reply.code(400).send({ error: 'Unknown interest' });
      throw err;
    } finally {
      client.release();
    }
  });

  app.post('/api/login', { schema: credentials }, async (req, reply) => {
    const email = req.body.email.toLowerCase();
    // family_id is set only on a partner account; children belong to the family owner
    const { rows } = await db.query('SELECT id, password_hash, COALESCE(family_id, id) AS family_id FROM users WHERE email = $1', [email]);
    if (!rows.length || !(await bcrypt.compare(req.body.password, rows[0].password_hash))) {
      return reply.code(401).send({ error: 'Invalid email or password' });
    }
    return { token: app.jwt.sign({ id: rows[0].id, email, familyId: rows[0].family_id }) };
  });

  app.get('/api/me', async (req, reply) => {
    try {
      await req.jwtVerify();
    } catch {
      return reply.code(401).send({ error: 'Unauthorized' });
    }
    return { email: req.user.email, familyId: req.user.familyId };
  });

  return app;
}
