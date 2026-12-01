import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const folder = path.join(root, "src/content/mandarin");
const read = name => JSON.parse(fs.readFileSync(path.join(folder, name), "utf8"));
const vocabulary = read("vocabulary.json");
const units = read("units.json");
const grammar = read("grammar.json");
const dialogues = read("dialogues.json");
const pronunciation = read("pronunciation.json");
const metadata = read("metadata.json");
const source = read("sources/hsk30-words-1.json");
const download = JSON.parse(fs.readFileSync(path.join(root, "public/data/hsk1-3.0-indonesia.json"), "utf8"));

function required(value, label) {
  assert.equal(typeof value, "string", `${label} must be text`);
  assert.ok(value.trim(), `${label} must not be blank`);
  assert.ok(!/TODO|PLACEHOLDER|\uFFFD/i.test(value), `${label} contains placeholder or invalid Unicode`);
}
function unique(items, name) {
  assert.equal(new Set(items.map(item => item.id)).size, items.length, `${name} IDs must be unique`);
  items.forEach(item => required(item.id, `${name}.id`));
}
function example(item, label) {
  for (const key of ["hanzi", "pinyin", "meaning"]) required(item[key], `${label}.${key}`);
  assert.match(item.hanzi, /\p{Script=Han}/u, `${label} must contain Hanzi`);
  assert.doesNotMatch(item.pinyin, /\p{Script=Han}/u, `${label}.pinyin contains Hanzi`);
}

assert.equal(source.count, 300, "Source must be HSK 3.0 exam-outline level 1 (300 entries)");
assert.equal(source.items.length, source.count);
assert.equal(vocabulary.length, source.count, "Vocabulary must cover all source entries");
assert.equal(units.length, 20);
assert.ok(grammar.length >= 20);
assert.ok(dialogues.length >= 12);
assert.ok(pronunciation.length >= 5);
for (const [name, data] of Object.entries({ vocabulary, units, grammar, dialogues, pronunciation })) unique(data, name);
assert.equal(new Set(vocabulary.map(word => word.hanzi)).size, 300, "Display Hanzi must be unique at this level");
const unitIds = new Set(units.map(unit => unit.id));
const sourceIds = new Set(source.items.map(item => item.id));
assert.equal(new Set(vocabulary.map(word => word.sourceId)).size, sourceIds.size);
for (const unit of units) {
  for (const key of ["title", "description", "icon"]) required(unit[key], `${unit.id}.${key}`);
  assert.ok(vocabulary.some(word => word.unitId === unit.id), `${unit.id} has no vocabulary`);
  assert.ok(dialogues.some(dialogue => dialogue.unitId === unit.id), `${unit.id} has no dialogue`);
}
for (const word of vocabulary) {
  example(word, word.id);
  assert.ok(sourceIds.has(word.sourceId), `${word.id} sourceId is unknown`);
  const original = source.items.find(item => item.id === word.sourceId);
  assert.equal(word.sourceWord, original.word, `${word.id} source word mismatch`);
  assert.equal(word.hanzi, original.word.replace(/\d+$/, ""), `${word.id} display normalization mismatch`);
  assert.ok(unitIds.has(word.unitId), `${word.id} unit is unknown`);
  example(word.example, `${word.id}.example`);
  assert.ok(word.example.hanzi.includes(word.hanzi), `${word.id} example must demonstrate target word`);
}
for (const entry of grammar) {
  for (const key of ["title", "pattern", "explanation"]) required(entry[key], `${entry.id}.${key}`);
  assert.ok(entry.examples.length >= 2, `${entry.id} needs at least two examples`);
  entry.examples.forEach((item, i) => example(item, `${entry.id}.examples[${i}]`));
}
for (const dialogue of dialogues) {
  required(dialogue.title, `${dialogue.id}.title`);
  assert.ok(unitIds.has(dialogue.unitId), `${dialogue.id} unit is unknown`);
  assert.ok(dialogue.lines.length >= 4, `${dialogue.id} needs at least four turns`);
  assert.ok(new Set(dialogue.lines.map(line => line.speaker)).size >= 2);
  dialogue.lines.forEach((line, i) => { required(line.speaker, `${dialogue.id}.speaker`); example(line, `${dialogue.id}.lines[${i}]`); });
}
for (const lesson of pronunciation) {
  required(lesson.title, `${lesson.id}.title`);
  required(lesson.description, `${lesson.id}.description`);
  lesson.examples.forEach((item, i) => example(item, `${lesson.id}.examples[${i}]`));
}
assert.equal(metadata.source.sha256, createHash("sha256").update(fs.readFileSync(path.join(folder, "sources/hsk30-words-1.json"))).digest("hex"), "Source snapshot integrity changed");
assert.equal(metadata.vocabularyCount, vocabulary.length);
for (const [key, data] of Object.entries({ vocabulary, units, grammar, dialogues, pronunciation })) assert.deepEqual(download[key], data, `Download ${key} is stale`);
assert.match(download.license, /CC BY-SA 4.0/);
assert.ok(fs.existsSync(path.join(folder, "sources/LICENSE")));
assert.ok(fs.existsSync(path.join(folder, "sources/NOTICE.md")));

console.log(`PASS: ${vocabulary.length}/${source.count} source words; ${units.length} units; ${grammar.length} grammar patterns; ${dialogues.length} dialogues (${dialogues.reduce((sum, dialogue) => sum + dialogue.lines.length, 0)} turns); ${pronunciation.length} pronunciation lessons.`);
console.log(`PASS: ${vocabulary.length} original vocabulary examples, ${grammar.reduce((sum, entry) => sum + entry.examples.length, 0)} grammar examples, IDs, required fields, source coverage, target-word examples, unit references, snapshot hash, and downloadable data parity.`);
