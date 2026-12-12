import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import { Layout } from "./components/Layout";
import { LoginPage } from "./pages/LoginPage";
import { ProviderPage } from "./pages/ProviderPage";
import { CustomerPage } from "./pages/CustomerPage";
import { BookingsPage } from "./pages/BookingsPage";
import type { Role } from "./types";

// Protects route groups by both login state and role. The backend repeats these checks, so
// this guard is for navigation and user experience rather than security by itself.
function Guard({ role }: { role: Role }) {
  const { session } = useAuth();
  if (!session)
    return (
      <Navigate
        to={role === "PROVIDER" ? "/login/provider" : "/login/customer"}
        replace
      />
    );
  if (session.user.role !== role)
    return (
      <Navigate
        to={session.user.role === "PROVIDER" ? "/provider" : "/customer"}
        replace
      />
    );
  return <Outlet />;
}

// Defines the role-specific page map and chooses a sensible fallback route.
export default function App() {
  const { session, checking } = useAuth();
  if (checking)
    return (
      <main className="startup" role="status">
        Loading your workspace…
      </main>
    );
  const home = session
    ? session.user.role === "PROVIDER"
      ? "/provider"
      : "/customer"
    : "/login/customer";
  return (
    <Routes>
      <Route
        path="/login/provider"
        element={<LoginPage key="provider" role="PROVIDER" />}
      />
      <Route
        path="/login/customer"
        element={<LoginPage key="customer" role="CUSTOMER" />}
      />
      <Route element={<Guard role="PROVIDER" />}>
        <Route element={<Layout />}>
          <Route path="/provider" element={<ProviderPage />} />
        </Route>
      </Route>
      <Route element={<Guard role="CUSTOMER" />}>
        <Route element={<Layout />}>
          <Route path="/customer" element={<CustomerPage />} />
          <Route path="/customer/bookings" element={<BookingsPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to={home} replace />} />
    </Routes>
  );
}
