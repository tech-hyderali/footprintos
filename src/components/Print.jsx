import { useId } from "react";
import { CATEGORIES } from "../lib/scoring.js";

const SOLE = "M128 6C192 2 240 60 240 142 240 214 216 262 206 326 199 378 214 430 210 502 206 582 176 634 130 634 84 634 56 586 54 514 52 440 62 398 54 338 44 268 14 218 18 142 22 60 68 10 128 6Z";
const ZONE = 128;
// Left and right edge of the sole within each zone, so 50% is half of what you can see.
const EDGES = [[17, 240], [17, 240], [24, 234], [53, 212], [54, 211]];

const zig = (y, step, amp) => {
  let d = `M-10 ${y}`;
  for (let x = -10, i = 1; x < 270; i++) d += `L${(x += step)} ${y + (i % 2 ? amp : 0)}`;
  return d;
};
const TREAD = CATEGORIES.map((_, i) => {
  const top = i * ZONE;
  const [gap, step, amp, width] = [[24, 22, 14, 13], [21, 15, 10, 11], [15, 280, 0, 8], [21, 15, 10, 11], [24, 22, 14, 13]][i];
  const rows = [];
  for (let y = top - gap; y < top + ZONE + gap; y += gap) rows.push(zig(y, step, amp));
  return { d: rows.join(""), width };
});

/** A shoe print whose five tread zones are inked in proportion to five scores. */
export function Print({ scores }) {
  const id = useId();
  return (
    <svg className="print" viewBox="0 0 258 640" aria-hidden="true">
      <defs>
        <clipPath id={`${id}sole`}><path d={SOLE} /></clipPath>
        {CATEGORIES.map((c, i) => {
          const v = scores ? scores[c.key] ?? 0 : 100;
          const [l, r] = EDGES[i];
          return (
            <g key={c.key}>
              <clipPath id={`${id}z${i}`}><rect x="0" y={i * ZONE + 4} width="258" height={ZONE - 8} /></clipPath>
              <clipPath id={`${id}v${i}`}><rect className="ink" x={l} y={i * ZONE} width={((r - l) * v) / 100} height={ZONE} /></clipPath>
            </g>
          );
        })}
      </defs>
      <g clipPath={`url(#${id}sole)`} fill="none" stroke="currentColor">
        {TREAD.map((t, i) => (
          <g key={i} clipPath={`url(#${id}z${i})`} strokeWidth={t.width}>
            <path d={t.d} opacity=".13" />
            <path d={t.d} clipPath={`url(#${id}v${i})`} />
          </g>
        ))}
      </g>
      <path d={SOLE} fill="none" stroke="currentColor" strokeWidth="3" />
    </svg>
  );
}

export function Scorecard({ scores }) {
  return (
    <div className="scorecard">
      <Print scores={scores} />
      <ul>
        {CATEGORIES.map((c) => {
          const v = scores?.[c.key];
          return (
            <li key={c.key}>
              {scores && <b className={v == null ? "score none" : "score"}>{v ?? "Not measured"}</b>}
              <strong>{c.label}</strong>
              <span>{c.about}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
