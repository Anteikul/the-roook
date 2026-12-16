function center(square: string, flipped: boolean) {
  const x = (square.charCodeAt(0) - 97) * 100 + 50;
  const y = (8 - Number(square[1])) * 100 + 50;
  return flipped ? [800 - x, 800 - y] : [x, y];
}

// Board units are hundredths of a square. Finish along the knight's short leg.
export function arrowPath(
  from: string,
  to: string,
  flipped: boolean,
  offset = 0,
  inset = 24
) {
  const [x, y] = center(from, flipped);
  const [tx, ty] = center(to, flipped);
  const dx = tx - x,
    dy = ty - y;
  const length = Math.hypot(dx, dy);
  if (!length) return "";
  if (Math.abs(dx * dy) === 20000) {
    const sx = Math.sign(dx),
      sy = Math.sign(dy);
    if (Math.abs(dx) === 200) {
      return `M${x} ${y + sx * offset} H${tx - sy * offset} V${ty - sy * inset}`;
    }
    return `M${x - sy * offset} ${y} V${ty + sx * offset} H${tx - sx * inset}`;
  }
  const ux = dx / length,
    uy = dy / length;
  return `M${x - uy * offset} ${y + ux * offset} L${tx - ux * inset - uy * offset} ${ty - uy * inset + ux * offset}`;
}
