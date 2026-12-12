import type { ReactNode } from "react";
import { dateLabel, timeLabel } from "../utils/date";

// These small presentational components keep repeated status, paging and time markup
// consistent across provider and customer screens.
export function Brand() {
  return (
    <span className="brand">
      <span className="brand-mark" aria-hidden="true">
        S
      </span>{" "}
      slotwise<span className="brand-dot">.</span>
    </span>
  );
}
export function Notice({
  error,
  message,
}: {
  error?: string;
  message?: string;
}) {
  return (
    <>
      {error && (
        <div className="notice error" role="alert">
          {error}
        </div>
      )}
      {message && (
        <div className="notice success" role="status">
          {message}
        </div>
      )}
    </>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

// Keeps page navigation rules in one component so screens only provide current state.
export function Pager({
  page,
  hasMore,
  onPage,
  disabled,
}: {
  page: number;
  hasMore: boolean;
  onPage: (page: number) => void;
  disabled: boolean;
}) {
  return (
    <div className="pager">
      <button
        className="secondary"
        disabled={disabled || page === 1}
        onClick={() => onPage(page - 1)}
      >
        Previous
      </button>
      <span>Page {page}</span>
      <button
        className="secondary"
        disabled={disabled || !hasMore}
        onClick={() => onPage(page + 1)}
      >
        Next
      </button>
    </div>
  );
}

// Displays stored UTC timestamps in the browser's local timezone.
export function SlotTime({
  startsAt,
  endsAt,
}: {
  startsAt: string;
  endsAt: string;
}) {
  return (
    <div>
      <strong>{dateLabel(startsAt)}</strong>
      <div className="muted small">
        {timeLabel(startsAt)} – {timeLabel(endsAt)}
        {dateLabel(startsAt) !== dateLabel(endsAt)
          ? ` · ${dateLabel(endsAt)}`
          : ""}
      </div>
    </div>
  );
}
export function Status({ value }: { value: string }) {
  return <span className={`status ${value.toLowerCase()}`}>{value}</span>;
}
