-- Activity pool the weekly plan picks from, and each child's 7-day plans.

CREATE TABLE activities (
  id SERIAL PRIMARY KEY,
  title TEXT UNIQUE NOT NULL,
  domain TEXT NOT NULL CHECK (domain IN ('Bilişsel Gelişim', 'Dil Gelişimi', 'İnce Motor Gelişimi',
    'Kaba Motor Gelişimi', 'Sosyal ve Duygusal Gelişim', 'Öz Bakım Becerileri')),
  difficulty SMALLINT NOT NULL CHECK (difficulty BETWEEN 1 AND 3),
  min_age SMALLINT NOT NULL,
  max_age SMALLINT NOT NULL CHECK (min_age <= max_age),
  instructions TEXT NOT NULL,
  -- names from the materials table; every one must be in the family's users.materials
  materials TEXT[] NOT NULL DEFAULT '{}',
  -- names from the interests table; only used to rank suitable activities
  interests TEXT[] NOT NULL DEFAULT '{}'
);

-- A row means the activity was judged suitable for that disability. No row means unsuitable.
CREATE TABLE activity_disabilities (
  activity_id INT NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
  disability TEXT NOT NULL CHECK (disability IN ('İşitme', 'Görme', 'Fiziksel', 'Otizm', 'Dikkat eksikliği',
    'Öğrenme güçlüğü', 'Down sendromu', 'Diğer')),
  adaptation_note TEXT,
  PRIMARY KEY (activity_id, disability)
);

-- A plan covers start_date and the 6 days after it. A new plan starts only when none covers
-- today, so plans never overlap and the unique key keeps concurrent requests to one plan.
CREATE TABLE weekly_plans (
  id SERIAL PRIMARY KEY,
  child_id INT NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  start_date DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (child_id, start_date)
);

CREATE TABLE plan_days (
  plan_id INT NOT NULL REFERENCES weekly_plans(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  domain TEXT NOT NULL,
  difficulty SMALLINT NOT NULL CHECK (difficulty BETWEEN 1 AND 3),
  reason TEXT NOT NULL,
  -- pinned when the parent first opens the day
  activity_id INT REFERENCES activities(id),
  feedback TEXT CHECK (feedback IN ('kolay', 'uygun', 'zor')),
  PRIMARY KEY (plan_id, date),
  CHECK (feedback IS NULL OR activity_id IS NOT NULL)
);
