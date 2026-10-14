// Apna data yahan badlein. "dl" sirf official/legal link ke liye (jaise Netflix, Prime, YouTube Movies).
export type Movie = {
  slug: string; t: string; y: number; type: "Movie" | "Series"; cat: string; lang: string;
  dur: string; cast: string; desc: string; c: [string, string];
  watch: [string, string][]; dl?: string;
};

export const MOVIES: Movie[] = [
  { slug: "midnight-harbor-2026", t: "Midnight Harbor", y: 2026, type: "Movie", cat: "Action", lang: "Hindi + Tamil", dur: "2h 38min", cast: "Actor One, Actor Two, Actor Three", desc: "A smuggler who inherited a family empire is pulled into a web of revenge and power.", c: ["#7a0f1c", "#1a0f12"], watch: [["Official Trailer", "https://www.youtube.com"]] },
  { slug: "paper-kingdoms-s01", t: "Paper Kingdoms S01", y: 2026, type: "Series", cat: "Drama", lang: "Hindi + English", dur: "8 Episodes", cast: "Actor Four, Actor Five", desc: "Two rival families fight over a failing newspaper empire.", c: ["#0f4c7a", "#0c1a28"], watch: [["Official Trailer", "https://www.youtube.com"]] },
  { slug: "bhairavi-devi-2026", t: "Bhairavi Devi", y: 2026, type: "Movie", cat: "Horror", lang: "Hindi + Telugu", dur: "2h 05min", cast: "Actor Six, Actor Seven", desc: "A village's ancient temple awakens something that was never meant to be disturbed.", c: ["#5b1a7a", "#150a1c"], watch: [["Official Trailer", "https://www.youtube.com"]] },
  { slug: "the-last-station-2025", t: "The Last Station", y: 2025, type: "Movie", cat: "Sci-Fi", lang: "Hindi + English", dur: "1h 54min", cast: "Actor Eight, Actor Nine", desc: "The final crew on a dying space outpost must choose who goes home.", c: ["#1c6b5a", "#08201b"], watch: [["Official Trailer", "https://www.youtube.com"]] },
  { slug: "eyes-s01", t: "Eyes S01", y: 2026, type: "Series", cat: "Thriller", lang: "Hindi", dur: "6 Episodes", cast: "Actor Ten, Actor Eleven", desc: "A city-wide camera network sees a crime that nobody reported.", c: ["#8a5a00", "#231703"], watch: [["Official Trailer", "https://www.youtube.com"]] },
  { slug: "meri-girlfriend-da-viyaah-2026", t: "Meri Girlfriend Da Viyaah", y: 2026, type: "Movie", cat: "Comedy", lang: "Punjabi", dur: "2h 10min", cast: "Actor Twelve, Actor Thirteen", desc: "A wedding planner has to organise her ex's wedding in three days.", c: ["#b5451b", "#2a1008"], watch: [["Official Trailer", "https://www.youtube.com"]] },
];

export const CATS = ["Home", "Movie", "Series", "Action", "Comedy", "Thriller", "Horror"];
export const grad = (m: Movie) => `linear-gradient(160deg,${m.c[0]},${m.c[1]})`;
