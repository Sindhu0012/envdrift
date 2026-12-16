import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import ErrorBanner from '../components/ErrorBanner.jsx';
import ScoreCards from '../components/ScoreCards.jsx';
import DriftMatrix from '../components/DriftMatrix.jsx';
import ContractEditor from '../components/ContractEditor.jsx';
import EnvironmentManager from '../components/EnvironmentManager.jsx';
import SnapshotUploader from '../components/SnapshotUploader.jsx';
import DeployGatePanel from '../components/DeployGatePanel.jsx';

export default function ProjectPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [drift, setDrift] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Loads the project and its drift report together, so they always match.
  const refresh = useCallback(async () => {
    try {
      const [projectData, driftData] = await Promise.all([api.getProject(id), api.getDrift(id)]);
      setProject(projectData);
      setDrift(driftData);
      setError(null);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function handleDelete() {
    if (!window.confirm(`Delete "${project.name}" and all its snapshots?`)) return;
    try {
      await api.deleteProject(id);
      navigate('/');
    } catch (err) {
      setError(err);
    }
  }

  if (loading) return <p className="muted">Loading project…</p>;

  if (!project) {
    return (
      <>
        <ErrorBanner error={error} />
        <Link to="/">← Back to projects</Link>
      </>
    );
  }

  return (
    <>
      <div className="page-head">
        <div>
          <Link to="/" className="muted">
            ← All projects
          </Link>
          <h1>{project.name}</h1>
          <p className="muted">
            {project.contractKeys.length} required keys · {project.environments.length} environments
          </p>
        </div>
        <button type="button" className="danger" onClick={handleDelete}>
          Delete project
        </button>
      </div>

      <ErrorBanner error={error} onClose={() => setError(null)} />
      <ScoreCards environments={drift.environments} />
      <DriftMatrix drift={drift} />
      <div className="grid-2">
        <ContractEditor project={project} onSaved={refresh} />
        <EnvironmentManager project={project} onChanged={refresh} />
      </div>
      <SnapshotUploader project={project} onUploaded={refresh} />
      <DeployGatePanel project={project} />
    </>
  );
}
