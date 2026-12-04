import { createFileRoute } from "@tanstack/react-router";
import { Page, meta } from "@/components/Page";

export const Route = createFileRoute("/privacy")({
  staticData: { sitemap: true },
  head: () => meta("Privacy Policy", "movietub4u ki privacy policy – hum aapka data kaise sambhalte hain.", "/privacy"),
  component: () => (
    <Page title="Privacy Policy">
      <p>Last updated: October 2026</p>
      <h2>Information We Collect</h2>
      <p>movietub4u koi account ya personal details nahi maangta. Aapki Watchlist sirf aapke apne browser mein save hoti hai.</p>
      <h2>Cookies & Analytics</h2>
      <p>Site ko behtar banane ke liye hum basic, anonymous visit statistics use kar sakte hain.</p>
      <h2>Third-Party Links</h2>
      <p>Watch aur download buttons official third-party platforms par le jaate hain. Unki apni privacy policy lagu hoti hai.</p>
      <h2>Contact</h2>
      <p>Sawal ho to contact@movietub4u.com par likhein.</p>
    </Page>
  ),
});
