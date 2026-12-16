import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import { seedDemoProject } from '../lib/demo.js';
import { formatTime } from '../lib/format.js';
import ErrorBanner from '../components/ErrorBanner.jsx';

export default function ProjectsPage() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      setProjects(await api.listProjects());
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCreate(event) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const project = await api.createProject({ name: name.trim() });
      navigate(`/projects/${project.id}`);
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  async function handleDemo() {
    setBusy(true);
    setError(null);
    try {
      navigate(`/projects/${await seedDemoProject()}`);
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  return (
    <>
      <section className="hero">
        <h1>Is production missing a setting?</h1>
        <p>
          EnvDrift compares the .env files of your environments, finds missing keys, typos, shared secrets and
          localhost URLs, and gives your CI a deploy gate. The server only ever sees fingerprints, never your secrets.
        </p>
        <button type="button" onClick={handleDemo} disabled={busy}>
          {busy ? 'Working…' : '▶ Load the demo project'}
        </button>
      </section>

      <ErrorBanner error={error} onClose={() => setError(null)} />

      <section className="card">
        <h2>New project</h2>
        <form className="inline-form" onSubmit={handleCreate}>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Project name, e.g. Shop API"
            maxLength={60}
            aria-label="Project name"
          />
          <button type="submit" disabled={busy || !name.trim()}>
            Create
          </button>
        </form>
      </section>

      <section className="card">
        <h2>Projects</h2>
        {loading && <p className="muted">Loading…</p>}
        {!loading && projects.length === 0 && <p className="muted">No projects yet. Try the demo above.</p>}
        <ul className="project-list">
          {projects.map((project) => (
            <li key={project.id}>
              <Link to={`/projects/${project.id}`}>{project.name}</Link>
              <span className="muted">
                {project.contractKeyCount} required keys · created {formatTime(project.createdAt)}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
