import { useContext, useState } from 'react';
import { QueryClientContext } from '@tanstack/react-query';
import { useHttp } from '@/services/httpTransport';
import { logout } from '@/features/auth/httpSession';
import { Suspense } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { LoginDialog } from '@/features/auth/LoginDialog';
import { useClientSession } from '@/features/auth/sessionStore';
import { usePreferences } from '@/features/preferences/preferencesStore';

const links = [
  { to: '/markets/BTCUSDT', label: 'Markets' },
  { to: '/wallet/overview', label: 'Wallet' },
  { to: '/activity', label: 'Activity' },
  { to: '/notifications', label: 'Notifications' },
  { to: '/preferences', label: 'Preferences' }
];

export function ClientLayout() {
  const session = useClientSession((state) => state.session);
  const signOut = useClientSession((state) => state.signOut);
  const theme = usePreferences((state) => state.theme);
  const density = usePreferences((state) => state.density);
  const navigate = useNavigate();
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const loginOpen = params.get('login') === '1';

  function openSignIn() {
    params.set('login', '1');
    params.delete('returnTo');
    navigate(location.pathname + `?${params}` + location.hash);
  }

  const queryClient = useContext(QueryClientContext);
  const [logoutError, setLogoutError] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  async function handleSignOut() {
    if (loggingOut) return;
    if (useHttp) {
      setLoggingOut(true);
      setLogoutError(false);
      try {
        await logout();
      } catch (error) {
        if (!(
          error &&
          typeof error === 'object' &&
          'code' in error &&
          error.code === 'UNAUTHORIZED'
        )) {
          setLogoutError(true);
          return;
        }
      } finally {
        setLoggingOut(false);
      }
      await queryClient?.cancelQueries();
      queryClient?.clear();
    }
    signOut();
    navigate('/', { replace: true });
  }

  return (
    <div className="client-shell" data-theme={theme} data-density={density}>
      <header className="client-header">
        <NavLink to="/" className="brand" aria-label="Operations Client home">
          <span className="brand-icon">O</span>
          <span>
            Ordinary<span className="brand-period">.</span>
          </span>
        </NavLink>
        <nav className="client-nav" aria-label="Main navigation">
          {links.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                isActive || (label === 'Markets' && location.pathname.startsWith('/markets/'))
                  ? 'nav-link active'
                  : 'nav-link'
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
        {session ? (
          <button
            className="text-button"
            type="button"
            onClick={handleSignOut}
            disabled={loggingOut}
          >
            Sign out
          </button>
        ) : (
          <button id="client-sign-in" className="text-button" type="button" onClick={openSignIn}>
            Sign in
          </button>
        )}
      </header>
      <main className="client-main">
        <Suspense
          fallback={
            <p className="loading" role="status">
              Opening your space…
            </p>
          }
        >
          <>
            {logoutError && <p role="alert">Unable to sign out. Try again.</p>}
            <Outlet />
          </>
        </Suspense>
      </main>
      <footer className="client-footer">
        <span>Operations Client / Portfolio demo</span>
        <span>Public Spot markets · Fictional demo accounts · Unofficial</span>
        <span>{session?.account}</span>
      </footer>
      {loginOpen && <LoginDialog />}
    </div>
  );
}
