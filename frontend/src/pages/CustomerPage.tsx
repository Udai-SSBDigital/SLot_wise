import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, errorMessage } from "../api/client";
import { Empty, Notice, Pager, SlotTime } from "../components/Common";
import { useAuth } from "../context/AuthContext";
import type { Provider } from "../types";
import { timezone } from "../utils/date";
import { usePage } from "../utils/usePage";

// Loads bookable availability and lets customers narrow it to one provider.
export function CustomerPage() {
  const { session } = useAuth();
  const token = session!.token;
  const [providers, setProviders] = useState<Provider[]>([]);
  const [providerId, setProviderId] = useState("");
  const [filterError, setFilterError] = useState("");
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const load = useCallback(
    (page: number) => api.available(token, page, providerId),
    [token, providerId],
  );
  const listing = usePage(load);
  useEffect(() => {
    let active = true;
    api
      .providers(token)
      .then((p) => {
        if (active) setProviders(p);
      })
      .catch((e) => {
        if (active) setFilterError(errorMessage(e));
      });
    return () => {
      active = false;
    };
  }, [token]);

  // Books one slot at a time and refreshes availability because another customer may have
  // won the same slot concurrently.
  async function book(id: string) {
    if (pending || !window.confirm("Confirm this appointment?")) return;
    setPending(id);
    setError("");
    setMessage("");
    try {
      await api.book(token, id);
      setMessage("Appointment confirmed! You can manage it in My bookings.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending("");
      listing.refresh();
    }
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">CUSTOMER WORKSPACE</div>
          <h1>Find an appointment</h1>
          <p className="muted">
            Browse available times and book the one that works for you.
          </p>
        </div>
        <Link className="secondary link-button" to="/customer/bookings">
          My bookings →
        </Link>
      </div>
      <Notice error={error || filterError} message={message} />
      <section className="card listing">
        <div className="section-heading filter-bar">
          <label>
            Provider
            <select
              value={providerId}
              onChange={(e) => {
                setProviderId(e.target.value);
                listing.setPage(1);
              }}
              disabled={!!pending}
            >
              <option value="">All providers</option>
              {providers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <div className="filter-right">
            <span className="timezone">Local time · {timezone}</span>
            <button
              className="secondary"
              disabled={listing.loading}
              onClick={listing.refresh}
            >
              Refresh
            </button>
          </div>
        </div>
        <Notice error={listing.error} />
        {listing.loading ? (
          <Empty>Finding available appointments…</Empty>
        ) : listing.data.items.length === 0 ? (
          <Empty>
            No available appointments on this page. Try another provider or
            refresh.
          </Empty>
        ) : (
          <div className="slot-grid">
            {listing.data.items.map((slot) => (
              <article className="slot-card" key={slot.id}>
                <div className="provider-name">
                  <span className="avatar" aria-hidden="true">
                    {slot.provider.name.slice(0, 1)}
                  </span>
                  <div>
                    <strong>{slot.provider.name}</strong>
                    <div className="small muted">Appointment provider</div>
                  </div>
                </div>
                <div className="slot-time">
                  <SlotTime {...slot} />
                </div>
                <button
                  className="primary"
                  onClick={() => book(slot.id)}
                  disabled={!!pending}
                >
                  {pending === slot.id ? "Confirming…" : "Book appointment"}
                </button>
              </article>
            ))}
          </div>
        )}
        <Pager
          page={listing.page}
          hasMore={listing.data.hasMore}
          onPage={listing.setPage}
          disabled={listing.loading || !!pending}
        />
      </section>
    </>
  );
}
