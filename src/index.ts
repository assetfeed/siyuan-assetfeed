import {Dialog, fetchPost, getActiveEditor, Plugin, Setting} from "siyuan";
import {
    Check,
    errorKey,
    flagged,
    format,
    markdownToParagraphs,
    parseCheck,
    plainToParagraphs,
    sharePercent,
    statusKey,
    toRequestText,
    validate,
    Verdict,
} from "./logic";
import "./index.css";

const ENDPOINT = "https://api.assetfeed.com/api/v1/ai-detector/checks";
const CONFIG = "config";
const LINKS = {
    browser: "https://assetfeed.com/ai-content-detector",
    keys: "https://assetfeed.com/api-keys",
    pricing: "https://assetfeed.com/pricing",
};

class DetectorError extends Error {}

export default class AssetFeedPlugin extends Plugin {
    declare i18n: Record<string, string>;
    private apiKey = "";
    private draftKey = "";
    private busy = false;

    async onload() {
        const saved = await this.loadData(CONFIG);
        this.apiKey = typeof saved?.apiKey === "string" ? saved.apiKey : "";

        this.addCommand({
            langKey: "checkAiText",
            hotkey: "",
            callback: () => this.run(() => this.fromSelectionOrDocument()),
        });

        // Block menu: the text of the selected blocks.
        this.eventBus.on("click-blockicon", ({detail}) => {
            detail.menu.addItem({
                icon: "iconSearch",
                label: this.i18n.checkAiText,
                click: () => this.run(async () => plainToParagraphs(detail.blockElements.map((e) => e.innerText).join("\n"))),
            });
        });
        // Editor context menu: the selected text, or the whole document when nothing is selected.
        this.eventBus.on("open-menu-content", ({detail}) => {
            const selected = detail.range?.toString() ?? "";
            detail.menu.addItem({
                icon: "iconSearch",
                label: this.i18n.checkAiText,
                click: () => this.run(async () => selected.trim() ? plainToParagraphs(selected) : this.documentParagraphs()),
            });
        });

        this.setting = new Setting({
            confirmCallback: () => {
                this.apiKey = this.draftKey;
                void this.saveData(CONFIG, {apiKey: this.apiKey});
            },
        });
        this.setting.addItem({
            title: this.i18n.settingKeyTitle,
            description: this.i18n.settingKeyDesc,
            createActionElement: () => {
                const input = document.createElement("input");
                input.className = "b3-text-field fn__block";
                input.type = "password";
                input.autocomplete = "off";
                input.placeholder = this.i18n.settingKeyPlaceholder;
                input.value = this.draftKey = this.apiKey;
                input.addEventListener("input", () => {
                    this.draftKey = input.value.trim();
                });
                return input;
            },
        });
    }

    private async fromSelectionOrDocument(): Promise<string[]> {
        const sel = window.getSelection();
        const inEditor = !!sel?.anchorNode?.parentElement?.closest(".protyle-wysiwyg");
        const selected = inEditor && !sel.isCollapsed ? sel.toString() : "";
        return selected.trim() ? plainToParagraphs(selected) : this.documentParagraphs();
    }

    private documentParagraphs(): Promise<string[]> {
        const rootID = (getActiveEditor(true) ?? window.siyuan.mobile?.editor)?.protyle?.block?.rootID;
        if (!rootID) return Promise.resolve([]);
        return new Promise((resolve) => {
            fetchPost("/api/export/exportMdContent", {id: rootID}, (res) => {
                resolve(res.code === 0 && typeof res.data?.content === "string" ? markdownToParagraphs(res.data.content) : []);
            });
        });
    }

    private async run(getParagraphs: () => Promise<string[]>) {
        if (this.busy) return;
        if (!this.apiKey) {
            this.show(this.message(this.i18n.noKey));
            this.openSetting();
            return;
        }
        const paragraphs = await getParagraphs();
        const problem = validate(paragraphs);
        if (problem) {
            this.show(this.message(this.i18n[problem]));
            return;
        }
        this.busy = true;
        const dialog = this.show(this.message(this.i18n.checking));
        try {
            const check = await this.request(toRequestText(paragraphs));
            this.fill(dialog, this.result(check, paragraphs));
        } catch (e) {
            this.fill(dialog, this.message(e instanceof DetectorError ? e.message : this.i18n.errOther));
        } finally {
            this.busy = false;
        }
    }

