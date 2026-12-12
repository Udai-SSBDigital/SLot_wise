import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { api, errorMessage } from "../api/client";
import { Brand, Notice } from "../components/Common";
import { useAuth } from "../context/AuthContext";
import type { Role } from "../types";

// Uses one screen for sign-in and registration while keeping the selected role explicit.
export function LoginPage({ role }: { role: Role }) {
  const [register, setRegister] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { session, signIn } = useAuth();
  const navigate = useNavigate();
  const provider = role === "PROVIDER";
  if (session)
    return (
      <Navigate
        to={session.user.role === "PROVIDER" ? "/provider" : "/customer"}
        replace
      />
    );

  // Chooses the correct auth endpoint, stores the returned session and sends the user to
  // the workspace that matches the selected role.
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const value = register
        ? await api.register(name, email, password, role)
        : await api.login(email, password, role);
      signIn(value);
      navigate(provider ? "/provider" : "/customer", { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  // Fills the published demo credentials without submitting the form automatically.
  function demo() {
    setEmail(provider ? "provider@slotwise.test" : "customer@slotwise.test");
    setPassword("DemoPass123!");
    setRegister(false);
    setError("");
  }
  return (
    <main className="auth-shell">
      <div className="auth-intro">
        <Brand />
        <div className="eyebrow">APPOINTMENT SCHEDULING</div>
        <h1>Make time for what matters.</h1>
        <p>
          Publish your availability or book an appointment in a few simple
          steps.
        </p>
        <div className="auth-features">
          <span>01 &nbsp; Find the right time.</span>
          <span>02 &nbsp; Confirm instantly.</span>
          <span>03 &nbsp; Manage your appointments.</span>
        </div>
      </div>
      <div className="auth-card card">
        <div className="role-switch">
          <Link className={provider ? "selected" : ""} to="/login/provider">
            Provider
          </Link>
          <Link className={!provider ? "selected" : ""} to="/login/customer">
            Customer
          </Link>
        </div>
        <h2>
          {register
            ? "Create your account"
            : `Welcome${provider ? ", provider" : " back"}`}
        </h2>
        <p className="muted">
          {provider
            ? "Manage availability and view confirmed appointments."
            : "Find available appointments and manage your bookings."}
        </p>
        <Notice error={error} />
        <form onSubmit={submit} className="form-stack">
          {register && (
            <label>
              Full name
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                minLength={2}
                maxLength={100}
                autoComplete="name"
              />
            </label>
          )}
          <label>
            Email address
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
          </label>
          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
              autoComplete={register ? "new-password" : "current-password"}
            />
          </label>
          <button className="primary" disabled={busy}>
            {busy ? "Please wait…" : register ? "Create account" : "Sign in"}
          </button>
        </form>
        <div className="auth-bottom">
          <button
            className="text-button"
            disabled={busy}
            onClick={() => {
              setRegister(!register);
              setError("");
            }}
          >
            {register
              ? "Already registered? Sign in"
              : "New here? Create account"}
          </button>
          <button className="secondary" disabled={busy} onClick={demo}>
            Use demo login
          </button>
        </div>
      </div>
    </main>
  );
}
