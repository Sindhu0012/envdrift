import { useState } from 'react';
import { api } from '../api/client.js';
import { formatTime } from '../lib/format.js';
import ErrorBanner from './ErrorBanner.jsx';

export default function EnvironmentManager({ project, onChanged }) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function handleAdd(event) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.createEnvironment(project.id, name.trim());
      setName('');
      await onChanged();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card">
      <h2>2. Environments</h2>
      {project.environments.length === 0 ? (
        <p className="muted">No environments yet. Add development, staging and production.</p>
      ) : (
        <ul className="env-list">
          {project.environments.map((env) => (
            <li key={env.id}>
              <strong>{env.name}</strong>
              <span className="muted">
                {env.lastSnapshotAt
                  ? `${env.keyCount} keys · uploaded ${formatTime(env.lastSnapshotAt)}`
                  : 'no upload yet'}
              </span>
            </li>
          ))}
        </ul>
      )}
      <form className="inline-form" onSubmit={handleAdd}>
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="e.g. production"
          maxLength={30}
          aria-label="New environment name"
        />
        <button type="submit" disabled={busy || !name.trim()}>
          {busy ? 'Adding…' : 'Add'}
        </button>
      </form>
      <ErrorBanner error={error} onClose={() => setError(null)} />
    </section>
  );
}
