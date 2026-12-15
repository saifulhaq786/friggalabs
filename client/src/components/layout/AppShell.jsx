import { useEffect, useState } from 'react';
import { NavLink, Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  LayoutDashboard,
  Menu,
  Server,
  X,
} from 'lucide-react';
import { getHealth } from '../../api/analytics.js';
import { ToastContainer } from './ToastContainer.jsx';
import styles from './AppShell.module.css';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/incidents', label: 'Incidents', icon: AlertTriangle, end: false },
  { to: '/services', label: 'Services', icon: Server, end: false },
  { to: '/runbooks', label: 'Runbooks', icon: BookOpen, end: false },
];

/**
 * Primary workspace shell with persistent operations navigation and API health indicator.
 */
export function AppShell({ children }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [apiOnline, setApiOnline] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    getHealth(controller.signal)
      .then(() => setApiOnline(true))
      .catch((err) => {
        if (err?.name !== 'AbortError') {
          setApiOnline(false);
        }
      });
    return () => controller.abort();
  }, []);

  const healthLabel =
    apiOnline === true ? 'API Connected' : apiOnline === false ? 'API Offline' : 'Checking API…';

  return (
    <div className={styles.shell}>
      <header className={styles.mobileBar}>
        <Link to="/" className={styles.brand}>
          <span className={styles.brandIcon}>
            <Activity size={16} aria-hidden="true" />
          </span>
          <span>OpsLedger</span>
        </Link>
        <button
          type="button"
          className={styles.menuBtn}
          aria-label="Open navigation menu"
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen(true)}
        >
          <Menu size={18} aria-hidden="true" />
        </button>
      </header>

      {mobileOpen && (
        <div
          className={styles.backdrop}
          aria-hidden="true"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`${styles.sidebar} ${mobileOpen ? styles.sidebarOpen : ''}`}
        aria-label="Primary navigation"
      >
        <div className={styles.brandRow}>
          <Link to="/" className={styles.brand} onClick={() => setMobileOpen(false)}>
            <span className={styles.brandIcon}>
              <Activity size={16} aria-hidden="true" />
            </span>
            <span>OpsLedger</span>
          </Link>
          <button
            type="button"
            className={styles.closeMobileBtn}
            aria-label="Close navigation menu"
            onClick={() => setMobileOpen(false)}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <nav className={styles.nav}>
          <span className={styles.navLabel}>Workspace</span>
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
              }
            >
              <Icon size={16} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className={styles.sidebarFooter}>
          <div className={styles.healthPill} role="status" aria-live="polite">
            <span
              className={`${styles.healthDot} ${
                apiOnline === true
                  ? styles.healthDotOnline
                  : apiOnline === false
                    ? styles.healthDotOffline
                    : ''
              }`}
              aria-hidden="true"
            />
            <span>{healthLabel}</span>
          </div>
          <span className={styles.envMeta}>Incident &amp; Runbook Ops</span>
        </div>
      </aside>

      <div className={styles.mainWrap}>
        <main className={styles.main}>{children}</main>
      </div>

      <ToastContainer />
    </div>
  );
}
