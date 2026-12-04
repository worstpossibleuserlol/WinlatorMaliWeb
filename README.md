# WinlatorMaliWeb

A practical website for the **Winlator Mali** project. It brings the numbered Mali device directory, graphics notes, project references and a local SHA-256 checker into one small static site.

The site is built with semantic HTML, custom CSS and plain JavaScript. It has no framework runtime, build dependency, analytics script or third-party UI bundle.

## What is on the site

- A single numbered 382-entry device directory: the Winlator Mali NOTE Edge target first, 20 upstream PanVK community reports, and 361 device/SoC hardware references across UNISOC, MediaTek, Samsung Exynos and HiSilicon Kirin platforms.
- A 382-entry searchable directory: 1 Winlator Mali project target, 20 upstream PanVK community reports and 361 device/SoC hardware-reference records. This is not a list of 382 verified or compatible devices.
- A Runtime Center covering Wine, Proton, Box64, WOWBox64, FEXCore, Direct3D translation layers and Mali graphics paths, with 17 direct community package links, catalog-source links, architecture notes and compatibility caveats.
- Search across device model, manufacturer, chipset, Mali GPU and notes.
- GPU-family and manufacturer filters generated from the current device data.
- Sort results by device name, manufacturer, chipset or GPU.
- Export the current filtered and sorted results as a CSV file.
- Copy a device report, including its source links and compatibility caveats, from the details panel.
- Browse clear categories for the project target, PanVK community reports, hardware-identification reports and saved devices.
- Friendly category explanations describe what each group means and what it does not prove.
- Save devices locally in the current browser and compare up to three devices side by side.
- Category counts and plain-language explanations make it clear what each report type does and does not prove.
- A details panel with chipset, GPU, graphics defaults, caveats and source links.
- Graphics guidance that separates the Android System baseline, upstream PanVK references and the separate CSF driver track.
- A browser-local SHA-256 checker with file selection, drag and drop, checksum comparison and copy support. The selected file is not uploaded.
- A five-step getting-started guide, troubleshooting notes, a plain-language graphics glossary and a compatibility-result methodology section.
- A local test-report builder that creates Markdown from the selected device, build details, test area, result and sanitized evidence notes. Reports can be copied or downloaded without being submitted automatically.
- A container setup worksheet generator with device-aware source notes, runtime selections, API / wrapper consistency warnings and a pre-test checklist. It documents the user's chosen plan; it does not claim the plan is compatible or install anything.
- An interactive symptom-first diagnostic helper for startup, black-screen, graphics, performance, input / audio, package-install and restart problems. It creates a copyable evidence checklist instead of prescribing a universal tweak.
- A private browser-local test history for up to 100 records, with device / app / build / runtime / result / notes, per-record deletion, JSON backup / import and CSV export. Records are not uploaded to the site.
- A compatibility pre-flight checker that reviews app architecture, graphics API, wrapper pairing, CPU translator, Mali driver path and test preparation. It produces a copyable / downloadable report, flags common mismatches and explicitly does not certify compatibility.
- A hidden full-screen Winlator Lab, opened by clicking the header Winlator logo and closed with a dedicated Close button or Escape. The Lab itself contains no Winlator logo or Winlator Mali wordmark. It includes Wine, Box64 and Proton facts with upstream links, six expandable tips, rotating secret messages (including a two-message creator overlay: press the repeated **PRIVATE AREA / WINLATOR LAB** trigger to switch between the original note and "seriously man there's NOTHING HERE."), a 20-question runtime challenge with a locally saved best score, a runtime-path explorer, searchable glossary, tip roulette and private browser-local notebook. It also includes a dedicated **You're the OS!** computer operating-system simulation launch card with a direct link to the creator-hosted browser game and a visible source/license link. The game is not copied into this repository; an internet connection is required to play.
- The hidden full-screen Winlator Lab includes a local runtime engineering bench: a configuration planner with API / wrapper consistency notes and up to 20 saved profiles; a Wine / Box64 / Vulkan / DXVK / VKD3D / storage log analyzer; a persistent 10-step test checklist; a Direct3D FPS tester with a timed capture, selectable D3D 8/9/10/11/12 API, DXVK/VKD3D/WineD3D pairing guidance, user-entered FPS readings timestamped during a test, calculated statistics, browser-local saved sessions and CSV export; a configuration change journal for tracking one variable at a time; and an issue-report builder that creates reviewable Markdown without submitting it. Two additional planning tools estimate render dimensions / relative pixel count for a chosen resolution scale and container storage needs during installation. These are estimates, not live device readings or FPS predictions. The resolution tool calculates even-pixel output dimensions and pixel-count change from the selected percentage; the storage tool separates persistent post-install data from peak temporary install use and compares the estimate with user-entered free space. Benchmark sessions and journal entries stay in browser-local storage, with CSV / Markdown exports. The issue builder only masks some common Android path prefixes, so review reports for private information before sharing.
- A non-destructive container recovery worksheet that creates symptom-specific checks for startup, app launch, black screens, graphics, regressions, input/audio and storage problems. It puts backup protection first, builds a Markdown checklist, and supports copy/download; it does not reset containers, delete files or claim to repair anything.
- The creator-message Easter egg opens as a separate viewport-fixed black overlay, locks background scrolling, and restores the previous Lab scroll position when closed.
- A reading-progress indicator and floating back-to-top control, with reduced-motion support and clearer keyboard focus states.
- An expanded FAQ explaining the device-list categories, Android System graphics baseline, PanVK limitations and why FPS claims need exact test conditions.
- Keyboard support: press `/` to focus device search, and use Escape to close the mobile navigation or a dialog.

