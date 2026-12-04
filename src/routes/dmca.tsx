import { createFileRoute } from "@tanstack/react-router";
import { Page, meta } from "@/components/Page";

export const Route = createFileRoute("/dmca")({
  staticData: { sitemap: true },
  head: () => meta("DMCA & Disclaimer", "movietub4u ki DMCA policy aur disclaimer.", "/dmca"),
  component: () => (
    <Page title="DMCA & Disclaimer">
      <h2>Disclaimer</h2>
      <p>movietub4u ek information website hai. Hum kisi bhi copyrighted movie ya series ki file host, upload ya distribute nahi karte. Saare posters, naam aur trademarks unke maalikon ke hain.</p>
      <h2>DMCA</h2>
      <p>Agar aapko lagta hai ki is site par koi content aapke copyright ka ullanghan karta hai, to contact@movietub4u.com par page ka link aur ownership proof bhejein. Hum 72 ghante ke andar action lenge.</p>
    </Page>
  ),
});
