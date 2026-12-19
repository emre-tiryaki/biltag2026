export type Activity = { goal: string; title: string; instructions: string };

export default function ActivityProgram({ activities, general }: { activities: Activity[]; general: boolean }) {
  return (
    <>
      {general && <p className="duo-muted">Genel gelişim programı</p>}
      <ul className="ma-activities">
        {activities.map(({ goal, title, instructions }) => (
          <li key={goal}>
            <strong>{title}</strong>
            <small className="duo-muted">{goal}</small>
            <p>{instructions}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
