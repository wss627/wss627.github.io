const VIEW_W = 1200;
const VIEW_H = 560;
const LON_MIN = -170;
const LON_SPAN = 350;
const LAT_MAX = 78;
const LAT_SPAN = 136;

function project(lon, lat) {
  const x = ((lon - LON_MIN) / LON_SPAN) * VIEW_W;
  const y = ((LAT_MAX - lat) / LAT_SPAN) * VIEW_H;
  return [Number(x.toFixed(1)), Number(y.toFixed(1))];
}

function toPath(coords) {
  return (
    coords
      .map(([lon, lat], idx) => {
        const [x, y] = project(lon, lat);
        return `${idx === 0 ? "M" : "L"}${x} ${y}`;
      })
      .join(" ") + " Z"
  );
}

// Simplified Natural-Earth-style continent & major island outlines ([lon, lat])
const LANDMASSES = [
  // North America
  [
    [-166, 65], [-162, 70], [-148, 70], [-136, 69], [-124, 70], [-110, 68],
    [-95, 69], [-82, 65], [-78, 62], [-64, 60], [-56, 52], [-60, 46],
    [-67, 45], [-71, 41], [-76, 35], [-81, 30], [-81, 25], [-83, 29],
    [-90, 29], [-97, 26], [-96, 19], [-87, 21], [-83, 15], [-78, 8],
    [-82, 9], [-88, 13], [-94, 16], [-105, 20], [-110, 24], [-114, 31],
    [-118, 34], [-124, 40], [-125, 49], [-134, 57], [-148, 61], [-160, 56],
    [-165, 60],
  ],
  // Greenland
  [
    [-52, 60], [-42, 60], [-34, 66], [-22, 71], [-18, 77], [-34, 78],
    [-54, 77], [-66, 76], [-56, 70], [-53, 64],
  ],
  // Cuba / Caribbean hint
  [[-84, 22], [-75, 20], [-76, 22], [-82, 23]],
  // South America
  [
    [-78, 9], [-72, 12], [-62, 10], [-50, 1], [-35, -6], [-38, -14],
    [-41, -22], [-48, -26], [-54, -34], [-63, -41], [-66, -47], [-68, -54],
    [-73, -53], [-75, -45], [-72, -35], [-71, -18], [-81, -5], [-79, 2],
  ],
  // Iceland
  [[-24, 65], [-19, 66], [-14, 65], [-16, 63.5], [-22, 63.5]],
  // Ireland
  [[-10.2, 54.4], [-7.5, 55.2], [-5.8, 54.8], [-6.1, 52.2], [-9.8, 51.6], [-10.0, 53.5]],
  // Great Britain
  [[-5.5, 58.5], [-2.0, 57.7], [1.6, 52.5], [1.2, 51.1], [-5.4, 50.1], [-4.5, 53.4], [-5.2, 55.6]],
  // Europe + Asia (Eurasia)
  [
    [-9, 37], [-9, 43], [-2, 43], [-4, 48], [2, 51], [8, 54], [10, 57],
    [5, 61], [14, 68], [28, 71], [42, 68], [58, 69], [72, 72], [90, 74],
    [112, 73], [136, 71], [162, 69], [176, 66], [168, 61], [160, 55],
    [156, 51], [142, 54], [140, 47], [132, 43], [129, 35], [126, 38],
    [122, 40], [118, 38], [122, 31], [120, 24], [114, 22], [108, 21],
    [109, 12], [104, 10], [101, 13], [103, 2], [99, 8], [95, 16],
    [89, 22], [80, 13], [77, 8], [72, 21], [66, 25], [56, 26],
    [59, 22], [53, 16], [44, 13], [39, 21], [35, 29], [36, 36],
    [27, 37], [26, 41], [23, 38], [19, 40], [13, 45], [16, 40],
    [12, 42], [8, 44], [3, 42], [-5, 36],
  ],
  // Africa
  [
    [-6, 35], [10, 37], [12, 33], [24, 32], [32, 31], [38, 21],
    [43, 12], [51, 11], [45, 2], [40, -10], [35, -24], [28, -33],
    [18, -34], [14, -22], [12, -6], [9, 4], [2, 6], [-8, 5],
    [-16, 12], [-17, 15], [-16, 22], [-10, 30],
  ],
  // Madagascar
  [[49, -12], [50, -16], [47, -25], [44, -24], [45, -17]],
  // Sri Lanka
  [[80, 9.6], [81.8, 7.6], [80.6, 6], [79.8, 7.8]],
  // Taiwan
  [[121.5, 25.3], [122.0, 24.4], [121.3, 22.8], [120.8, 21.9], [120.1, 23.0], [120.7, 24.6]],
  // Japan (Honshu + Hokkaido simplified)
  [[141, 45], [145, 43.5], [141, 41.5], [140, 43]],
  [[140.5, 41], [141.5, 38], [140, 35.5], [136, 34], [131, 34], [133, 35.5], [137, 37], [140, 39.5]],
  // Philippines
  [[120.5, 18.4], [122.5, 16.5], [124, 13], [126, 7.5], [123, 6.5], [121, 13.5], [119.8, 16]],
  // Sumatra
  [[95.5, 5.5], [100, 3], [105.5, -5.5], [103.5, -5], [98, 1]],
  // Java
  [[106, -6.2], [114, -8], [113.5, -8.7], [105.8, -7]],
  // Borneo
  [[115, 6.5], [118.5, 5], [118, 1], [116, -3.5], [110, -2.5], [109.5, 1.5], [114, 4.5]],
  // New Guinea
  [[132, -2], [141, -3], [150, -10], [147, -9.5], [138, -7.5], [132, -3.5]],
  // Australia
  [
    [114, -22], [122, -18], [130, -12], [136, -12], [142, -11], [146, -18],
    [153, -28], [150, -37], [141, -38], [135, -34], [128, -32], [115, -34],
    [113, -26],
  ],
  // Tasmania
  [[145, -41], [148, -41], [147, -43.5], [145.5, -43]],
  // New Zealand
  [[173, -35], [178, -38], [175, -41.5], [174, -39]],
  [[172, -41.5], [174, -42.5], [169, -46.5], [167, -45.5], [170, -43]],
];

const [irelandX, irelandY] = project(-6.26, 53.35);
const [taiwanX, taiwanY] = project(121.56, 25.03);
const arcCtrlX = Number(((irelandX + taiwanX) / 2).toFixed(1));
const arcCtrlY = Number((Math.min(irelandY, taiwanY) - 46).toFixed(1));

export default function AboutWorldMap() {
  return (
    <div className="about-world-map" aria-hidden="true">
      <svg
        className="about-world-map-svg"
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <g className="about-world-map-land">
          {LANDMASSES.map((coords, index) => (
            <path key={index} d={toPath(coords)} />
          ))}
        </g>

        <path
          className="about-world-map-route"
          d={`M ${irelandX} ${irelandY} Q ${arcCtrlX} ${arcCtrlY} ${taiwanX} ${taiwanY}`}
        />

        <g className="about-map-pin is-ireland" transform={`translate(${irelandX}, ${irelandY})`}>
          <circle className="about-map-pin-ring" r="4" />
          <circle className="about-map-pin-ring is-delayed" r="4" />
          <circle className="about-map-pin-core" r="3.2" />
        </g>

        <g className="about-map-pin is-taiwan" transform={`translate(${taiwanX}, ${taiwanY})`}>
          <circle className="about-map-pin-ring" r="4" />
          <circle className="about-map-pin-ring is-delayed" r="4" />
          <circle className="about-map-pin-core" r="3.2" />
        </g>
      </svg>
    </div>
  );
}
