import { useState } from "react";
import { AuthError, MIN_PASSWORD } from "../auth/auth";
import { PixelIcon } from "../pixel/PixelIcon";

interface Props {
  onGuest: () => void;
  onSignIn: (email: string, password: string) => Promise<void>;
  onSignUp: (input: {
    email: string;
    password: string;
    name: string;
  }) => Promise<void>;
}

/** Sign in or create an account. Accounts live on this device for now. */
export function Login({ onGuest, onSignIn, onSignUp }: Props) {
  const [showAccount, setShowAccount] = useState(false);
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const signup = mode === "signup";

  const submit = async () => {
    setError("");
    setBusy(true);
    try {
      if (signup) await onSignUp({ email, password, name });
      else await onSignIn(email, password);
    } catch (e) {
      setError(
        e instanceof AuthError ? e.message : "Something went wrong. Try again.",
      );
      setBusy(false);
    }
  };

  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <section className="card hero">
        <div className="hero-sprites">
          <PixelIcon name="run" size={72} />
          <PixelIcon name="bike" size={72} />
          <PixelIcon name="swim" size={72} />
        </div>
        <h2>Your plan, your pace</h2>
        <p>
          Set a goal and get a plan that changes with every workout you upload
          and every night you sleep.
        </p>
      </section>

      <section className="card">
        <button type="button" className="btn wide" onClick={onGuest}>
          Login
        </button>
        <p className="fine" style={{ textAlign: "center", marginTop: 8 }}>
          No account needed. Your training data stays on this device.
        </p>
        {!showAccount && (
          <p style={{ textAlign: "center", margin: "4px 0 0" }}>
            <button
              type="button"
              className="link-btn"
              onClick={() => setShowAccount(true)}
            >
              Use an account instead
            </button>
          </p>
        )}
      </section>

      {showAccount && (
        <section className="card">
          <div className="segmented">
            <button
              type="button"
              className={!signup ? "on" : ""}
              onClick={() => (setMode("signin"), setError(""))}
            >
              Sign in
            </button>
            <button
              type="button"
              className={signup ? "on" : ""}
              onClick={() => (setMode("signup"), setError(""))}
            >
              Create account
            </button>
          </div>

          {signup && (
            <label>
              Name
              <input
                value={name}
                autoComplete="given-name"
                required
                onChange={(e) => setName(e.target.value)}
              />
            </label>
          )}
          <label>
            Email
            <input
              type="email"
              value={email}
              autoComplete="email"
              autoCapitalize="none"
              required
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label>
            Password
            <input
              type="password"
              value={password}
              autoComplete={signup ? "new-password" : "current-password"}
              minLength={signup ? MIN_PASSWORD : undefined}
              required
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="btn wide" disabled={busy}>
            {busy ? "One moment…" : signup ? "Create account" : "Sign in"}
          </button>
          <p className="fine" style={{ textAlign: "center", marginTop: 8 }}>
            Your account and training data stay on this device for now.
          </p>
        </section>
      )}
    </form>
  );
}
