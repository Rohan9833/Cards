// "1.2.10" vs "1.2.9" -> 1 / 0 / -1. Missing or malformed parts count as 0.
const parse = (v) => String(v || "0.0.0").split(".").map((n) => parseInt(n, 10) || 0);

exports.compare = (a, b) => {
  const x = parse(a), y = parse(b);
  for (let i = 0; i < 3; i++) {
    if ((x[i] || 0) > (y[i] || 0)) return 1;
    if ((x[i] || 0) < (y[i] || 0)) return -1;
  }
  return 0;
};
