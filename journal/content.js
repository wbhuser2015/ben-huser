/* Entry metadata comes from the source file, rather than a second copy in the manifest. */
window.ReflectionJournal = {
    parseEntry(filename, markdown) {
        if (typeof filename !== "string" || /[\\/]/.test(filename) || !filename.endsWith(".md")) {
            throw new Error("Journal entries must be Markdown filenames.");
        }
        const dateMatch = /^(\d{4})-(\d{2})-(\d{2})\s/.exec(filename);
        if (!dateMatch) throw new Error("A journal filename must begin with YYYY-MM-DD.");

        const [, year, month, day] = dateMatch;
        const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
        if (date.getUTCFullYear() !== Number(year) || date.getUTCMonth() !== Number(month) - 1 || date.getUTCDate() !== Number(day)) {
            throw new Error("The journal filename contains an invalid date.");
        }

        const lines = markdown.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").trim().split("\n");
        const title = (lines.shift() || "").replace(/^#{1,6}\s+/, "").trim();
        const body = lines.join("\n").trim();
        if (!title || !body) throw new Error("A journal entry needs a title and body.");

        // Local copies keep Markdown rendering independent of a CDN.
        const html = DOMPurify.sanitize(marked.parse(body, { gfm: true, async: false }), {
            ALLOWED_TAGS: ["p", "br", "em", "strong", "del", "blockquote", "ul", "ol", "li", "h1", "h2", "h3", "h4", "h5", "h6", "code", "pre", "hr", "a", "table", "thead", "tbody", "tr", "th", "td"],
            ALLOWED_ATTR: ["href", "title", "start"]
        });

        return {
            filename,
            title,
            html,
            dateISO: `${year}-${month}-${day}`,
            dateLabel: new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }).format(date),
            readingMinutes: Math.max(1, Math.ceil(body.split(/\s+/).length / 200))
        };
    }
};
