import { useState } from 'react';
import { api } from '../api/client.js';
import { parseEnv } from '../lib/parseEnv.js';
import ErrorBanner from './ErrorBanner.jsx';

export default function ContractEditor({ project, onSaved }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState('');

  async function handleSave(event) {
    event.preventDefault();
    setError(null);
    setMessage('');

    const { entries, warnings } = parseEnv(text);
    if (entries.length === 0) {
      setError(new Error('No valid keys found. Paste the contents of your .env.example file.'));
      return;
    }

    setBusy(true);
    try {
      await api.updateContract(project.id, entries.map((entry) => entry.key));
      setText('');
      const skipped = warnings.length ? ` (${warnings.length} line(s) skipped)` : '';
      setMessage(`Saved ${entries.length} required keys${skipped}.`);
      await onSaved();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card">
      <h2>1. Contract</h2>
      <p className="muted">
        Paste your <code>.env.example</code>. Its keys become the keys every environment must have. Values are ignored.
      </p>
      {project.contractKeys.length > 0 ? (
        <div className="chips">
          {project.contractKeys.map((key) => (
            <span key={key} className="chip">
              {key}
            </span>
          ))}
        </div>
      ) : (
        <p className="muted">No contract yet.</p>
      )}
      <form onSubmit={handleSave}>
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={5}
          spellCheck={false}
          placeholder={'DATABASE_URL=\nJWT_SECRET=\nREDIS_URL='}
          aria-label=".env.example contents"
        />
        <button type="submit" disabled={busy || !text.trim()}>
          {busy ? 'Saving…' : project.contractKeys.length ? 'Replace contract' : 'Save contract'}
        </button>
      </form>
      {message && <p className="success">{message}</p>}
      <ErrorBanner error={error} onClose={() => setError(null)} />
    </section>
  );
}
