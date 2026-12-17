// One course in one language. Loaded on demand as its own chunk (and precached for offline use).
import type { Lesson, UnitFile, UnitMore } from "../schema";
import { collect } from "./collect";

export default collect(
  import.meta.glob<Lesson>("../../../content/courses/ds/lessons/*/ps.json", { eager: true, import: "default" }),
  import.meta.glob<UnitFile>("../../../content/courses/ds/units/*/ps.json", { eager: true, import: "default" }),
  import.meta.glob<UnitMore>("../../../content/courses/ds/units/*/more.json", { eager: true, import: "default" }),
  "ps",
);
