"use client";
import Script from "next/script";
import { useCallback, useEffect, useRef } from "react";
import type { Playback } from "@/lib/playback";

type Props = { playback: Playback; lessonId: string; title: string; poster: string | null; startAt: number; track: boolean };

/** Bunny's player speaks the open player.js protocol. */
type RemotePlayer = {
  on(event: string, handler: (value?: { seconds: number; duration: number }) => void): void;
  setCurrentTime(seconds: number): void;
};
declare global {
  interface Window { playerjs?: { Player: new (frame: HTMLIFrameElement) => RemotePlayer } }
}

const SAVE_EVERY = 10; // seconds of playback

export function Player({ playback, lessonId, title, poster, startAt, track }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const position = useRef(startAt);
  const saved = useRef(startAt);
  const finished = useRef(false);

  const save = useCallback((completed?: true) => {
    if (!track) return;
    const at = Math.floor(position.current);
    if (!completed && at === Math.floor(saved.current)) return;
    saved.current = at;
    // keepalive lets the last save finish while the page is closing.
    fetch("/api/progress", {
      method: "POST", keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lessonId, position: at, completed }),
    })
      .then((res) => { if (res.ok && completed) window.dispatchEvent(new Event("lesson-completed")); })
      .catch(() => { saved.current = -1; }); // offline: the next tick tries again
  }, [lessonId, track]);

  const onTime = useCallback((seconds: number, duration: number) => {
    position.current = seconds;
    if (!finished.current && duration > 0 && seconds / duration >= 0.95) {
      finished.current = true;
      save(true);
    } else if (Math.abs(seconds - saved.current) >= SAVE_EVERY) save();
  }, [save]);

  useEffect(() => {
    const leave = () => { if (document.visibilityState === "hidden") save(); };
    document.addEventListener("visibilitychange", leave);
    return () => { document.removeEventListener("visibilitychange", leave); save(); };
  }, [save]);

  const attachBunny = useCallback(() => {
    if (!frame.current || !window.playerjs) return;
    const player = new window.playerjs.Player(frame.current);
    player.on("ready", () => {
      if (startAt > 5) player.setCurrentTime(startAt);
      player.on("timeupdate", (t) => { if (t) onTime(t.seconds, t.duration); });
      player.on("pause", () => save());
    });
  }, [onTime, save, startAt]);

  const box = "aspect-video w-full bg-coal";
  if (playback.kind === "file")
    return (
      <video
        key={lessonId} src={playback.url} poster={poster ?? undefined} controls playsInline preload="metadata" controlsList="nodownload" className={box} aria-label={title}
        onLoadedMetadata={(e) => { if (startAt > 5 && startAt < e.currentTarget.duration - 5) e.currentTarget.currentTime = startAt; }}
        onTimeUpdate={(e) => onTime(e.currentTarget.currentTime, e.currentTarget.duration)}
        onPause={() => save()}
      />
    );
  if (playback.kind === "bunny" || playback.kind === "embed")
    return (
      <>
        <iframe ref={frame} key={lessonId} src={playback.url} title={title} className={`${box} border-0`} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
        {playback.kind === "bunny" && <Script src="https://assets.mediadelivery.net/playerjs/playerjs-latest.min.js" onReady={attachBunny} />}
      </>
    );
  return (
    <div className={`${box} relative grid place-items-center`}>
      {poster && <img src={poster} alt="" className="absolute inset-0 size-full object-cover opacity-45" />}
      <p className="relative rounded-lg bg-black/75 px-5 py-2.5 text-lg">
        {playback.kind === "processing" ? "הסרטון בעיבוד ויהיה זמין בקרוב" : "הסרטון יעלה בקרוב"}
      </p>
    </div>
  );
}
