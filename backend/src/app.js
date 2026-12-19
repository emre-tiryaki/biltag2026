import Fastify from 'fastify';
import jwt from '@fastify/jwt';
import bcrypt from 'bcryptjs';
import { DEVELOPMENT_GOALS, activityProgram, childProfile, developmentDate, evaluateDevelopment } from './development.js';

const email = { type: 'string', format: 'email', maxLength: 254 };
const password = { type: 'string', minLength: 8, maxLength: 72 }; // bcrypt ignores bytes past 72
// letters (and combining marks), spaces, apostrophes, dots and hyphens; must start with a letter (keep in sync with frontend/src/validation.ts)
const name = { type: 'string', minLength: 1, maxLength: 50, pattern: "^\\s*\\p{L}[\\p{L}\\p{M}\\s'.-]*$" };
const role = { enum: ['anne', 'baba'] };
const interestIds = { type: 'array', maxItems: 50, uniqueItems: true, items: { type: 'integer', minimum: 1 } };

export const DISABILITIES = ['İşitme', 'Görme', 'Fiziksel', 'Otizm', 'Dikkat eksikliği', 'Öğrenme güçlüğü', 'Down sendromu', 'Diğer'];
const developmentGoals = { type: 'array', maxItems: DEVELOPMENT_GOALS.length, uniqueItems: true, items: { enum: DEVELOPMENT_GOALS } };
const developmentAnswers = { type: 'array', minItems: 12, maxItems: 12, items: { enum: [0, 1, 2, null] } };

// keep in sync with frontend/src/validation.ts
const MIN_PARENT_AGE = 18;
const MAX_PARENT_AGE = 100;
const MAX_CHILD_AGE = 18;
const MIN_PARENT_GAP = 12; // years a parent must be older than each child
const shiftYears = (date, n) => `${String(Number(date.slice(0, 4)) + n).padStart(4, '0')}${date.slice(4)}`;

// Dates the schema accepts but no real family has. Returns an error or undefined.
// today defaults to tomorrow (UTC) so a date picked "today" in Türkiye (UTC+3) is not in the future.
export function implausibleDates(body, today = new Date(Date.now() + 864e5).toISOString().slice(0, 10)) {
  const parents = [body, body.partner].filter(Boolean);
  if (parents.some((p) => p.birthDate > shiftYears(today, -MIN_PARENT_AGE) || p.birthDate <= shiftYears(today, -MAX_PARENT_AGE - 1)))
    return 'Parent age out of range';
  for (const c of body.children) {
    if (c.birthDate > today || c.birthDate <= shiftYears(today, -MAX_CHILD_AGE - 1)) return 'Child age out of range';
    if (parents.some((p) => c.birthDate < shiftYears(p.birthDate, MIN_PARENT_GAP))) return 'Child too close in age to a parent';
  }
}

const credentials = {
  body: { type: 'object', required: ['email', 'password'], properties: { email, password } },
};

const registration = {
  body: {
    type: 'object',
    additionalProperties: false,
    required: ['email', 'password', 'firstName', 'lastName', 'role', 'birthDate', 'interests', 'materials', 'children'],
    properties: {
      email,
      password,
      firstName: name,
      lastName: name,
      role,
      interests: interestIds,
      birthDate: { type: 'string', format: 'date' },
      // optional second parent who logs in separately but sees the same children
      partner: {
        type: 'object',
        additionalProperties: false,
        required: ['email', 'password', 'firstName', 'lastName', 'birthDate', 'interests'],
        properties: { email, password, firstName: name, lastName: name, birthDate: { type: 'string', format: 'date' }, interests: interestIds },
      },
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
            developmentGoals,
            developmentAnswers,
          },
        },
      },
    },
  },
};

