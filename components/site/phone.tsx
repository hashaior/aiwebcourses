"use client";
import { ArrowUp, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { FRAGMENT, VERTEX } from "./scenes";

/** What the phone "generates" next to each opening question. */
const CLIPS = [
  { scene: 3, poster: "/placeholder/product.webp", prompt: "בקבוק בושם על אבן רטובה, אור סגול נע לאט", caption: "פרסומת למוצר" },
  { scene: 1, poster: "/placeholder/city-tall.webp", prompt: "רחוב בלילה גשום, אורות ניאון בכביש", caption: "סרטון ללקוח" },
  { scene: 0, poster: "/placeholder/dunes-tall.webp", prompt: "דיונות תחת ירח מלא, המצלמה גולשת קדימה", caption: "תוכן לסושיאל" },
];
const RENDER_MS = 3400;

export function Phone({ clip, paused, onToggle }: { clip: number; paused: boolean; onToggle: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const state = useRef({ t: 0, scene: CLIPS[0].scene, still: false });
  const redraw = useRef<() => void>(() => {});
  const [percent, setPercent] = useState(0);
  const [ready, setReady] = useState(false);
  const current = CLIPS[clip % CLIPS.length];

  useEffect(() => {
    const el = canvas.current!;
    const gl = el.getContext("webgl", { antialias: false, powerPreference: "low-power" });
    const program = gl?.createProgram();
    if (!gl || !program) return setPercent(100); // the poster stays visible
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return setPercent(100);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(program, "p");
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    const u = (name: string) => gl.getUniformLocation(program, name);
    const uRes = u("u_res"), uTime = u("u_time"), uT = u("u_t"), uScene = u("u_scene");
    const s = state.current;
    let frame = 0, previous = 0, lastDraw = 0, clock = 20, visible = true;

    const draw = () => {
      const scale = Math.min(devicePixelRatio, 2);
      const w = Math.round(el.clientWidth * scale), h = Math.round(el.clientHeight * scale);
      if (el.width !== w || el.height !== h) { el.width = w; el.height = h; }
      gl.viewport(0, 0, w, h);
      gl.uniform2f(uRes, w, h);
      gl.uniform1f(uTime, clock);
      gl.uniform1f(uT, s.t);
      gl.uniform1i(uScene, s.scene);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      const dt = Math.min(now - previous, 100);
      previous = now;
      if (!visible) return;
      if (s.t < 1) {
        s.t = Math.min(1, s.t + dt / RENDER_MS);
        setPercent(Math.round(s.t * 100));
      }
      if (now - lastDraw < 32) return; // 30 frames a second is plenty here
      clock += Math.min(now - lastDraw, 100) / 1000;
      lastDraw = now;
      draw();
    };
    redraw.current = () => {
      cancelAnimationFrame(frame);
      if (!s.still) { frame = requestAnimationFrame(loop); return; }
      s.t = 1;
      setPercent(100);
      draw();
    };
    const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    const size = new ResizeObserver(() => { if (s.still) draw(); });
    seen.observe(el);
    size.observe(el);
    redraw.current();
    setReady(true);
    return () => { cancelAnimationFrame(frame); seen.disconnect(); size.disconnect(); };
  }, []);

  useEffect(() => {
    Object.assign(state.current, { scene: current.scene, t: 0 });
    redraw.current();
  }, [current.scene]);
  useEffect(() => {
    state.current.still = paused;
    redraw.current();
  }, [paused]);

  return (
    <figure className="phone">
      <div className="relative h-full overflow-hidden rounded-[2.1rem] bg-coal">
        <img src={current.poster} alt="" className="absolute inset-0 size-full object-cover" />
        <canvas ref={canvas} aria-hidden className={`absolute inset-0 size-full ${ready ? "" : "opacity-0"}`} />
        <p className="absolute inset-x-0 top-[9%] text-center" aria-hidden>
          <span key={clip} className="pop inline-block rounded-lg bg-paper px-3 py-0.5 font-display text-2xl font-extrabold text-ink">{current.caption}</span>
        </p>
        <button type="button" onClick={onToggle} aria-label={paused ? "הפעלת האנימציה" : "עצירת האנימציה"}
          className="absolute end-3 top-3 grid size-11 place-items-center rounded-full bg-black/55 text-white hover:bg-black/80">
          {paused ? <Play size={18} fill="currentColor" /> : <Pause size={18} fill="currentColor" />}
        </button>
        <div className="absolute inset-x-3 bottom-3 rounded-2xl bg-black/75 p-3">
          <p className="flex items-end gap-2 text-[.9375rem] leading-snug">
            <span className="flex-1">{current.prompt}</span>
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-violet" aria-hidden><ArrowUp size={16} /></span>
          </p>
          <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-white/25" aria-hidden><div className="h-full bg-sky" style={{ width: `${percent}%` }} /></div>
          <figcaption className="mt-1.5 text-sm text-[#cfcdd9]">{percent < 100 ? "הסרטון נוצר" : "הסרטון מוכן"} (הדמיה)</figcaption>
        </div>
      </div>
    </figure>
  );
}
