import { useCallback, useState, type FormEvent } from "react";
import { api, errorMessage } from "../api/client";
import { Empty, Notice, Pager, SlotTime, Status } from "../components/Common";
import { useAuth } from "../context/AuthContext";
import { future, localInput, timezone } from "../utils/date";
import { usePage } from "../utils/usePage";

// Gives providers one place to publish availability and review the resulting slot history.
export function ProviderPage() {
  const { session } = useAuth();
  const token = session!.token;
  const load = useCallback(
    (page: number) => api.ownSlots(token, page),
    [token],
  );
  const listing = usePage(load);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // Default a new slot to 30 minutes while still allowing the provider to change the end.
  function changeStart(value: string) {
    setStart(value);
    if (value && !Number.isNaN(+new Date(value)))
      setEnd(localInput(new Date(+new Date(value) + 30 * 60000)));
  }

  // Performs a quick client-side time check, then relies on the API for authoritative
  // duration, overlap and ownership validation.
  async function create(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    setError("");
    setMessage("");
    if (
      !future(start) ||
      !Number.isFinite(+new Date(end)) ||
      +new Date(end) <= +new Date(start)
    ) {
      setError("Choose a future start and a later end time.");
      return;
    }
    setPending("create");
    try {
      await api.createSlot(
        token,
        new Date(start).toISOString(),
        new Date(end).toISOString(),
      );
      setStart("");
      setEnd("");
      setMessage("Availability published. Customers can now book this slot.");
      listing.setPage(1);
      listing.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending("");
    }
  }

  // Confirms a destructive-looking action and refreshes the list after either outcome.
  async function withdraw(id: string) {
    if (pending || !window.confirm("Withdraw this available slot?")) return;
    setPending(id);
    setError("");
    setMessage("");
    try {
      await api.withdraw(token, id);
      setMessage("Slot withdrawn.");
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
          <div className="eyebrow">PROVIDER WORKSPACE</div>
          <h1>Your availability</h1>
          <p className="muted">
            Publish time slots and see who has booked them.
          </p>
        </div>
        <span className="timezone">Local time · {timezone}</span>
      </div>
      <Notice error={error} message={message} />
      <div className="provider-grid">
        <section className="card create-card">
          <h2>Add a time slot</h2>
          <p className="muted small">
            Choose a start and end time. Overlapping slots are not allowed.
          </p>
          <form className="form-stack" onSubmit={create}>
            <label>
              Starts at
              <input
                type="datetime-local"
                required
                value={start}
                min={localInput(new Date())}
                onChange={(e) => changeStart(e.target.value)}
              />
            </label>
            <label>
              Ends at
              <input
                type="datetime-local"
                required
                value={end}
                min={start}
                onChange={(e) => setEnd(e.target.value)}
              />
            </label>
            <button className="primary" disabled={!!pending}>
              {pending === "create" ? "Publishing…" : "Publish slot"}
            </button>
          </form>
          <div className="hint">
            Duration: 5 minutes to 8 hours. Only future, unbooked slots can be
            withdrawn.
          </div>
        </section>
        <section className="card listing">
          <div className="section-heading">
            <div>
              <h2>Published slots</h2>
              <p className="muted small">
                Includes booked, past and withdrawn slots.
              </p>
            </div>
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
            <Empty>Loading availability…</Empty>
          ) : listing.data.items.length === 0 ? (
            <Empty>
              No slots on this page. Add your first time slot to get started.
            </Empty>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Status / customer</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {listing.data.items.map((slot) => {
                    const booked = slot.bookings[0];
                    const isFuture = future(slot.startsAt);
                    const status =
                      slot.status === "WITHDRAWN"
                        ? "Withdrawn"
                        : booked
                          ? "Booked"
                          : isFuture
                            ? "Available"
                            : "Past";
                    return (
                      <tr key={slot.id}>
                        <td>
                          <SlotTime {...slot} />
                        </td>
                        <td>
                          <Status value={status} />
                          {booked && (
                            <div className="small muted customer-name">
                              {booked.customer.name}
                            </div>
                          )}
                        </td>
                        <td>
                          {status === "Available" ? (
                            <button
                              className="secondary danger"
                              disabled={!!pending}
                              onClick={() => withdraw(slot.id)}
                            >
                              {pending === slot.id ? "Working…" : "Withdraw"}
                            </button>
                          ) : (
                            <span className="muted">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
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
      </div>
    </>
  );
}