    // The key is only ever sent in the Authorization header; it is never logged or shown.
    private async request(text: string): Promise<Check> {
        let res: Response;
        try {
            res = await fetch(ENDPOINT, {
                method: "POST",
                headers: {Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json", Accept: "application/json"},
                body: JSON.stringify({text}),
            });
        } catch {
            throw new DetectorError(this.i18n.unreachable);
        }
        if (res.status >= 400) throw new DetectorError(this.i18n[errorKey(res.status)]);
        const check = parseCheck(await res.json().catch((): unknown => null));
        if (!check) throw new DetectorError(this.i18n.errOther);
        if (check.status !== "ok") throw new DetectorError(this.i18n[statusKey(check.status)]);
        return check;
    }

    private show(body: HTMLElement): Dialog {
        const dialog = new Dialog({title: this.i18n.dialogTitle, content: '<div class="assetfeed-ai"></div>', width: "min(560px, 92vw)"});
        this.fill(dialog, body);
        return dialog;
    }

    private fill(dialog: Dialog, body: HTMLElement) {
        const root = dialog.element.querySelector(".assetfeed-ai");
        root?.replaceChildren(body);
    }

    private el(tag: string, cls?: string, text?: string): HTMLElement {
        const e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text !== undefined) e.textContent = text;
        return e;
    }

    private links(): HTMLElement {
        const p = this.el("p", "assetfeed-ai__links");
        [[this.i18n.linkBrowser, LINKS.browser], [this.i18n.linkKeys, LINKS.keys], [this.i18n.linkPricing, LINKS.pricing]].forEach(([label, href]) => {
            const a = this.el("a", "", label) as HTMLAnchorElement;
            a.href = href;
            a.target = "_blank";
            a.rel = "noopener noreferrer";
            p.append(a);
        });
        return p;
    }

    private message(text: string): HTMLElement {
        const box = this.el("div");
        box.append(this.el("p", "", text), this.links());
        return box;
    }

    private result(check: Check, paragraphs: string[]): HTMLElement {
        const verdictLabel: Record<Verdict, string> = {AI: this.i18n.verdictAI, HUMAN: this.i18n.verdictHuman, UNSURE: this.i18n.verdictUnsure};
        const box = this.el("div");
        const stats = this.el("div", "assetfeed-ai__stats");
        const stat = (label: string, value: string) => {
            const s = this.el("div", "assetfeed-ai__stat");
            s.append(this.el("div", "assetfeed-ai__value", value), this.el("div", "assetfeed-ai__muted", label));
            stats.append(s);
        };
        stat(this.i18n.shareLabel, sharePercent(check.aiFraction));
        stat(this.i18n.verdictLabel, verdictLabel[check.verdict ?? "UNSURE"]);
        stat(this.i18n.wordsLabel, check.words.toLocaleString("en-US"));
        box.append(stats, this.el("h4", "", this.i18n.flaggedTitle));

        const items = flagged(check.segments).filter(({index}) => paragraphs[index] !== undefined);
        if (items.length === 0) box.append(this.el("p", "", this.i18n.noFlagged));
        for (const {index, segment} of items) {
            const text = paragraphs[index];
            const meta = segment.score === null
                ? format(this.i18n.paragraphOnly, index + 1)
                : format(this.i18n.paragraphMeta, index + 1, sharePercent(segment.score));
            const item = this.el("div", `assetfeed-ai__item assetfeed-ai__item--${segment.verdict.toLowerCase()}`);
            item.append(
                this.el("div", "assetfeed-ai__muted", `${verdictLabel[segment.verdict]}. ${meta}`),
                this.el("div", "assetfeed-ai__text", text.length > 400 ? `${text.slice(0, 400)}...` : text),
            );
            box.append(item);
        }
        box.append(this.el("p", "assetfeed-ai__muted", this.i18n.disclaimer), this.links());
        return box;
    }
}
