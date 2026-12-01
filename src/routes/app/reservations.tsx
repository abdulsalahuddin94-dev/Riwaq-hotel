import { createFileRoute, redirect } from "@tanstack/react-router";

/** Reservations merged into Front Desk (2026-12-01): old links open its List view. */
export const Route = createFileRoute("/app/reservations")({
  beforeLoad: () => {
    throw redirect({ to: "/app/front-desk", search: { view: "list" }, replace: true });
  },
});
