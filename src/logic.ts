// Pure helpers: text preparation, validation and response parsing. No SiYuan imports, so they run under node --test.

export const MIN_WORDS = 50;

export type Verdict = "AI" | "HUMAN" | "UNSURE";

export interface Segment {
    paragraphs: number[];
    words: number;
    score: number | null;
    verdict: Verdict;
}

export interface Check {
    status: string;
    verdict: Verdict | null;
    aiFraction: number;
    words: number;
    segments: Segment[];
}

const VERDICTS: Verdict[] = ["AI", "HUMAN", "UNSURE"];

const toVerdict = (v: unknown): Verdict | null => {
    const up = (typeof v === "string" ? v.toUpperCase() : "") as Verdict;
    return VERDICTS.includes(up) ? up : null;
};

/** Words are whitespace-separated tokens that contain a letter or a digit. */
export function countWords(paragraphs: string[]): number {
    return paragraphs.join(" ").split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

/** True when more than a third of the letters are not Latin, i.e. the text is clearly not English. */
export function looksNonEnglish(paragraphs: string[]): boolean {
    const text = paragraphs.join(" ");
    const letters = (text.match(/\p{L}/gu) || []).length;
    const latin = (text.match(/\p{Script=Latin}/gu) || []).length;
    return letters > 0 && (letters - latin) / letters > 1 / 3;
}

const clean = (s: string) => s.replace(/[​﻿]/g, "").replace(/\s+/g, " ").trim();

/** Plain text (a selection or block text): one paragraph per line. */
export function plainToParagraphs(text: string): string[] {
    return text.split(/\r?\n/).map(clean).filter(Boolean);
}

/**
 * Markdown exported by SiYuan to paragraphs: one per blank-line block, markup removed.
 * shortcut: regex stripping, not a full Markdown parser; tables and nested HTML may leave stray characters.
 */
export function markdownToParagraphs(md: string): string[] {
    const body = md
        .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, "") // front matter
        .replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1[ \t]*$/gm, "") // fenced code
        .replace(/^\{:[^}\n]*\}[ \t]*$/gm, "") // SiYuan attribute lines
        .replace(/!\[[^\]]*\]\([^)]*\)/g, "") // images
        .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1") // links keep their text
        .replace(/<[^>\n]+>/g, "") // inline HTML
        .replace(/^[ \t]*(?:#{1,6}[ \t]+|>[ \t]?|[-*+][ \t]+(?:\[[ xX]\][ \t]+)?|\d+[.)][ \t]+)/gm, "") // block markers
        .replace(/^[ \t]*([-*_]){3,}[ \t]*$/gm, "") // rules
        .replace(/(\*\*|__|~~|==|\*|`)/g, "") // emphasis and inline code marks
        .replace(/\\([\\`*_{}[\]()#+\-.!])/g, "$1"); // escapes
    return body.split(/\r?\n\s*\r?\n/).map(clean).filter(Boolean);
}

export type Problem = "empty" | "tooShort" | "notEnglish";

/** Client-side checks that run before any request is made. */
export function validate(paragraphs: string[]): Problem | null {
    if (paragraphs.length === 0) return "empty";
    if (looksNonEnglish(paragraphs)) return "notEnglish";
    if (countWords(paragraphs) < MIN_WORDS) return "tooShort";
    return null;
}

/** The detector reads one paragraph per line, and its segment indexes count those lines. */
export const toRequestText = (paragraphs: string[]): string => paragraphs.join("\n");

/** Reads the API answer ({success, data: {...}}) and returns null when it has no result. */
export function parseCheck(body: unknown): Check | null {
    const data = (body as { data?: Record<string, unknown> } | null)?.data;
    if (!data || typeof data !== "object" || typeof data.status !== "string") return null;

    const segments: Segment[] = [];
    if (Array.isArray(data.windows)) {
        for (const w of data.windows as Record<string, unknown>[]) {
            const verdict = toVerdict(w?.verdict);
            if (!verdict) continue;
            segments.push({
                paragraphs: Array.isArray(w.paragraphs) ? w.paragraphs.map(Number).filter(Number.isInteger) : [],
                words: Math.max(0, Math.round(Number(w.words) || 0)),
                score: typeof w.score === "number" && Number.isFinite(w.score) ? Math.min(1, Math.max(0, w.score)) : null,
                verdict,
            });
        }
    }

    return {
        status: data.status,
        verdict: toVerdict(data.verdict),
        aiFraction: Math.min(1, Math.max(0, Number(data.ai_fraction) || 0)),
        words: Math.max(0, Math.round(Number(data.words) || 0)),
        segments,
    };
}

/** Paragraph indexes covered by a flagged segment (AI or unsure), each with its strongest segment, in document order. */
export function flagged(segments: Segment[]): { index: number; segment: Segment }[] {
    const rank = { HUMAN: 0, UNSURE: 1, AI: 2 } as const;
    const best = new Map<number, Segment>();
    for (const s of segments) {
        if (s.verdict === "HUMAN") continue;
        for (const i of s.paragraphs) {
            const cur = best.get(i);
            if (!cur || rank[s.verdict] > rank[cur.verdict]) best.set(i, s);
        }
    }
    return [...best.entries()].sort((a, b) => a[0] - b[0]).map(([index, segment]) => ({ index, segment }));
}

/** Maps an HTTP status to an i18n key. */
export function errorKey(status: number): string {
    const keys: Record<number, string> = {401: "err401", 402: "err402", 422: "err422", 429: "err429", 503: "err503"};
    return keys[status] ?? "errOther";
}

/** Maps a non-ok check status to an i18n key. */
export function statusKey(status: string): string {
    if (status === "too_short") return "tooShort";
    if (status === "unsupported_language") return "notEnglish";
    return "cannotScore";
}

export const sharePercent = (fraction: number): string => `${Math.round(fraction * 100)}%`;

export const format = (text: string, ...args: (string | number)[]): string =>
    text.replace(/\{(\d+)\}/g, (m, i: string) => (Number(i) < args.length ? String(args[Number(i)]) : m));
