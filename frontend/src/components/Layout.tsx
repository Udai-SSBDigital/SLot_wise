import { Link, NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Brand } from "./Common";

// Renders navigation for the active role while sharing account controls and page chrome.
export function Layout() {
  const { session, signOut } = useAuth();
  if (!session) return null;
  const provider = session.user.role === "PROVIDER";
  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <Link
            to={provider ? "/provider" : "/customer"}
            className="brand-link"
          >
            <Brand />
          </Link>
          <nav aria-label="Main navigation">
            {provider ? (
              <NavLink to="/provider" end>
                Availability
              </NavLink>
            ) : (
              <>
                <NavLink to="/customer" end>
                  Find a slot
                </NavLink>
                <NavLink to="/customer/bookings">My bookings</NavLink>
              </>
            )}
          </nav>
          <div className="account">
            <div>
              <strong>{session.user.name}</strong>
              <span className="muted small">
                {provider ? "Provider" : "Customer"}
              </span>
            </div>
            <button className="secondary" onClick={signOut}>
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="main">
        <Outlet />
      </main>
      <footer className="footer">
        Slotwise · Appointment scheduling{" "}
        <a href="/api-docs/">API documentation</a>
      </footer>
    </>
  );
}
