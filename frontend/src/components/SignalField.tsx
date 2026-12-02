import { useEffect, useRef, useState } from "react";

// A slow, domain-warped noise field drawn with plain WebGL 1. It is decoration
// only: it never reads application data, renders at reduced resolution, stops
// while the tab is hidden, and draws one still frame when reduced motion is set.
const vertex = `attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }`;

const fragment = `
precision mediump float;
uniform vec2 u_res;
uniform float u_time;
uniform vec2 u_pointer;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = m * p; a *= 0.5; }
  return v;
}
void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
  float t = u_time * 0.035;
  vec2 q = vec2(fbm(p * 1.4 + t), fbm(p * 1.4 - t + 3.1));
  vec2 r = vec2(fbm(p * 1.8 + 2.0 * q + vec2(1.7, 9.2) + 1.3 * t),
                fbm(p * 1.8 + 2.0 * q + vec2(8.3, 2.8) - t));
  float f = fbm(p * 1.6 + 2.2 * r);

  vec3 base = vec3(0.016, 0.047, 0.038);
  vec3 deep = vec3(0.040, 0.205, 0.160);
  vec3 glow = vec3(0.200, 0.700, 0.510);
  vec3 warm = vec3(0.900, 0.610, 0.310);

  vec3 col = mix(base, deep, smoothstep(0.2, 0.8, f));
  col = mix(col, glow, smoothstep(0.55, 1.0, f * f + 0.4 * r.x) * 0.62);
  col += warm * pow(smoothstep(0.58, 1.0, r.y), 3.0) * 0.14;

  // Brighter towards the upper right, where the form sits; darker under the copy.
  float light = smoothstep(1.5, 0.0, length(p - vec2(0.55, 0.25)));
  float vignette = smoothstep(1.35, 0.1, length(p * vec2(0.85, 1.15)));
  col *= 0.42 + 0.38 * vignette + 0.35 * light;

  vec2 m = (u_pointer - 0.5 * u_res) / u_res.y;
  col += glow * 0.07 * exp(-5.0 * length(p - m));

  col += (hash(gl_FragCoord.xy + fract(u_time)) - 0.5) * 0.016;
  gl_FragColor = vec4(col, 1.0);
}`;

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
}

export function SignalField() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (typeof ResizeObserver === "undefined" || typeof window.matchMedia !== "function") {
      setFallback(true);
      return;
    }
    let gl: WebGLRenderingContext | null = null;
    try {
      gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
    } catch {
      gl = null;
    }
    if (!gl) {
      setFallback(true);
      return;
    }
    const vs = compile(gl, gl.VERTEX_SHADER, vertex);
    const fs = compile(gl, gl.FRAGMENT_SHADER, fragment);
    const program = gl.createProgram();
    if (!vs || !fs || !program) {
      setFallback(true);
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      setFallback(true);
      return;
    }
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "p");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    const uRes = gl.getUniformLocation(program, "u_res");
    const uTime = gl.getUniformLocation(program, "u_time");
    const uPointer = gl.getUniformLocation(program, "u_pointer");

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const scale = 0.5;
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    let frame = 0;
    let lost = false;
    const start = performance.now() - 14000;

    function resize() {
      const rect = canvas!.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2) * scale;
      canvas!.width = Math.max(1, Math.round(rect.width * ratio));
      canvas!.height = Math.max(1, Math.round(rect.height * ratio));
      gl!.viewport(0, 0, canvas!.width, canvas!.height);
      if (!pointer.tx) {
        pointer.x = pointer.tx = canvas!.width * 0.72;
        pointer.y = pointer.ty = canvas!.height * 0.55;
      }
    }
    function draw(now: number) {
      if (lost) return;
      pointer.x += (pointer.tx - pointer.x) * 0.04;
      pointer.y += (pointer.ty - pointer.y) * 0.04;
      gl!.uniform2f(uRes, canvas!.width, canvas!.height);
      gl!.uniform1f(uTime, (now - start) / 1000);
      gl!.uniform2f(uPointer, pointer.x, pointer.y);
      gl!.drawArrays(gl!.TRIANGLES, 0, 3);
    }
    function loop(now: number) {
      draw(now);
      frame = requestAnimationFrame(loop);
    }
    function run() {
      cancelAnimationFrame(frame);
      if (reduced.matches || document.hidden) draw(performance.now());
      else frame = requestAnimationFrame(loop);
    }
    function move(event: PointerEvent) {
      const rect = canvas!.getBoundingClientRect();
      const ratio = canvas!.width / Math.max(rect.width, 1);
      pointer.tx = (event.clientX - rect.left) * ratio;
      pointer.ty = (rect.bottom - event.clientY) * ratio;
    }
    function onLost(event: Event) {
      event.preventDefault();
      lost = true;
      cancelAnimationFrame(frame);
      setFallback(true);
    }

    resize();
    run();
    const observer = new ResizeObserver(() => { resize(); if (reduced.matches) draw(performance.now()); });
    observer.observe(canvas);
    document.addEventListener("visibilitychange", run);
    reduced.addEventListener("change", run);
    window.addEventListener("pointermove", move, { passive: true });
    canvas.addEventListener("webglcontextlost", onLost);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("visibilitychange", run);
      reduced.removeEventListener("change", run);
      window.removeEventListener("pointermove", move);
      canvas.removeEventListener("webglcontextlost", onLost);
      // Free GPU objects but keep the context: React may run this effect
      // again on the same canvas, and a lost context cannot be reused.
      gl!.deleteBuffer(buffer);
      gl!.deleteProgram(program);
      gl!.deleteShader(vs);
      gl!.deleteShader(fs);
    };
  }, []);

  return (
    <div className={`signal-field${fallback ? " is-fallback" : ""}`} aria-hidden="true">
      {!fallback && <canvas ref={canvasRef} />}
    </div>
  );
}
