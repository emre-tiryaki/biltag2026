// In-memory stand-in for the queries the app runs.
export function fakeDb() {
  const t = { users: [], userInterests: [], children: [], childInterests: [], sessions: [], accountLinks: [] };
  const interests = [{ id: 1, name: 'Müzik', icon: '🎵' }, { id: 2, name: 'Resim', icon: '🎨' }];
  const materials = [{ id: 1, name: 'Top', icon: '⚽' }, { id: 2, name: 'Oyun hamuru', icon: '🟣' }];
  const fkCheck = (ids) => {
    if (ids.some((id) => !interests.find((i) => i.id === id))) throw Object.assign(new Error('fk'), { code: '23503' });
  };
  let snapshot;
  const db = {
    tables: t,
    async query(sql, params = []) {
      if (sql === 'BEGIN') snapshot = structuredClone(t);
      else if (sql === 'ROLLBACK') Object.assign(t, snapshot);
      else if (sql.startsWith('SELECT id, name, icon FROM interests')) return { rows: interests };
      else if (sql.startsWith('SELECT id, name, icon FROM materials')) return { rows: materials };
      else if (sql.startsWith('SELECT count(*)::int AS n FROM materials'))
        return { rows: [{ n: materials.filter((m) => params[0].includes(m.name)).length }] };
      else if (sql.includes('INSERT INTO users')) {
        const [email, password_hash, first_name, last_name, birth_date, role, materials, family_id, daily_minutes, consent_version] = params;
        if (t.users.find((u) => u.email === email)) return { rows: [] };
        const id = t.users.length + 1;
        t.users.push({ id, email, password_hash, first_name, last_name, birth_date, role, materials, family_id, daily_minutes,
          consent_version, consent_at: consent_version === null ? null : new Date(), email_verified_at: null });
        return { rows: [{ id }] };
      } else if (sql.startsWith('INSERT INTO user_interests')) {
        fkCheck(params[1]);
        t.userInterests.push(...params[1].map((interest_id) => ({ user_id: params[0], interest_id })));
      } else if (sql.startsWith('DELETE FROM user_interests')) {
        t.userInterests = t.userInterests.filter((row) => row.user_id !== params[0]);
      } else if (sql.startsWith('INSERT INTO children')) {
        const [user_id, name, gender, birth_date, school, disability, disability_detail, development_goals, assessment_completed] = params;
        const id = t.children.length + 1;
        t.children.push({ id, user_id, name, gender, birth_date, school, disability, disability_detail, development_goals, assessment_completed });
        return { rows: [{ id }] };
      } else if (sql.startsWith('INSERT INTO child_interests')) {
        fkCheck(params[1]);
        t.childInterests.push(...params[1].map((interest_id) => ({ child_id: params[0], interest_id })));
      } else if (sql.startsWith('DELETE FROM child_interests')) {
        t.childInterests = t.childInterests.filter((row) => row.child_id !== params[0]);
      } else if (sql.startsWith('SELECT id, password_hash')) {
        return { rows: t.users.filter((u) => u.email === params[0] && (u.family_id === null || u.email_verified_at)).map((u) => ({
          id: u.id, passwordHash: u.password_hash, consentRequired: u.family_id !== null && u.consent_at === null,
        })) };
      } else if (sql.startsWith('SELECT email, password_hash')) {
        const user = t.users.find((row) => row.id === params[0]);
        return { rows: user ? [{ email: user.email, passwordHash: user.password_hash, familyId: user.family_id,
          invitationPending: user.family_id !== null && user.email_verified_at === null }] : [] };
      } else if (sql.startsWith('SELECT id FROM users WHERE family_id')) {
        return { rows: t.users.filter((row) => row.family_id === params[0] && row.email_verified_at === null) };
      } else if (sql.startsWith('SELECT id, CASE WHEN family_id')) {
        return { rows: t.users.filter((row) => row.email === params[0]).map((user) => ({
          id: user.id, purpose: user.family_id !== null && user.email_verified_at === null ? 'invite' : 'reset',
        })) };
      } else if (sql.startsWith('INSERT INTO account_links')) {
        const [userId, purpose, digest, seconds] = params;
        const existing = t.accountLinks.find((row) => row.userId === userId && row.purpose === purpose);
        if (existing && existing.issuedAt > Date.now() - 60000) return { rowCount: 0 };
        const link = { userId, purpose, digest, issuedAt: Date.now(), expiresAt: Date.now() + seconds * 1000 };
        if (existing) Object.assign(existing, link);
        else t.accountLinks.push(link);
        return { rowCount: 1 };
      } else if (sql.startsWith('SELECT user_id FROM account_links')) {
        return { rows: t.accountLinks.filter((row) => row.purpose === params[0] && row.digest === params[1] && row.expiresAt > Date.now())
          .map((row) => ({ user_id: row.userId })) };
      } else if (sql.startsWith('SELECT digest, issued_at')) {
        return { rows: t.accountLinks.filter((row) => row.userId === params[0] && row.purpose === params[1])
          .map((row) => ({ digest: row.digest, issued_at: row.issuedAt, expires_at: row.expiresAt })) };
      } else if (sql.startsWith('UPDATE account_links SET digest')) {
        const [failedDigest, digest, issuedAt, expiresAt] = params;
        const link = t.accountLinks.find((row) => row.digest === failedDigest);
        if (link) Object.assign(link, { digest, issuedAt, expiresAt });
      } else if (sql.startsWith('DELETE FROM account_links WHERE digest')) {
        t.accountLinks = t.accountLinks.filter((row) => row.digest !== params[0]);
      } else if (sql.startsWith('DELETE FROM account_links WHERE user_id')) {
        t.accountLinks = t.accountLinks.filter((row) => row.userId !== params[0]);
      } else if (sql.startsWith('UPDATE users SET password_hash')) {
        const [id, passwordHash, purpose] = params;
        const user = t.users.find((row) => row.id === id);
        user.password_hash = passwordHash;
        if (purpose) user.email_verified_at ??= new Date();
        if (purpose === 'invite') Object.assign(user, { consent_at: null, consent_version: null });
      } else if (sql.includes('INSERT INTO auth_sessions')) {
        const [id, userId, maxAge] = params;
        t.sessions = t.sessions.filter((session) => session.expiresAt > Date.now());
        t.sessions.push({ id, userId, expiresAt: Date.now() + maxAge * 1000 });
      } else if (sql.includes('FROM auth_sessions s JOIN users')) {
        const session = t.sessions.find((session) => session.id === params[0] && session.expiresAt > Date.now());
        const user = t.users.find((user) => user.id === session?.userId && (user.family_id === null || user.email_verified_at));
        return { rows: user ? [{ id: user.id, email: user.email, familyId: user.family_id ?? user.id,
          consentRequired: user.family_id !== null && user.consent_at === null }] : [] };
      } else if (sql.startsWith('UPDATE users SET consent_at')) {
        const [id, consent_version] = params;
        const user = t.users.find((row) => row.id === id && row.family_id !== null && row.consent_at === null);
        if (user) Object.assign(user, { consent_version, consent_at: new Date() });
      } else if (sql.startsWith('DELETE FROM auth_sessions WHERE id')) {
        t.sessions = t.sessions.filter((session) => session.id !== params[0]);
      } else if (sql.startsWith('DELETE FROM auth_sessions WHERE user_id')) {
        t.sessions = t.sessions.filter((session) => session.userId !== params[0]);
      } else if (sql.startsWith('SELECT id, name, birth_date')) {
        return { rows: t.children.filter((c) => c.user_id === params[0]) };
      } else if (sql.startsWith('SELECT COALESCE(u.family_id')) {
        const user = t.users.find((row) => row.id === params[0]);
        if (!user) return { rows: [] };
        return { rows: [{
          familyId: user.family_id ?? user.id, email: user.email, firstName: user.first_name, lastName: user.last_name,
          birthDate: user.birth_date, role: user.role,
          interests: t.userInterests.filter((row) => row.user_id === user.id).map((row) => row.interest_id),
        }] };
      } else if (sql.startsWith('SELECT email, first_name')) {
        return { rows: t.users.filter((row) => (row.id === params[0] || row.family_id === params[0]) && row.id !== params[1])
          .map((row) => ({ email: row.email, firstName: row.first_name, lastName: row.last_name, role: row.role,
            invitationPending: row.family_id !== null && row.email_verified_at === null })) };
      } else if (sql.startsWith('SELECT materials FROM users')) {
        return { rows: t.users.filter((row) => row.id === params[0]).map((row) => ({ materials: row.materials })) };
      } else if (sql.startsWith('UPDATE users SET materials')) {
        t.users.find((row) => row.id === params[1]).materials = params[0];
      } else if (sql.startsWith('SELECT id FROM users')) {
        const user = t.users.find((row) => row.id === params[0]);
        return { rows: user ? [{ id: user.family_id ?? user.id }] : [] };
      } else if (sql.startsWith('SELECT c.id, c.name, c.gender')) {
        return { rows: t.children.filter((row) => row.user_id === params[0]).map((child) => ({
          id: child.id, name: child.name, gender: child.gender, birthDate: child.birth_date,
          school: child.school, disability: child.disability, disabilityDetail: child.disability_detail,
          interests: t.childInterests.filter((row) => row.child_id === child.id).map((row) => row.interest_id),
        })) };
      } else if (sql.startsWith('SELECT birth_date::text')) {
        return { rows: t.users.filter((row) => row.id === params[0] || row.family_id === params[0])
          .map((row) => ({ birthDate: row.birth_date })) };
      } else if (sql.startsWith('UPDATE users SET first_name')) {
        const [first_name, last_name, birth_date, role, id] = params;
        Object.assign(t.users.find((row) => row.id === id), { first_name, last_name, birth_date, role });
      } else if (sql.startsWith('UPDATE children SET name')) {
        const [name, gender, birth_date, school, disability, disability_detail, id, userId] = params;
        const child = t.children.find((row) => row.id === id && row.user_id === userId);
        if (!child) return { rows: [] };
        Object.assign(child, { name, gender, birth_date, school, disability, disability_detail });
        return { rows: [{
          id, name, birthDate: birth_date, developmentGoals: child.development_goals,
          assessmentCompleted: child.assessment_completed,
        }] };
      } else if (sql.startsWith('UPDATE children')) {
        const [development_goals, id, userId] = params;
        const child = t.children.find((c) => c.id === id && c.user_id === userId);
        if (!child) return { rows: [] };
        Object.assign(child, { development_goals, assessment_completed: true });
        return { rows: [child] };
      }
      return { rows: [] };
    },
    async connect() {
      return { query: db.query, release() {} };
    },
  };
  return db;
}
