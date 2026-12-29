// Varerne fra src/_data/varer.json og genkendelsen, som bygningen bruger. Selve reglerne ligger i src/assets/js/varer.js.
import fs from "node:fs";
import { lavGenkender } from "../src/assets/js/varer.js";
export const { varer, afdelinger } = JSON.parse(fs.readFileSync("src/_data/varer.json", "utf8"));
export const genkend = lavGenkender(varer);
