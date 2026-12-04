import { createFileRoute } from "@tanstack/react-router";
import { Page, meta } from "@/components/Page";

export const Route = createFileRoute("/about")({
  staticData: { sitemap: true },
  head: () => meta("About Us", "movietub4u ke baare mein – movies aur web series ka trusted guide.", "/about"),
  component: () => (
    <Page title="About Us">
      <p><b>movietub4u</b> ek movie aur web series guide hai jahan aap Bollywood, South Indian, Punjabi aur Hollywood titles ki poori jaankari ek jagah paate hain — rating, cast, trailer aur yeh ki title officially kahan dekh sakte hain.</p>
      <h2>Hamara Mission</h2>
      <p>Hum chahte hain ki har dekhne wala sahi aur legal platform tak aasani se pahunche, aur creators ko unke kaam ka poora haq mile.</p>
      <h2>Hum Kya Nahi Karte</h2>
      <p>movietub4u apne server par koi bhi movie file host nahi karta. Saare watch aur download links official platforms ya authorised apps ke hote hain.</p>
    </Page>
  ),
});
