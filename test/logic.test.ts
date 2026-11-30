import assert from "node:assert/strict";
import {test} from "node:test";
import {
    countWords, errorKey, flagged, markdownToParagraphs, parseCheck, plainToParagraphs, sharePercent, toRequestText, validate,
} from "../src/logic.ts";

const words = (n: number) => Array.from({length: n}, (_, i) => `word${i}`).join(" ");

test("countWords ignores punctuation-only tokens", () => {
    assert.equal(countWords(["One two -", "three."]), 3);
});

test("validate: empty, short, non-English, ok", () => {
    assert.equal(validate([]), "empty");
    assert.equal(validate([words(49)]), "tooShort");
    assert.equal(validate([words(50)]), null);
    assert.equal(validate(["这是一段中文文本。".repeat(30)]), "notEnglish");
});

test("markdownToParagraphs strips markup, code and attribute lines", () => {
    const md = "---\na: 1\n---\n# Title\n\nSome **bold** and [a link](https://x.y) here.\n{: id=\"1\"}\n\n```js\ncode\n```\n\n- item one\n\n![img](a.png)";
    assert.deepEqual(markdownToParagraphs(md), ["Title", "Some bold and a link here.", "item one"]);
});

test("plainToParagraphs gives one paragraph per line; request joins with newlines", () => {
    const p = plainToParagraphs("a  b\n\n c​ \n");
    assert.deepEqual(p, ["a b", "c"]);
    assert.equal(toRequestText(p), "a b\nc");
});

test("parseCheck and flagged read an ok answer", () => {
    const c = parseCheck({success: true, data: {status: "ok", verdict: "ai", ai_fraction: 0.62, words: 80, windows: [
        {verdict: "AI", score: 0.9, words: 40, paragraphs: [1]}, {verdict: "UNSURE", score: 0.5, words: 10, paragraphs: [1, 0]}, {verdict: "bad"}]}});
    assert.equal(c?.verdict, "AI");
    assert.equal(sharePercent(c!.aiFraction), "62%");
    assert.equal(c?.segments.length, 2);
    assert.deepEqual(flagged(c!.segments).map((f) => [f.index, f.segment.verdict]), [[0, "UNSURE"], [1, "AI"]]);
});

test("parseCheck rejects an answer without a result", () => {
    assert.equal(parseCheck({success: true}), null);
    assert.equal(parseCheck(null), null);
});

test("errorKey maps statuses", () => {
    assert.deepEqual([401, 402, 422, 429, 500].map(errorKey), ["err401", "err402", "err422", "err429", "errOther"]);
});
