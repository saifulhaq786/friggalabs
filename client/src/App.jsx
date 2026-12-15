import { Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { IncidentDetailPage } from './pages/IncidentDetailPage.jsx';
import { IncidentsPage } from './pages/IncidentsPage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';
import { RunbooksPage } from './pages/RunbooksPage.jsx';
import { ServicesPage } from './pages/ServicesPage.jsx';

export function App() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/incidents" element={<IncidentsPage />} />
        <Route path="/incidents/:id" element={<IncidentDetailPage />} />
        <Route path="/services" element={<ServicesPage />} />
        <Route path="/runbooks" element={<RunbooksPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </AppShell>
  );
}

export default App;
