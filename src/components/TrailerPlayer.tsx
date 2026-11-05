import { useState } from "react";
import { Play, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { youtubeVideoId } from "@/lib/youtube";

export function TrailerPlayer({ url, title, poster }: { url?: string | undefined; title: string; poster?: string | undefined }) {
  const id = youtubeVideoId(url);
  const [playing, setPlaying] = useState(false);
  if (!id) return null;
  return (
    <section className="mt-8" aria-label="Trailer">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-display text-2xl tracking-wide">Trailer</h2>
        <Button asChild variant="link" size="sm">
          <a href={`https://www.youtube.com/watch?v=${id}`} target="_blank" rel="noopener noreferrer"><ExternalLink />YouTube</a>
        </Button>
      </div>
      <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-border bg-secondary">
        {playing ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0`}
            title={`${title} trailer`}
            className="absolute inset-0 h-full w-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        ) : (
          <>
            {poster && <img src={poster} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />}
            <div className="absolute inset-0 bg-background/60" />
            <div className="absolute inset-0 grid place-items-center">
              <Button size="lg" onClick={() => setPlaying(true)} aria-label={`Play ${title} trailer`}><Play />Play Trailer</Button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}