import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import ProjectsPage from './pages/ProjectsPage.jsx';
import ProjectPage from './pages/ProjectPage.jsx';

export default function App() {
  return (
    <BrowserRouter>
      <header className="topbar">
        <Link to="/" className="brand">
          🛡️ EnvDrift
        </Link>
        <span className="tagline">Catch config drift before you deploy. Secret values never leave your browser.</span>
      </header>
      <main className="container">
        <Routes>
          <Route path="/" element={<ProjectsPage />} />
          <Route path="/projects/:id" element={<ProjectPage />} />
          <Route
            path="*"
            element={
              <p>
                Page not found. <Link to="/">Go to projects</Link>
              </p>
            }
          />
        </Routes>
      </main>
    </BrowserRouter>
  );
}
