(() => {
    const reader = document.querySelector("[data-reflection-reader]");
    if (!reader) return;

    const find = (name) => reader.querySelector("[data-" + name + "]");
    const stack = find("letter-stack");
    const letter = find("reflection");
    const body = find("letter-body");
    const pageWindow = find("page-window");
    const controls = find("reflection-controls");
    const toggle = find("toggle-rotation");
    const status = find("rotation-status");
    const progress = find("rotation-progress");
    const announcement = find("letter-announcement");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const rotationDuration = 30_000;

    let entries = [];
    let currentIndex = 0;
    let currentPage = 0;
    let pageCount = 1;
    let pageStride = 0;
    let continuous = false;
    let paused = reducedMotion.matches;
    let hovered = false;
    let focused = false;
    let timer = null;
    let startedAt = 0;
    let remaining = rotationDuration;
    let progressAnimation = null;
    let resizeFrame = null;

    function stopTimer() {
        if (timer !== null) {
            window.clearTimeout(timer);
            remaining = Math.max(0, remaining - (performance.now() - startedAt));
            timer = null;
        }
        progressAnimation?.pause();
    }

    function updatePlayback() {
        stopTimer();
        const canRotate = entries.length > 1;
        find("entry-controls").hidden = !canRotate;
        find("progress-track").hidden = !canRotate;
        toggle.hidden = !canRotate;
        toggle.textContent = paused ? "Resume" : "Pause";
        toggle.setAttribute("aria-pressed", String(paused));
        toggle.setAttribute("aria-label", (paused ? "Resume" : "Pause") + " automatic letter rotation");
        status.textContent = !canRotate ? "One letter in the journal" : paused ? "Rotation paused" : hovered || focused ? "Paused while reading" : "A new letter every 30 seconds";

        if (!canRotate || paused || hovered || focused || document.hidden) return;
        startedAt = performance.now();
        timer = window.setTimeout(() => {
            timer = null;
            showEntry(currentIndex + 1);
        }, remaining);
        progressAnimation?.play();
    }

    function updatePage(announce = false) {
        currentPage = Math.max(0, Math.min(currentPage, pageCount - 1));
        body.style.transform = continuous ? "none" : "translateX(" + (-currentPage * pageStride) + "px)";
        find("page-controls").hidden = continuous || pageCount < 2;
        find("page-counter").textContent = "Page " + (currentPage + 1) + " of " + pageCount;
        find("previous-page").disabled = currentPage === 0;
        find("next-page").disabled = currentPage === pageCount - 1;
        if (announce) announcement.textContent = entries[currentIndex].title + ", page " + (currentPage + 1) + " of " + pageCount;
    }

    function measurePages(preservePosition = true) {
        if (!entries.length || continuous) return;
        const previousCount = pageCount;
        const width = body.clientWidth;
        if (!width) return;
        const gap = parseFloat(window.getComputedStyle(body).columnGap) || 0;
        pageStride = width + gap;
        // A one-pixel tolerance avoids a blank extra page from subpixel rounding.
        pageCount = Math.max(1, Math.ceil((body.scrollWidth + gap - 1) / pageStride));
        if (preservePosition && previousCount !== pageCount) {
            currentPage = Math.floor(currentPage / previousCount * pageCount);
        }
        updatePage();
    }

    function focusLetter() {
        find("letter-title").focus({ preventScroll: true });
        letter.scrollIntoView({ block: "start", behavior: "auto" });
    }

    function showEntry(index, announce = false) {
        stopTimer();
        currentIndex = (index + entries.length) % entries.length;
        const entry = entries[currentIndex];
        currentPage = 0;
        pageCount = 1;
        body.style.transform = "none";
        body.innerHTML = entry.html;
        find("letter-title").textContent = entry.title;
        find("letter-date").textContent = entry.dateLabel;
        find("letter-date").dateTime = entry.dateISO;
        find("reading-time").textContent = entry.readingMinutes + " min read";
        find("letter-counter").textContent = (currentIndex + 1) + " / " + entries.length;
        remaining = rotationDuration;
        progressAnimation?.cancel();
        progressAnimation = null;
        if (entries.length > 1 && !reducedMotion.matches && typeof progress.animate === "function") {
            progressAnimation = progress.animate(
                [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }],
                { duration: rotationDuration, easing: "linear", fill: "forwards" }
            );
            progressAnimation.pause();
        }
        if (continuous) updatePage();
        else measurePages(false);
        if (announce) {
            announcement.textContent = "Letter " + (currentIndex + 1) + " of " + entries.length + ": " + entry.title;
            focusLetter();
        }
        updatePlayback();
    }

    function turnPage(direction) {
        paused = true;
        currentPage += direction;
        updatePage(true);
        updatePlayback();
    }

    async function loadJournal() {
        reader.setAttribute("aria-busy", "true");
        find("load-state").hidden = false;
        find("load-message").textContent = "Opening the journal\u2026";
        find("retry-loading").hidden = true;
        find("source-fallback").hidden = true;
        letter.hidden = true;
        controls.hidden = true;
        try {
            if (!window.ReflectionJournal || !window.marked || !window.DOMPurify) throw new Error("Markdown support is unavailable.");
            const manifestResponse = await fetch("journal/entries.json");
            if (!manifestResponse.ok) throw new Error("The journal index could not be opened.");
            const filenames = await manifestResponse.json();
            if (!Array.isArray(filenames) || !filenames.length || new Set(filenames).size !== filenames.length) {
                throw new Error("The journal index must contain unique filenames.");
            }
            entries = await Promise.all(filenames.map(async (filename) => {
                if (typeof filename !== "string" || /[\\/]/.test(filename) || !filename.endsWith(".md")) throw new Error("Invalid journal filename.");
                const response = await fetch("journal/" + encodeURIComponent(filename));
                if (!response.ok) throw new Error("A journal entry could not be opened.");
                return window.ReflectionJournal.parseEntry(filename, await response.text());
            }));
            entries.sort((a, b) => b.dateISO.localeCompare(a.dateISO));
            find("load-state").hidden = true;
            letter.hidden = false;
            controls.hidden = false;
            showEntry(0);
        } catch {
            stopTimer();
            letter.hidden = true;
            controls.hidden = true;
            find("load-state").hidden = false;
            find("load-message").textContent = "The journal couldn't be opened. Please try again, or open the entry below.";
            find("retry-loading").hidden = false;
            find("source-fallback").hidden = false;
        } finally {
            reader.setAttribute("aria-busy", "false");
        }
    }

    find("previous-letter").addEventListener("click", () => showEntry(currentIndex - 1, true));
    find("next-letter").addEventListener("click", () => showEntry(currentIndex + 1, true));
    find("previous-page").addEventListener("click", () => turnPage(-1));
    find("next-page").addEventListener("click", () => turnPage(1));
    find("retry-loading").addEventListener("click", loadJournal);
    toggle.addEventListener("click", () => {
        paused = !paused;
        updatePlayback();
    });
    find("reading-mode").addEventListener("click", () => {
        continuous = !continuous;
        paused = true;
        letter.classList.toggle("is-continuous", continuous);
        find("reading-mode").textContent = continuous ? "Show pages" : "Read as one letter";
        find("reading-mode").setAttribute("aria-pressed", String(continuous));
        if (continuous) updatePage();
        else measurePages(false);
        updatePlayback();
        announcement.textContent = continuous ? "Showing the full letter" : "Showing pages";
        focusLetter();
    });

    stack.addEventListener("pointerenter", (event) => {
        if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
        hovered = true;
        updatePlayback();
    });
    stack.addEventListener("pointerleave", () => {
        hovered = false;
        updatePlayback();
    });
    stack.addEventListener("focusin", (event) => {
        focused = true;
        // Bring a keyboard-focused Markdown link onto its visible sheet.
        if (!continuous && body.contains(event.target)) {
            const offset = event.target.getBoundingClientRect().left - pageWindow.getBoundingClientRect().left;
            if (offset < 0 || offset >= pageWindow.clientWidth) {
                currentPage += Math.floor((offset + 1) / pageStride);
                paused = true;
                updatePage(true);
            }
        }
        updatePlayback();
    });
    stack.addEventListener("focusout", (event) => {
        focused = stack.contains(event.relatedTarget);
        updatePlayback();
    });
    document.addEventListener("visibilitychange", updatePlayback);
    reducedMotion.addEventListener("change", () => {
        if (reducedMotion.matches) {
            paused = true;
            progressAnimation?.cancel();
            progressAnimation = null;
        }
        updatePlayback();
    });
    const scheduleMeasurement = () => {
        window.cancelAnimationFrame(resizeFrame);
        resizeFrame = window.requestAnimationFrame(() => measurePages());
    };
    if (typeof ResizeObserver === "function") new ResizeObserver(scheduleMeasurement).observe(pageWindow);
    else window.addEventListener("resize", scheduleMeasurement);
    document.fonts?.ready.then(scheduleMeasurement);
    document.fonts?.addEventListener("loadingdone", scheduleMeasurement);
    loadJournal();
})();
