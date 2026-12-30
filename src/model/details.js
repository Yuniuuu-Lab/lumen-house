export function details(k) {
  const { box: B, ell: E, cyl: C, ring: R, rod, shadow: S, at, glow } = k;
  function plant(x, y, z, size, pot = 'porcelain', tall = true) {
    at(x, y, z, 0, () => {
      const r = size * 0.215,
        h = size * 0.37;
      S(0, 0, 3.9 * r, 3.5 * r);
      C(pot, 0, h / 2, 0, r * 0.72, h, r);
      R(pot, 0, h - 0.017, 0, r, 0.013);
      C('soil', 0, h - 0.02, 0, r * 0.92, 0.018);
      for (let i = 0; i < (tall ? 13 : 8); i++) {
        const theta = i * 2.3999;
        const radius = size * (0.19 + 0.14 * Math.sin(i * 5));
        const u = radius * Math.cos(theta),
          v = radius * Math.sin(theta);
        const elevation = h + size * ((tall ? 0.54 : 0.08) + 0.07 * (i % 5));
        rod('leaf', [0, h - 0.026, 0], [u, elevation, v], size * 0.009);
        E(
          ['leaf', 'herb', 'pear', 'leaf'][i % 4],
          u,
          elevation,
          v,
          size * 0.095,
          size * 0.039,
          size * 0.18,
          Math.PI / 2 - theta,
          0.3 * Math.cos(theta) - 0.5,
          0.2,
          7,
        );
      }
    });
  }
  function vase(x, y, z, size, color = 'clay') {
    E(color, x, y + size * 0.32, z, size * 0.25, size * 0.34, size * 0.25, 0, 0, 0, 16);
    C(color, x, y + 0.63 * size, z, 0.12 * size, 0.22 * size, 0.115 * size);
    C('nightOak', x, y + size * 0.746, z, 0.09 * size, 0.003);
  }
  function books(x, y, z, a = 0.12) {
    at(x, y, z, a, () => {
      B('teal', 0, 0.023, 0, 0.21, 0.046, 0.272);
      B('printed', 0, 0.052, 0, 0.204, 0.016, 0.266);
      B('terra', -0.016, 0.082, -0.006, 0.204, 0.042, 0.244, 0, 0.11);
      B('printed', -0.016, 0.112, -0.006, 0.202, 0.018, 0.241, 0, 0.11);
    });
  }
  function mat(x, z, w, d, rotation = 0) {
    at(x, 0, z, rotation, () => {
      B('cord', 0, 0.013, 0, w, 0.021, d, 0.01);
      B('rug', 0, 0.026, 0, w - 0.031, 0.016, d - 0.031, 0.007);
      for (let s of [-1, 1]) {
        B('flax', 0, 0.036, s * (d / 2 - 0.108), w - 0.216, 0.003, 0.013);
        B('flax', s * (w / 2 - 0.108), 0.036, 0, 0.013, 0.003, d - 0.216);
        for (let j = 0; j < 6; j++)
          B(
            j % 2 ? 'linen' : 'flax',
            s * (w / 2 - 0.127 - j * 0.028),
            0.036,
            0,
            0.013,
            0.003,
            d - 0.216,
          );
      }
    });
  }
  function cup(x, y, z) {
    C('porcelain', x, y + 0.047, z, 0.043, 0.094, 0.054, 16);
    C('coffee', x, y + 0.095, z, 0.045, 0.004);
    E('porcelain', x + 0.058, y + 0.046, z, 0.026, 0.032, 0.009);
  }
  function chair(x, z, yaw, cloth = 'linen', scale = 1) {
    at(x, 0, z, yaw, () => {
      S(0, 0, 1.02 * scale, 0.98 * scale);
      for (const i of [-1, 1])
        for (const j of [-1, 1]) {
          rod(
            'walnut',
            [i * 0.224 * scale, 0.008, j * 0.21 * scale],
            [i * 0.163 * scale, 0.425, j * 0.167 * scale],
            0.024,
          );
        }
      B('ash', 0, 0.387, 0, 0.49 * scale, 0.059, 0.47 * scale, 0.029);
      B(cloth, 0, 0.444, 0, 0.514 * scale, 0.094, 0.504 * scale, 0.046);
      B(cloth, 0, 0.634, -0.219 * scale, 0.525 * scale, 0.383, 0.094, 0.046, 0, -0.1);
      for (const side of [-1, 1])
        B(
          cloth,
          0.228 * side * scale,
          0.564,
          -0.121 * scale,
          0.082,
          0.24,
          0.254 * scale,
          0.04,
          -side * 0.31,
        );
    });
  }
  function frame(x, y, z, w, h, angle, shade = 'teal') {
    at(x, y, z, angle, () => {
      B('walnut', 0, 0, 0, w, h, 0.043);
      B('printed', 0, 0, 0.023, w - 0.043, h - 0.04, 0.016);
      E(shade, -0.071 * w, -0.082 * h, 0.038, w * 0.283, h * 0.311, 0.008, 0, 0, 0.38, 19);
      E('amber', 0.191 * w, 0.18 * h, 0.048, 0.104 * w, 0.104 * w, 0.006, 0, 0, 0, 19);
      B('plum', 0.16 * w, -0.21 * h, 0.058, 0.048 * w, 0.22 * h, 0.004);
    });
  }
  function lamp(id, x, y, z, large = false) {
    const size = large ? 1.4 : 1,
      h = large ? 0.877 : 0.31;
    C('brass', x, y + 0.033, z, 0.126 * size, 0.046);
    C('nightOak', x, y + 0.063, z, 0.103 * size, 0.068, 0.074 * size);
    C('brass', x, y + h / 2, z, 0.017 * size, h);
    const light = glow(id, x, y + 0.03, z, large ? 2.3 : 1.3, large ? 2.3 : 1.3);
    C(light, x, y + h + 0.1, z, 0.19 * size, 0.21 * size, 0.132 * size, 24);
    R('brass', x, y + h + 0.21 * size, z, 0.129 * size, 0.009);
  }
  return { plant, vase, chair, books, mat, cup, frame, lamp };
}
