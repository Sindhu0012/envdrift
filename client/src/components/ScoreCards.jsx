function scoreClass(score) {
  if (score >= 90) return 'good';
  if (score >= 60) return 'warn';
  return 'bad';
}

const MAX_ISSUES_SHOWN = 4;

export default function ScoreCards({ environments }) {
  if (environments.length === 0) return null;

  return (
    <section className="score-row" aria-label="Deploy readiness scores">
      {environments.map((env) => {
        if (!env.hasSnapshot) {
          return (
            <div key={env.id} className="score-card">
              <div className="score-env">{env.name}</div>
              <div className="muted">No upload yet</div>
            </div>
          );
        }

        const errors = env.issues.filter((issue) => issue.severity === 'error').length;
        const warnings = env.issues.length - errors;
        return (
          <div key={env.id} className={`score-card ${scoreClass(env.score)}`}>
            <div className="score-env">{env.name}</div>
            <div className="score-value">
              {env.score}
              <span>/100</span>
            </div>
            <div className="score-summary">
              {errors === 0 ? '✅ Ready to deploy' : `⛔ ${errors} blocking`}
              {warnings > 0 && ` · ${warnings} warning${warnings > 1 ? 's' : ''}`}
            </div>
            {env.issues.length > 0 && (
              <ul className="issue-list">
                {env.issues.slice(0, MAX_ISSUES_SHOWN).map((issue) => (
                  <li key={issue.type + issue.key}>
                    <span className="penalty">−{issue.penalty}</span> {issue.message}
                  </li>
                ))}
                {env.issues.length > MAX_ISSUES_SHOWN && (
                  <li className="muted">+{env.issues.length - MAX_ISSUES_SHOWN} more in the matrix below</li>
                )}
              </ul>
            )}
          </div>
        );
      })}
    </section>
  );
}
