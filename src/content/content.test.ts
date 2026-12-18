import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { CourseSchema, LessonSchema, UnitFileSchema, CharactersSchema, LANGS } from "./schema";

// Content checks: every file matches its schema, and every lesson and unit exists in Persian and Pashto.
const root = join(__dirname, "../../content");
const read = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const courses = readdirSync(join(root, "courses"));

describe("characters.json", () => {
  it("matches the schema and has its images", () => {
    const c = CharactersSchema.parse(read(join(root, "characters.json")));
    for (const g of c.guides) expect(existsSync(join(__dirname, "../../public/img", g.image)), g.image).toBe(true);
  });
});

for (const course of courses) {
  describe(`course: ${course}`, () => {
    const meta = CourseSchema.parse(read(join(root, "courses", course, "course.json")));
    it("has a unique id for every unit and lesson", () => {
      const ids = meta.units.flatMap((u) => [u.id, ...u.lessons]);
      expect(new Set(ids).size).toBe(ids.length);
    });
    it("has exactly three lessons before every checkpoint (the children's alphabet: one letter per lesson)", () => {
      for (const unit of meta.units) {
        if (course === "abc") { expect(unit.lessons.length, unit.id).toBeGreaterThanOrEqual(5); expect(unit.lessons.length, unit.id).toBeLessThanOrEqual(6); }
        else expect(unit.lessons.length, unit.id).toBe(3);
      }
    });
    for (const unit of meta.units) {
      for (const lang of LANGS) {
        it(`${unit.id} review and exam (${lang})`, () => {
          UnitFileSchema.parse(read(join(root, "courses", course, "units", unit.id, `${lang}.json`)));
        });
        for (const lesson of unit.lessons) {
          it(`${lesson} (${lang})`, () => {
            const l = LessonSchema.parse(read(join(root, "courses", course, "lessons", lesson, `${lang}.json`)));
            expect(l.practice.length + (l.challenge ? 1 : 0), "a lesson needs at least one question").toBeGreaterThan(0);
          });
        }
      }
      it(`${unit.id} has the same number of questions in every language`, () => {
        const counts = LANGS.map((lang) => unit.lessons.map((id) => read(join(root, "courses", course, "lessons", id, `${lang}.json`)).practice.length).join(","));
        expect(new Set(counts).size).toBe(1);
      });
    }
    it("has no stray lesson folders", () => {
      const listed = new Set(meta.units.flatMap((u) => u.lessons));
      for (const dir of readdirSync(join(root, "courses", course, "lessons"))) expect(listed.has(dir), dir).toBe(true);
    });
  });
}
