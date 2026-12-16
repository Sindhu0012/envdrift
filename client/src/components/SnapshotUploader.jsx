import { useState } from 'react';
import { api } from '../api/client.js';
import { buildSnapshot } from '../lib/buildSnapshot.js';
import { DEMO_FIXED_PRODUCTION, isDemoProject } from '../lib/demo.js';
import ErrorBanner from './ErrorBanner.jsx';
import FlagBadges from './FlagBadges.jsx';

export default function SnapshotUploader({ project, onUploaded }) {
  const [envId, setEnvId] = useState('');
  const [text, setText] = useState('');
  const [snapshot, setSnapshot] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState('');

  const environments = project.environments;
  const selected = environments.find((env) => env.id === envId) || environments[0];

  if (!selected) {
    return (
      <section className="card">
        <h2>3. Upload a .env</h2>
        <p className="muted">Add an environment first.</p>
      </section>
    );
  }

  function handleTextChange(value) {
    setText(value);
    setSnapshot(null); // the preview no longer matches the text
    setMessage('');
  }

  async function handlePreview() {
    setError(null);
    try {
      const result = await buildSnapshot(text, project.salt);
      if (result.entries.length === 0) {
        throw new Error('No valid KEY=VALUE lines found.');
      }
      setSnapshot(result);
    } catch (err) {
      setError(err);
    }
  }

  async function handleUpload() {
    setBusy(true);
    setError(null);
    try {
      await api.uploadSnapshot(project.id, selected.id, snapshot.entries);
      setMessage(`Uploaded ${snapshot.entries.length} fingerprints to ${selected.name}.`);
      setText(''); // forget the real values as soon as they are not needed
      setSnapshot(null);
      await onUploaded();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  const showDemoFix = isDemoProject(project) && selected.name === 'production';

  return (
    <section className="card">
      <div className="card-head">
        <h2>3. Upload a .env</h2>
        <span className="privacy-badge">🔒 Values never leave your browser</span>
      </div>
      <p className="muted">
        Your browser reads the file, checks it for weak or localhost values, and turns every value into a salted
        fingerprint (HMAC-SHA256). Only key names, fingerprints and yes/no flags are sent.
      </p>

      <div className="inline-form">
        <label htmlFor="env-select">Environment</label>
        <select id="env-select" value={selected.id} onChange={(event) => setEnvId(event.target.value)}>
          {environments.map((env) => (
            <option key={env.id} value={env.id}>
              {env.name}
            </option>
          ))}
        </select>
        {showDemoFix && (
          <button type="button" className="secondary" onClick={() => handleTextChange(DEMO_FIXED_PRODUCTION)}>
            Insert the fixed production .env (demo)
          </button>
        )}
      </div>

      <textarea
        value={text}
        onChange={(event) => handleTextChange(event.target.value)}
        rows={8}
        spellCheck={false}
        autoComplete="off"
        placeholder={`Paste the .env for ${selected.name} here`}
        aria-label=".env contents"
      />

      <div className="actions">
        <button type="button" className="secondary" onClick={handlePreview} disabled={!text.trim()}>
          Preview
        </button>
        <button type="button" onClick={handleUpload} disabled={!snapshot || busy}>
          {busy ? 'Uploading…' : `Fingerprint & upload to ${selected.name}`}
        </button>
      </div>

      {snapshot && (
        <div className="preview">
          {snapshot.warnings.length > 0 && (
            <ul className="warnings">
              {snapshot.warnings.map((warning) => (
                <li key={warning.line + warning.message}>{warning.message}</li>
              ))}
            </ul>
          )}
          <table className="preview-table">
            <thead>
              <tr>
                <th>Key</th>
                <th>Value</th>
                <th>Browser checks</th>
              </tr>
            </thead>
            <tbody>
              {snapshot.preview.map((row) => (
                <tr key={row.key}>
                  <td>
                    <code>{row.key}</code>
                  </td>
                  <td className="muted">{row.masked}</td>
                  <td>
                    <FlagBadges flags={row.flags} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {message && <p className="success">{message}</p>}
      <ErrorBanner error={error} onClose={() => setError(null)} />
    </section>
  );
}
