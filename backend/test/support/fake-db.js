// In-memory stand-in for the queries the app runs.
export function fakeDb() {
  const t = { users: [], userInterests: [], children: [], childInterests: [] };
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
        const [email, password_hash, first_name, last_name, birth_date, role, materials, family_id] = params;
        if (t.users.find((u) => u.email === email)) return { rows: [] };
        const id = t.users.length + 1;
        t.users.push({ id, email, password_hash, first_name, last_name, birth_date, role, materials, family_id });
        return { rows: [{ id }] };
      } else if (sql.startsWith('INSERT INTO user_interests')) {
        fkCheck(params[1]);
        t.userInterests.push(...params[1].map((interest_id) => ({ user_id: params[0], interest_id })));
      } else if (sql.startsWith('INSERT INTO children')) {
        const [user_id, name, gender, birth_date, school, disability, development_goals, assessment] = params;
        const id = t.children.length + 1;
        t.children.push({ id, user_id, name, gender, birth_date, school, disability, development_goals, development_assessment: assessment });
        return { rows: [{ id }] };
      } else if (sql.startsWith('INSERT INTO child_interests')) {
        fkCheck(params[1]);
        t.childInterests.push(...params[1].map((interest_id) => ({ child_id: params[0], interest_id })));
      } else if (sql.startsWith('SELECT id, password_hash')) {
        return { rows: t.users.filter((u) => u.email === params[0]).map((u) => ({ ...u, family_id: u.family_id ?? u.id })) };
      } else if (sql.startsWith('SELECT id, name, birth_date')) {
        return { rows: t.children.filter((c) => c.user_id === params[0]).map((c) => ({
          ...c, assessment_completed: c.development_assessment != null,
        })) };
      } else if (sql.startsWith('UPDATE children')) {
        const [development_goals, assessment, id, userId] = params;
        const child = t.children.find((c) => c.id === id && c.user_id === userId);
        if (!child) return { rows: [] };
        Object.assign(child, { development_goals, development_assessment: assessment });
        return { rows: [{ ...child, assessment_completed: true }] };
      }
      return { rows: [] };
    },
    async connect() {
      return { query: db.query, release() {} };
    },
  };
  return db;
}
