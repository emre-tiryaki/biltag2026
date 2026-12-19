-- A day may hold several activities of its domain. plan_days keeps the current one; when the
-- parent asks for another, the finished one moves here, oldest first by id.
CREATE TABLE plan_day_activities (
  id SERIAL PRIMARY KEY,
  plan_id INT NOT NULL,
  date DATE NOT NULL,
  activity_id INT NOT NULL REFERENCES activities(id),
  feedback TEXT NOT NULL CHECK (feedback IN ('kolay', 'uygun', 'zor')),
  FOREIGN KEY (plan_id, date) REFERENCES plan_days(plan_id, date) ON DELETE CASCADE,
  UNIQUE (plan_id, date, activity_id)
);
