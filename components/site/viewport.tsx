"use client";
import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { FRAGMENT, VERTEX } from "./scenes";

const SCENES = [
  { poster: "/placeholder/dunes.webp", name: "דיונות", prompt: "דיונות תחת ירח מלא, שוט רחב, המצלמה גולשת לאט קדימה" },
  { poster: "/placeholder/city.webp", name: "עיר בגשם", prompt: "רחוב בעיר בלילה גשום, אורות ניאון משתקפים בכביש" },
  { poster: "/placeholder/deep.webp", name: "מתחת למים", prompt: "קרקעית הים, קרני אור מלמעלה, חלקיקים צפים" },
];
const RENDER_MS = 4200;

/** The hero: scrub the timeline and watch noise turn into a finished frame. */
export function Viewport() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef({ t: 0, scene: 0, auto: true, still: false });
  const redraw = useRef<() => void>(() => {});
  const [scene, setScene] = useState(0);
  const [percent, setPercent] = useState(0);
  const [paused, setPaused] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = canvas.current!;
    const gl = el.getContext("webgl", { antialias: false, powerPreference: "low-power" });
    if (!gl) return; // the poster image stays visible
    const program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(program, "p");
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    const u = (name: string) => gl.getUniformLocation(program, name);
    const uRes = u("u_res"), uTime = u("u_time"), uT = u("u_t"), uScene = u("u_scene");

    const state = live.current;
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    if (calm.matches) {
      Object.assign(state, { t: 1, auto: false, still: true });
      setPercent(100);
      setPaused(true);
    }
    let frame = 0, previous = 0, lastDraw = 0, clock = 20, visible = true;

    const draw = () => {
      const scale = Math.min(devicePixelRatio, 1.5) * Math.min(1, 1100 / el.clientWidth);
      const w = Math.round(el.clientWidth * scale), h = Math.round(el.clientHeight * scale);
      if (el.width !== w || el.height !== h) { el.width = w; el.height = h; }
      gl.viewport(0, 0, w, h);
      gl.uniform2f(uRes, w, h);
      gl.uniform1f(uTime, clock);
      gl.uniform1f(uT, state.t);
      gl.uniform1i(uScene, state.scene);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      const dt = Math.min(now - previous, 100);
      previous = now;
      if (!visible) return;
      if (state.auto && state.t < 1) {
        state.t = Math.min(1, state.t + dt / RENDER_MS);
        setPercent(Math.round(state.t * 100));
      }
      if (now - lastDraw < 32) return; // 30 frames a second is plenty here
      clock += Math.min(now - lastDraw, 100) / 1000;
      lastDraw = now;
      draw();
    };
    const start = () => { cancelAnimationFrame(frame); if (!state.still) frame = requestAnimationFrame(loop); else draw(); };
    redraw.current = start;
    const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    const size = new ResizeObserver(() => { if (state.still) draw(); });
    seen.observe(el);
    size.observe(el);
    start();
    setReady(true);
    return () => { cancelAnimationFrame(frame); seen.disconnect(); size.disconnect(); };
  }, []);

  const pick = (index: number) => {
    setScene(index);
    live.current.scene = index;
    if (!live.current.still) Object.assign(live.current, { t: 0, auto: true });
    redraw.current();
  };
  const scrub = (value: number) => {
    Object.assign(live.current, { t: value / 100, auto: false });
    setPercent(value);
    redraw.current();
  };
  const toggle = () => {
    live.current.still = !live.current.still;
    if (!live.current.still && live.current.t < 1) live.current.auto = true;
    setPaused(live.current.still);
    redraw.current();
  };

  return (
    <figure className="relative">
      <div className="relative h-[clamp(20rem,46vw,36rem)] overflow-hidden bg-coal sm:rounded-2xl">
        <img src={SCENES[scene].poster} alt="" className="absolute inset-0 size-full object-cover" />
        <canvas ref={canvas} aria-hidden className={`absolute inset-0 size-full ${ready ? "" : "opacity-0"}`} />
        <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/85 via-black/55 to-transparent px-4 pt-20 pb-3 sm:px-7 sm:pb-5">
          <p className="max-w-xl text-lg font-medium sm:text-xl">{SCENES[scene].prompt}</p>
          <div className="mt-1 flex items-center gap-4">
            <button type="button" onClick={toggle} className="btn-icon btn -ms-2 !text-paper" aria-label={paused ? "הפעלת האנימציה" : "עצירת האנימציה"}>
              {paused ? <Play size={20} /> : <Pause size={20} />}
            </button>
            <input
              type="range" min={0} max={100} value={percent} className="scrub"
              onChange={(e) => scrub(Number(e.target.value))}
              aria-label="שלב היצירה, מרעש לתמונה" aria-valuetext={`${percent} אחוז`}
            />
            <span className="w-12 text-end tabular-nums" aria-hidden>{percent}%</span>
          </div>
        </div>
      </div>
      <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 text-ash sm:px-0">
        <span>גררו את הציר כדי לראות איך רעש הופך לתמונה. זו הדמיה של התהליך.</span>
        <span className="flex gap-2" role="group" aria-label="בחירת סצנה">
          {SCENES.map((s, i) => (
            <button key={s.name} type="button" aria-pressed={i === scene} onClick={() => pick(i)}
              className={`btn btn-sm ${i === scene ? "bg-paper text-ink" : "btn-quiet text-paper"}`}>
              {s.name}
            </button>
          ))}
        </span>
      </figcaption>
    </figure>
  );
}
