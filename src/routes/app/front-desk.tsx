import { createFileRoute } from "@tanstack/react-router";
import { FrontDeskPage } from "@/components/hms/front-desk-calendar";

export type FrontDeskSearch = { view?: "list" };

export const Route = createFileRoute("/app/front-desk")({
  validateSearch: (search: Record<string, unknown>): FrontDeskSearch => (search["view"] === "list" ? { view: "list" } : {}),
  head: () => ({
    meta: [
      { title: "Front Desk · Marsa Dhahab" },
      { name: "description", content: "Room calendar and booking list: book, change, follow up and check guests in and out." },
      { property: "og:title", content: "Front Desk · Marsa Dhahab" },
      { property: "og:description", content: "Room calendar and booking list: book, change, follow up and check guests in and out." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FrontDeskPage,
});
