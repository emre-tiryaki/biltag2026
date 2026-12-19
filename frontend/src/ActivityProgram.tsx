export type Activity = { goal: string; title: string; instructions: string };

export default function ActivityProgram({ activities, general }: { activities: Activity[]; general: boolean }) {
  return (
    <>
      {general && <p className="ma-program-note">🌱 Genel gelişim programı</p>}
      <ul className="ma-activities">
        {activities.map(({ goal, title, instructions }, index) => (
          <li key={goal}>
            <span className="ma-activities__num" aria-hidden="true">{index + 1}</span>
            <div>
              <strong>{title}</strong>
              <span className="ma-activities__goal">{goal}</span>
              <p>{instructions}</p>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
