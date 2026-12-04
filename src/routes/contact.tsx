import { createFileRoute } from "@tanstack/react-router";
import { Page, meta } from "@/components/Page";

export const Route = createFileRoute("/contact")({
  staticData: { sitemap: true },
  head: () => meta("Contact Us", "movietub4u team se sampark karein – suggestions, corrections aur business enquiries.", "/contact"),
  component: () => (
    <Page title="Contact Us">
      <p>Kisi movie ki galat jaankari, naye title ka suggestion, ya business enquiry ke liye humein email karein:</p>
      <p className="rounded-lg bg-card p-4 text-lg font-semibold text-accent">contact@movietub4u.com</p>
      <p className="text-sm text-muted-foreground">Hum aam taur par 24–48 ghante mein jawab dete hain.</p>
    </Page>
  ),
});
