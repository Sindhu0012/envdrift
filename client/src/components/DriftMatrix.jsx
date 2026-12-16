const STATUS = {
  OK: { label: 'OK', hint: 'Present and no problems found' },
  MISSING: { label: 'Missing', hint: 'Required by the contract but not set' },
  EMPTY: { label: 'Empty', hint: 'Set, but with no value' },
  SHARED_SECRET: { label: 'Shared secret', hint: 'Same secret value as another environment' },
  WEAK_SECRET: { label: 'Weak', hint: 'Looks like a placeholder or is too short' },
  LOCALHOST_IN_PRODUCTION: { label: 'Localhost', hint: 'Points to localhost in production' },
  TYPO: { label: 'Typo?', hint: 'Not in the contract, but very close to a missing key' },
  UNDECLARED: { label: 'Undeclared', hint: 'Not in the contract' },
  ABSENT: { label: '—', hint: 'Not set (and not required)' },
  NO_SNAPSHOT: { label: 'No upload', hint: 'Nothing uploaded for this environment yet' },
};

const LEGEND_ORDER = ['OK', 'MISSING', 'TYPO', 'SHARED_SECRET', 'LOCALHOST_IN_PRODUCTION', 'WEAK_SECRET', 'EMPTY', 'UNDECLARED'];

export default function DriftMatrix({ drift }) {
  const { environments, matrix } = drift;

  if (environments.length === 0 || matrix.length === 0) {
    return (
      <section className="card">
        <h2>Drift matrix</h2>
        <p className="muted">Add a contract and environments, then upload .env files to see the matrix.</p>
      </section>
    );
  }

  return (
    <section className="card">
      <h2>Drift matrix</h2>
      <div className="table-wrap">
        <table className="matrix">
          <thead>
            <tr>
              <th>Key</th>
              {environments.map((env) => (
                <th key={env.id}>{env.name}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrix.map((row) => (
              <tr key={row.key}>
                <th scope="row">
                  <code>{row.key}</code>
                  {row.required && <span className="required-tag">required</span>}
                </th>
                {environments.map((env) => {
                  const cell = row.cells[env.name];
                  const status = STATUS[cell.status] || { label: cell.status, hint: '' };
                  return (
                    <td
                      key={env.id}
                      className={`cell status-${cell.status}`}
                      title={cell.notes.length ? cell.notes.join('\n') : status.hint}
                    >
                      <span className="cell-label">{status.label}</span>
                      {cell.notes.length > 0 && <span className="cell-note">{cell.notes[0]}</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="legend">
        {LEGEND_ORDER.map((key) => (
          <span key={key} className={`legend-item status-${key}`} title={STATUS[key].hint}>
            {STATUS[key].label}
          </span>
        ))}
      </div>
    </section>
  );
}
