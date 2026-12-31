import { useCallback, useState } from 'react';
import { EstimatorPage } from './EstimatorPage';
import { LoginPage } from './LoginPage';

const TOKEN_KEY = 'token';

export function App() {
  const [token, setToken] = useState(() => sessionStorage.getItem(TOKEN_KEY));
  const [loginNotice, setLoginNotice] = useState('');

  const handleLogin = (newToken: string) => {
    sessionStorage.setItem(TOKEN_KEY, newToken);
    setLoginNotice('');
    setToken(newToken);
  };

  const logOut = useCallback((notice = '') => {
    sessionStorage.removeItem(TOKEN_KEY);
    setLoginNotice(notice);
    setToken(null);
  }, []);

  return (
    <>
      <header className="header">
        <div className="header-inner">
          <span className="wordmark">Vutto price estimator</span>
          <span className="tag">Assignment demo</span>
          {token && (
            <button type="button" className="link-button" onClick={() => logOut()}>
              Log out
            </button>
          )}
        </div>
      </header>
      {token ? (
        <EstimatorPage token={token} onSessionExpired={() => logOut('Your login has expired. Log in again to continue.')} />
      ) : (
        <LoginPage notice={loginNotice} onLogin={handleLogin} />
      )}
    </>
  );
}
