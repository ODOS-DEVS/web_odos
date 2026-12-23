"use client";

import { useState } from "react";
import { Play, VideoOff } from "lucide-react";
import { useVideoEvents } from "@/hooks/use-resources";
import { videoAspect, videoPlayback } from "@/libs/resource-embed";
import type { ResourceSummary } from "@/types/resources";
import { ResourceArt } from "./resource-art";

/**
 * The video, first thing on a video resource.
 *
 * YouTube and Vimeo load behind a click: the poster is ours, the third-party
 * player (and its scripts) arrives only when someone asks to watch, which is
 * also the honest moment to count a play. Our own files use the browser's
 * player, where finishing can be counted too.
 */
export function ResourcePlayer({ resource }: { resource: ResourceSummary }) {
  const playback = videoPlayback(resource.video, resource.coverImageUrl);
  const track = useVideoEvents(resource.slug);
  const [started, setStarted] = useState(false);
  const aspect = videoAspect(resource.video);
  const portrait = aspect !== "16 / 9" && (resource.video?.height ?? 0) > (resource.video?.width ?? 0);

  const frame = "relative mx-auto w-full overflow-hidden rounded-3xl bg-black";
  const style = { aspectRatio: aspect, maxWidth: portrait ? "26rem" : undefined };

  if (!playback) {
    return (
      <div className={`${frame} grid place-items-center text-white/80`} style={{ aspectRatio: "16 / 9" }}>
        <div className="px-6 text-center">
          <VideoOff className="mx-auto size-8" aria-hidden />
          <p className="mt-3 text-sm">This video isn&apos;t available to play right now.</p>
        </div>
      </div>
    );
  }

  if (playback.type === "video") {
    return (
      <div className={frame} style={style}>
        <video
          className="size-full"
          controls
          playsInline
          preload="metadata"
          poster={playback.poster ?? undefined}
          onPlay={() => track("play")}
          onEnded={() => track("complete")}
          aria-label={resource.title}
        >
          <source src={playback.src} />
          Your browser can&apos;t play this video.
        </video>
      </div>
    );
  }

  if (!started) {
    return (
      <button
        type="button"
        onClick={() => {
          setStarted(true);
          track("play");
        }}
        className={`${frame} group block text-left outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2`}
        style={style}
        aria-label={`Play video: ${resource.title}`}
      >
        <ResourceArt resource={resource} priority showPlay={false} sizes="(min-width: 1024px) 960px, 100vw" className="absolute inset-0" iconClassName="size-12" />
        <span aria-hidden className="absolute inset-0 grid place-items-center bg-black/20 transition-colors group-hover:bg-black/30">
          <span className="grid size-16 place-items-center rounded-full bg-white text-black shadow-lg transition-transform group-hover:scale-105 sm:size-20">
            <Play className="size-7 translate-x-0.5 fill-current sm:size-8" />
          </span>
        </span>
        <span className="absolute bottom-3 left-3 rounded-full bg-black/70 px-3 py-1 text-xs font-medium text-white">
          Plays from {playback.provider === "youtube" ? "YouTube" : "Vimeo"}
        </span>
      </button>
    );
  }

  const src = `${playback.src}${playback.src.includes("?") ? "&" : "?"}autoplay=1`;
  return (
    <div className={frame} style={style}>
      <iframe
        src={src}
        title={resource.title}
        className="absolute inset-0 size-full"
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        sandbox="allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox"
      />
    </div>
  );
}
