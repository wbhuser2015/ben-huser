# Journal entries

Keep entries in this folder as Markdown files and add their exact filenames to `entries.json`. The reader lists the newest entries first.

- Begin each filename with a date and a space: `YYYY-MM-DD Title.md`.
- Use the first nonempty line as the title. A Markdown heading is also accepted.
- Leave a blank line after the title, then write the entry in Markdown.

The date at the upper left comes from the filename. The title is removed from the body so it appears only once. Markdown is rendered with local copies of Marked 18.3.0 and DOMPurify 3.5.0 in `vendor/`; their licenses are included there.

Long entries flow across sheets at a consistent font size. Page counts adapt to the available width and height. Readers can turn pages or select **Read as one letter** for continuous text. Turning a page pauses the 30-second entry rotation. A single-entry journal does not rotate.

Preview through a local HTTP server (such as VS Code Live Server) so the browser can load the index and Markdown files. The Google Drive connection is not implemented yet; it can later supply the same filenames and Markdown content.