export function buildApp({ db, jwtSecret, logger = false, now = () => new Date() }) {
  const app = Fastify({ logger });
  app.register(jwt, { secret: jwtSecret });
  const today = () => developmentDate(now());

  async function verifyParent(req, reply) {
    try {
      await req.jwtVerify();
    } catch {
      return reply.code(401).send({ error: 'Unauthorized' });
    }
  }

  app.get('/api/interests', async () => (await db.query('SELECT id, name, icon FROM interests ORDER BY id')).rows);

  app.get('/api/materials', async () => (await db.query('SELECT id, name, icon FROM materials ORDER BY id')).rows);

  app.post('/api/development-assessment/preview', {
    schema: {
      body: { type: 'object', required: ['answers'], additionalProperties: false, properties: { answers: developmentAnswers } },
    },
  }, async (req, reply) => {
    reply.header('Cache-Control', 'no-store');
    return { recommendations: evaluateDevelopment(req.body.answers).recommendations };
  });

  app.post('/api/development-program/preview', {
    schema: {
      body: {
        type: 'object', required: ['age', 'developmentGoals'], additionalProperties: false,
        properties: { age: { type: 'integer', minimum: 0, maximum: MAX_CHILD_AGE }, developmentGoals },
      },
    },
  }, async (req) => ({ program: activityProgram(req.body.age, req.body.developmentGoals) }));

  app.post('/api/register', { schema: registration }, async (req, reply) => {
    const { role, materials, children, partner } = req.body;
    const email = req.body.email.toLowerCase();
    if (partner?.email.toLowerCase() === email) return reply.code(400).send({ error: 'Partner email must differ' });
    const implausible = implausibleDates(req.body, today());
    if (implausible) return reply.code(400).send({ error: implausible });
    const known = await db.query('SELECT count(*)::int AS n FROM materials WHERE name = ANY($1)', [materials]);
    if (known.rows[0].n !== materials.length) return reply.code(400).send({ error: 'Unknown material' });
    // hash before taking a pool connection: bcrypt is slow
    const [hash, partnerHash] = await Promise.all([req.body.password, partner?.password].map((pw) => pw && bcrypt.hash(pw, 10)));
    const client = await db.connect();
    // returns the new user's id, or undefined when the email is taken
    const addParent = async (p, passwordHash, parentRole, homeMaterials, familyId) => {
      const { rows } = await client.query(
        `INSERT INTO users (email, password_hash, first_name, last_name, birth_date, role, materials, family_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (email) DO NOTHING RETURNING id`,
        [p.email.toLowerCase(), passwordHash, p.firstName.trim(), p.lastName.trim(), p.birthDate, parentRole, homeMaterials, familyId],
      );
      if (rows.length) await client.query('INSERT INTO user_interests (user_id, interest_id) SELECT $1, unnest($2::int[])', [rows[0].id, p.interests]);
      return rows[0]?.id;
    };
    try {
      await client.query('BEGIN');
      const userId = await addParent(req.body, hash, role, materials, null);
      // home materials live on the owner row only; shortcut: partner always gets the other role, add partner.role if same-role parents must be supported
      if (!userId || (partner && !(await addParent(partner, partnerHash, role === 'anne' ? 'baba' : 'anne', [], userId)))) {
        await client.query('ROLLBACK');
        return reply.code(409).send({ error: 'Email already registered' });
      }
      for (const c of children) {
        const child = await client.query(
          `INSERT INTO children (user_id, name, gender, birth_date, school, disability, development_goals, development_assessment)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
          [
            userId, c.name.trim(), c.gender, c.birthDate, c.school, c.disability, c.developmentGoals ?? [],
            c.developmentAnswers ? evaluateDevelopment(c.developmentAnswers) : null,
          ],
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

  app.get('/api/me', { onRequest: verifyParent }, async (req) => ({
    email: req.user.email, familyId: req.user.familyId,
  }));

  app.get('/api/children', { onRequest: verifyParent }, async (req, reply) => {
    const { rows } = await db.query(
      `SELECT id, name, birth_date::text AS birth_date, development_goals,
              development_assessment IS NOT NULL AS assessment_completed
       FROM children WHERE user_id = $1 ORDER BY id`,
      [req.user.familyId ?? req.user.id],
    );
    reply.header('Cache-Control', 'no-store');
    const date = today();
    return rows.map((child) => childProfile(child, date));
  });

  app.put('/api/children/:id/development-assessment', {
    onRequest: verifyParent,
    schema: {
      params: { type: 'object', required: ['id'], properties: { id: { type: 'integer', minimum: 1, maximum: 2147483647 } } },
      body: {
        type: 'object', required: ['answers', 'developmentGoals'], additionalProperties: false,
        properties: { answers: developmentAnswers, developmentGoals },
      },
    },
  }, async (req, reply) => {
    const date = today();
    const { answers, developmentGoals } = req.body;
    const { rows } = await db.query(
      `UPDATE children SET development_goals = $1, development_assessment = $2
       WHERE id = $3 AND user_id = $4
       RETURNING id, name, birth_date::text AS birth_date, development_goals, TRUE AS assessment_completed`,
      [developmentGoals, evaluateDevelopment(answers), req.params.id, req.user.familyId ?? req.user.id],
    );
    if (!rows.length) return reply.code(404).send({ error: 'Child not found' });
    reply.header('Cache-Control', 'no-store');
    return childProfile(rows[0], date);
  });

  return app;
}
