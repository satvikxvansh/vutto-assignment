import { useEffect, useState, type FormEvent } from 'react';
import { ApiError, checkHealth, logIn } from './api';

const SLOW_START_MS = 2_500;

/** Also in the README. Shown here because this is a public demo with no private data. */
const DEMO = { email: 'evaluator@example.com', password: 'vutto-demo' };

interface Props {
  notice: string;
  onLogin: (token: string) => void;
}

export function LoginPage({ notice, onLogin }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<ApiError | null>(null);
  const [isSending, setIsSending] = useState(false);
  const isWaking = useSlowServerCheck();

  const send = async (credentials: typeof DEMO) => {
    setIsSending(true);
    setError(null);
    try {
      const { token } = await logIn(credentials.email, credentials.password);
      onLogin(token);
    } catch (caught) {
      setError(caught as ApiError);
      setIsSending(false);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    send({ email, password });
  };

  return (
    <main className="login">
      <div>
        <h1>Price a used bike in under a minute</h1>
        <p className="lead">
          Enter what you see at inspection. You get a selling price, the most Vutto should pay, and the reason behind
          every rupee.
        </p>
      </div>

      <form className="panel login-form" onSubmit={handleSubmit} noValidate>
        <h2>Log in</h2>
        {notice && <p className="notice notice-info">{notice}</p>}
        {isWaking && (
          <p className="notice notice-info" role="status">
            The server is waking up. The first login can take up to a minute.
          </p>
        )}

        <label className="field">
          <span className="field-label">Email</span>
          <input
            className="control"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(error?.fields.email)}
          />
          {error?.fields.email && <span className="field-error">{error.fields.email}</span>}
        </label>

        <label className="field">
          <span className="field-label">Password</span>
          <input
            className="control"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={Boolean(error?.fields.password)}
          />
          {error?.fields.password && <span className="field-error">{error.fields.password}</span>}
        </label>

        {error && Object.keys(error.fields).length === 0 && (
          <p className="notice notice-error" role="alert">
            {error.message}
          </p>
        )}

        <button className="button" disabled={isSending}>
          {isSending ? 'Logging in…' : 'Log in'}
        </button>
        <button type="button" className="button button-outline" disabled={isSending} onClick={() => send(DEMO)}>
          Use the demo account
        </button>
        <p className="demo-note">
          {DEMO.email} / {DEMO.password}
        </p>
      </form>
    </main>
  );
}

/** Calls the server as soon as the page opens, because free hosting puts it to sleep when idle. */
function useSlowServerCheck(): boolean {
  const [isSlow, setIsSlow] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsSlow(true), SLOW_START_MS);
    const stop = () => {
      clearTimeout(timer);
      setIsSlow(false);
    };
    checkHealth().then(stop, stop);
    return () => clearTimeout(timer);
  }, []);

  return isSlow;
}
