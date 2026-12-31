import { useEffect, useRef } from "react";
import { hash, sky, threshold } from "../lib/dither.js";

const PX = 4, CW = 10, CH = 14, ROWS = 6;
// The same colours as styles.css. Not read from there, because this can run before the stylesheet loads.
const PAPER = "#f0efea", INK = "#1e1e1c", BLUE = [0x1f, 0x5f, 0xc4];
// Inline, so the canvases can never stretch the box they are measured from.
const BOX = { position: "relative", height: "clamp(190px, 27vw, 330px)", overflow: "hidden" };
const LAYER = { position: "absolute", top: 0, left: 0 };

/** A dithered sky whose lower edge breaks up into letters taken from `words`. */
export default function Sky({ words }) {
  const ref = useRef(null);
  const text = words.join(" ").toUpperCase();
  useEffect(() => {
    const [back, front] = ref.current.children;
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    let w = 0, h = 0, t = 0, timer = 0, visible = true, image;

    const paint = () => {
      if (!image) return;
      const px = image.data;
      for (let y = 0, i = 3; y < h; y++) for (let x = 0; x < w; x++, i += 4) px[i] = sky(x, y, h, t) > threshold(x, y) ? 255 : 0;
      back.getContext("2d").putImageData(image, 0, 0);
    };
    const letters = () => {
      const { clientWidth: W, clientHeight: H } = ref.current, dpr = Math.min(2, devicePixelRatio || 1);
      front.width = W * dpr; front.height = H * dpr;
      const c = front.getContext("2d");
      c.scale(dpr, dpr);
      c.font = '500 11px "Geist Mono Variable", monospace';
      c.textAlign = "center"; c.textBaseline = "middle";
      for (let row = 0; row < ROWS; row++) for (let col = 0; col * CW < W; col++) {
        const x = col * CW, y = H - (ROWS - row) * CH;
        // Clear in runs of a few cells, so the edge breaks into blocks, not noise.
        const cleared = hash(Math.floor(col / 3), row * 7 + 1) * 0.6 + hash(col, row + 90) * 0.4 < (row + 0.6) / (ROWS - 0.6);
        const chip = !cleared && hash(col, row + 40) < 0.5;
        if (cleared || chip) { c.fillStyle = cleared ? PAPER : INK; c.fillRect(x, y, CW, CH); }
        const letter = text[(col + row * 37) % text.length];
        if (chip || (cleared && hash(col, row + 60) < 0.62 - row * 0.1)) { c.fillStyle = cleared ? INK : PAPER; c.fillText(letter, x + CW / 2, y + CH / 2 + 1); }
      }
    };
    const size = () => {
      if (!ref.current?.clientWidth || !ref.current.clientHeight) return;
      w = Math.ceil(ref.current.clientWidth / PX); h = Math.ceil(ref.current.clientHeight / PX);
      back.width = w; back.height = h;
      back.style.width = `${w * PX}px`; back.style.height = `${h * PX}px`;
      image = new ImageData(w, h);
      for (let i = 0; i < image.data.length; i += 4) image.data.set([...BLUE, 0], i);
      paint(); letters();
    };
    const run = () => {
      clearInterval(timer);
      if (visible && !document.hidden && !calm.matches) timer = setInterval(() => { t += 0.5; paint(); }, 125);
    };
    const resize = new ResizeObserver(size), seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); });
    resize.observe(ref.current); seen.observe(ref.current);
    document.addEventListener("visibilitychange", run); calm.addEventListener("change", run);
    document.fonts?.ready.then(() => ref.current && letters());
    return () => { clearInterval(timer); resize.disconnect(); seen.disconnect(); document.removeEventListener("visibilitychange", run); calm.removeEventListener("change", run); };
  }, [text]);
  return <div className="sky" style={BOX} ref={ref} aria-hidden="true"><canvas style={LAYER} /><canvas style={{ ...LAYER, width: "100%", height: "100%" }} /></div>;
}