The directory contains exactly 382 numbered device records: #1 is the Infinix NOTE Edge project target, #2–21 are device/GPU combinations reported by the upstream PanVK community, and #22–382 are hardware-reference records based on chipset/device and manufacturer specifications. The 20 PanVK entries are upstream community reports, not independent Winlator Mali handset tests. The 361 hardware-reference entries identify devices, SoCs and GPU families; they do not claim Winlator or PanVK compatibility. The directory is a searchable reference catalogue, not automatic hardware detection or a guarantee that the app has been tested on every listed phone. The directory is not automatic hardware recognition, Winlator testing, or compatibility certification. Hardware-reference entries are not compatibility results tested independently by Winlator Mali.

## Design and upstream references

The interface stays intentionally lightweight and uses the original Winlator logo unchanged.

- [Winlator](https://github.com/brunodev85/winlator) — source of the original `logo.png` artwork used by the header and footer.
- [Pico CSS](https://github.com/picocss/pico) — reference for semantic HTML, accessible form controls and sensible defaults. The Pico stylesheet is not loaded by this site.
- [Tabler](https://github.com/tabler/tabler) — reference for clear information density, restrained panels and responsive dashboard layouts. The Tabler framework is not bundled.
- [Lucide](https://github.com/lucide-icons/lucide) — reference for simple, consistent outline icons. The site uses small inline SVGs rather than loading an icon package.

These are design references, not copied application components or runtime dependencies. The Winlator logo asset is the unchanged PNG embedded in an SVG wrapper so it can be served locally from this repository.

## Files

- `index.html` — semantic page structure and content.
- `assets/styles.css` — responsive layout, typography, controls and dialogs.
- `assets/app.js` — device loading, search, GPU/manufacturer filtering, source categories, saved devices, side-by-side comparison, sorting, CSV export, runtime catalog search, local setup worksheet generation, interactive diagnostics, browser-local test history with JSON import/export and CSV export, compatibility pre-flight checks, Winlator Lab navigation / engineering bench / runtime planner / log analyzer / persistent test checklist / 20-question challenge / glossary / runtime-path explorer / tip roulette / private notebook / messages, Markdown report generation, device details and SHA-256 checking.
- `THIRD-PARTY-NOTICES.md` — third-party engine / rules-library sources and licence information.
- `assets/lab-engineering.js` — local runtime stack planner, log pattern analyzer, saved configuration profiles and persistent test checklist.
- `assets/lab-benchmark.js` — Direct3D API pairing guidance, timed FPS capture with manually entered game readings, statistics, saved sessions and CSV comparison / export.
- `assets/lab-journal.js` — local configuration-change history with search and Markdown / CSV export.
- `assets/lab-issue.js` — structured issue-report generation, copy and Markdown download.
- `assets/lab-planners.js` — local resolution-scale / pixel-count and container-storage estimators.
- `assets/lab-recovery.js` — symptom-specific, non-destructive container recovery worksheet with Markdown copy/download.
- `assets/lab-engineering.css` — responsive styling for the Lab engineering tools, OS simulation game launch card, recovery worksheet and viewport-fixed creator-message overlay.
- `assets/winlator-logo.svg` — the original Winlator logo, embedded unchanged.
- `assets/favicon.svg` — a small browser icon based on the Winlator mark.
- `data/devices.json` — the 382-entry numbered device reference directory.
- `data/runtimes.json` — mirror of the Winlator Mali source branch runtime and graphics matrix.
- `.github/workflows/deploy-pages.yml` — catalogue validation and GitHub Pages deployment.

## Run locally

From the repository root:

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000`. Use a local web server instead of opening the HTML file directly; the browser needs to fetch `data/devices.json`.

## Publishing

GitHub Pages deploys through `.github/workflows/deploy-pages.yml`. A push to `main` validates the 382 consecutive device numbers and their source information, builds the static site artifact, then deploys it in a separate job.

## Updating device information

Edit `data/devices.json` and keep the `number` values consecutive and unique. Each entry needs a device name, manufacturer, SoC, Mali GPU, source label, notes, default graphics driver and source URL.

Keep source claims precise. Distinguish community driver reports from results actually tested by Winlator Mali, and include exact device variants when they matter. Do not treat a GPU-family match as proof that every phone or Windows application will work.

## References

- [Winlator Mali source repository](https://github.com/worstpossibleuserlol/Winlator-Mali)
- [Numbered device list](https://github.com/worstpossibleuserlol/Winlator-Mali/blob/feature/mali-useful-forks/device_profiles/recommended-devices.md)
- [FristOneRR PanVK compatibility notes](https://github.com/FristOneRR/FristOneRR-Panvk-Driver/blob/main/README.md#device-compatibility)
- [FristOneRR PanVK releases](https://github.com/FristOneRR/FristOneRR-Panvk-Driver/releases)

Device information can change. Review upstream sources before installing drivers.
