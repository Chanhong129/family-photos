import { writeFileSync } from "node:fs";
import { encodePng } from "./png.mjs";

function icon(size) {
  return (x, y) => {
    const px = x / (size - 1);
    const py = y / (size - 1);
    let r = 196, g = 81, b = 58;
    const margin = 0.2;
    const inCard = px > margin && px < 1 - margin && py > 0.16 && py < 0.84;
    if (inCard) {
      r = 250; g = 244; b = 236;
      const peak = 0.46 + Math.abs(px - 0.48) * 0.55;
      if (py > peak && py < 0.72) {
        r = 196; g = 122; b = 98;
      }
      const dx = px - 0.64;
      const dy = py - 0.36;
      if (dx * dx + dy * dy < 0.012) {
        r = 232; g = 168; b = 90;
      }
    }
    return [r, g, b, 255];
  };
}

for (const size of [32, 192, 512]) {
  const name = size === 32 ? "src/BabyAlbum/wwwroot/favicon.png" : `src/BabyAlbum/wwwroot/icon-${size}.png`;
  writeFileSync(name, encodePng(size, size, icon(size)));
  console.log(name);
}
