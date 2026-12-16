import { useState } from 'react';
import { api } from '../api/client.js';
import { buildCiStep, buildCurlCommand } from '../lib/ciSnippet.js';
import ErrorBanner from './ErrorBanner.jsx';

export default function DeployGatePanel({ project }) {
  const names = project.environments.map((env) => env.name);
  const [envName, setEnvName] = useState(names.includes('production') ? 'production' : names[0] || '');
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState('');

  if (names.length === 0) return null;
  const current = names.includes(envName) ? envName : names[0];

  const checkUrl = `${window.location.origin}/api/projects/${project.id}/check?env=${encodeURIComponent(current)}`;
  const curl = buildCurlCommand(checkUrl);
  const ciStep = buildCiStep(checkUrl, current);

  async function runCheck() {
    setError(null);
    try {
      setResult(await api.checkDeploy(project.id, current));
    } catch (err) {
      setError(err);
    }
  }

  async function copy(text, label) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
      setTimeout(() => setCopied(''), 2000);
    } catch {
      setError(new Error('Could not copy. Select the text and copy it manually.'));
    }
  }

  return (
    <section className="card">
      <h2>4. Deploy gate</h2>
      <p className="muted">
        Run this before every deploy. It returns <strong>200</strong> when the environment is safe and{' '}
        <strong>422</strong> with the problems when it is not, so CI stops a broken deploy automatically.
      </p>

      <div className="inline-form">
        <label htmlFor="gate-env">Environment</label>
        <select
          id="gate-env"
          value={current}
          onChange={(event) => {
            setEnvName(event.target.value);
            setResult(null);
          }}
        >
          {names.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        <button type="button" onClick={runCheck}>
          Run check now
        </button>
      </div>

      {result && (
        <div className={`gate-result ${result.data.ready ? 'pass' : 'fail'}`}>
          <strong>
            HTTP {result.status}: {result.data.ready ? 'ready to deploy ✅' : 'deploy blocked ⛔'}
          </strong>{' '}
          (score {result.data.score}/100)
          {result.data.errors.length > 0 && (
            <ul>
              {result.data.errors.map((issue) => (
                <li key={issue.type + (issue.key || '')}>{issue.message}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="snippet">
        <div className="snippet-head">
          <span>Terminal</span>
          <button type="button" className="link-button" onClick={() => copy(curl, 'curl')}>
            {copied === 'curl' ? 'Copied!' : 'Copy'}
          </button>
        </div>
        <pre>{curl}</pre>
      </div>
      <div className="snippet">
        <div className="snippet-head">
          <span>GitHub Actions step</span>
          <button type="button" className="link-button" onClick={() => copy(ciStep, 'ci')}>
            {copied === 'ci' ? 'Copied!' : 'Copy CI step'}
          </button>
        </div>
        <pre>{ciStep}</pre>
      </div>
      <ErrorBanner error={error} onClose={() => setError(null)} />
    </section>
  );
}
