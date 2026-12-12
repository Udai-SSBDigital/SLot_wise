import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { api, errorMessage } from "../api/client";
import { Empty, Notice, Pager, SlotTime, Status } from "../components/Common";
import { useAuth } from "../context/AuthContext";
import { future } from "../utils/date";
import { usePage } from "../utils/usePage";

// Shows the customer's complete booking history, including past and cancelled entries.
export function BookingsPage() {
  const { session } = useAuth();
  const token = session!.token;
  const load = useCallback(
    (page: number) => api.bookings(token, page),
    [token],
  );
  const listing = usePage(load);
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // Cancels only future confirmed bookings and refreshes the list to show the saved state.
  async function cancel(id: string) {
    if (
      pending ||
      !window.confirm(
        "Cancel this appointment? The slot will become available to other customers.",
      )
    )
      return;
    setPending(id);
    setError("");
    setMessage("");
    try {
      await api.cancel(token, id);
      setMessage("Appointment cancelled.");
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
          <h1>My bookings</h1>
          <p className="muted">
            View confirmed appointments and cancellation history.
          </p>
        </div>
        <Link className="primary link-button" to="/customer">
          Find a slot →
        </Link>
      </div>
      <Notice error={error} message={message} />
      <section className="card listing">
        <div className="section-heading">
          <h2>Appointment history</h2>
          <button
            className="secondary"
            onClick={listing.refresh}
            disabled={listing.loading}
          >
            Refresh
          </button>
        </div>
        <Notice error={listing.error} />
        {listing.loading ? (
          <Empty>Loading bookings…</Empty>
        ) : listing.data.items.length === 0 ? (
          <Empty>
            No appointments on this page.{" "}
            <Link to="/customer">Find an available slot.</Link>
          </Empty>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Provider</th>
                  <th>Time</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {listing.data.items.map((b) => (
                  <tr key={b.id}>
                    <td>
                      <strong>{b.slot.provider.name}</strong>
                    </td>
                    <td>
                      <SlotTime {...b.slot} />
                    </td>
                    <td>
                      <Status
                        value={
                          b.status === "CANCELLED"
                            ? "Cancelled"
                            : future(b.slot.startsAt)
                              ? "Confirmed"
                              : "Past"
                        }
                      />
                    </td>
                    <td>
                      {b.status === "CONFIRMED" && future(b.slot.startsAt) ? (
                        <button
                          className="secondary danger"
                          disabled={!!pending}
                          onClick={() => cancel(b.id)}
                        >
                          {pending === b.id ? "Cancelling…" : "Cancel"}
                        </button>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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
