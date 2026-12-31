// 5x7 digits, one string per row.
const FONT = {
  0: "01110 10001 10011 10101 11001 10001 01110", 1: "00100 01100 00100 00100 00100 00100 01110",
  2: "01110 10001 00001 00110 01000 10000 11111", 3: "01110 10001 00001 00110 00001 10001 01110",
  4: "00010 00110 01010 10010 11111 00010 00010", 5: "11111 10000 11110 00001 00001 10001 01110",
  6: "00110 01000 10000 11110 10001 10001 01110", 7: "11111 00001 00010 00100 01000 01000 01000",
  8: "01110 10001 10001 01110 10001 10001 01110", 9: "01110 10001 10001 01111 00001 00010 01100",
};

export function PixelNumber({ value }) {
  const digits = String(value);
  return (
    <svg className="number" viewBox={`0 0 ${digits.length * 6 - 1} 7`} style={{ width: `${digits.length * 1.5}em` }} role="img" aria-label={`Score ${value} out of 100`} shapeRendering="crispEdges">
      {[...digits].flatMap((d, i) => FONT[d].split(" ").flatMap((row, y) => [...row].map((on, x) => on === "1" && <rect key={`${i}${x}${y}`} x={i * 6 + x} y={y} width="1" height="1" />)))}
    </svg>
  );
}

const CELLS = 20;
export const Meter = ({ value, column }) => (
  <span className={column ? "meter column" : "meter"} aria-hidden="true">
    {Array.from({ length: CELLS }, (_, i) => <i key={i} className={i < Math.round(((value ?? 0) / 100) * CELLS) ? "on" : ""} />)}
  </span>
);

export const Delta = ({ value }) =>
  value == null ? null : <span className={value > 0 ? "delta up" : "delta"}>{value > 0 ? `+${value}` : value < 0 ? `−${-value}` : "no change"}</span>;
