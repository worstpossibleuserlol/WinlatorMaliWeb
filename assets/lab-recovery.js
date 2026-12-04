(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const symptoms = {
    startup: {
      label: "Container will not start",
      checks: [
        "Check whether the container is still listed in Winlator and note the exact message shown when starting it.",
        "Check Android's available storage and confirm the app still has the file access it normally uses.",
        "Capture the first relevant startup error from the log. The first failure is often more useful than repeated follow-up messages."
      ]
    },
    launch: {
      label: "Windows app or game will not launch",
      checks: [
        "Confirm the executable path and filename using the container's file picker; do not guess a path from another device.",
        "Record the application's architecture and any installer or runtime dependency it explicitly requires.",
        "Look for the first missing-library, missing-file or architecture error and preserve the surrounding log lines."
      ]
    },
    blackscreen: {
      label: "Black screen or no visible output",
      checks: [
        "Note whether audio, input response or other signs of application activity continue while the display is black.",
        "Record the exact Mali GPU, selected Android graphics driver, graphics API and translation wrapper shown by the app.",
        "Reproduce once with the current settings unchanged before comparing anything. If you have a supported way to duplicate the container, use the copy for experiments.",
        "Keep Android System graphics as the reference baseline. A GPU-family match alone does not validate PanVK or a CSF driver on a particular phone."
      ]
    },
    graphics: {
      label: "Rendering errors or visual corruption",
      checks: [
        "Record the exact application, graphics API, wrapper and driver versions rather than changing several graphics options together.",
        "Capture a screenshot and the relevant log section, including the first graphics initialization or device-lost message.",
        "After backing up, compare one setting at a time and write down the previous and new values."
      ]
    },
    regression: {
      label: "It broke after an update or settings change",
      checks: [
        "Write down the last known working build and configuration, then identify the single most recent change if possible.",
        "Compare the current Wine, Box64, wrapper and graphics-driver versions with the last known working setup.",
        "Use an app-supported previous package or saved configuration only when its source and architecture are known. Avoid mixing files from unrelated runtime builds."
      ]
    },
    inputaudio: {
      label: "Audio, controller or keyboard problem",
      checks: [
        "Check the selected audio output, input mapping and controller profile in the app before changing runtime components.",
        "Test whether the problem occurs in the container menu, in one application, or in every application.",
        "Record whether the issue began after reconnecting a controller, changing focus, or changing an audio/input setting."
      ]
    },
    storage: {
      label: "Storage warning or suspected full container",
      checks: [
        "Check Android's reported free storage and the container's own usage information, if the app provides it.",
        "Separate known installer downloads and temporary files from the persistent prefix, saves and application data.",
        "Back up important saves and container data before using any cleanup function. Do not delete folders whose purpose you cannot identify."
      ]
    }
  };

  const changeLabels = {
    none: "No recent change identified",
    wine: "Wine runtime",
    box64: "Box64 / CPU translation",
    wrapper: "DXVK / VKD3D / graphics wrapper",
    driver: "Mali graphics driver",
    display: "Resolution or display setting",
    storage: "Storage or file change",
    unknown: "Not sure"
  };

  const backupLabels = {
    yes: "A backup is available",
    no: "No backup has been made",
    unsure: "Backup status is unknown"
  };

  function value(id, maxLength = 1200) {
    const node = $(id);
    if (!node) throw new Error("A recovery planner field is missing. Refresh the page and try again.");
    return String(node.value || "").trim().slice(0, maxLength);
  }

  function buildRecoveryPlan() {
    const symptomKey = value("lab-recovery-symptom", 40);
    const changeKey = value("lab-recovery-change", 40);
    const backupKey = value("lab-recovery-backup", 40);
    const guide = symptoms[symptomKey];
    if (!guide || !changeLabels[changeKey] || !backupLabels[backupKey]) {
      throw new Error("Choose a valid symptom, recent change and backup status.");
    }

    const app = value("lab-recovery-app", 140) || "Not supplied";
    const build = value("lab-recovery-build", 180) || "Not supplied";
    const container = value("lab-recovery-container", 120) || "Not supplied";
    const observation = value("lab-recovery-observation", 1800) || "No additional observation supplied.";
    const steps = [...guide.checks];

    if (changeKey !== "none" && changeKey !== "unknown") {
      steps.unshift("Review the recent " + changeLabels[changeKey] + " change first. Record its exact version and setting; do not replace it until the current state and backup are documented.");
    } else if (changeKey === "unknown") {
      steps.unshift("The last change is unknown. Record the current versions and settings before testing; do not assume which component caused the problem.");
    }

    const safety = backupKey === "yes"
      ? "Keep the existing backup untouched. If the app supports container duplication, perform experiments on the duplicate rather than the only copy."
      : "Do not reset, delete, overwrite or reinstall the affected container yet. Make and verify a backup using the app's supported method before changing its files or runtime.";
    const date = new Date().toISOString();
    const report = [
      "# Winlator Mali — container recovery worksheet",
      "",
      "- Generated (UTC): " + date,
      "- Application / game: " + app,
      "- Winlator build: " + build,
      "- Container label: " + container,
      "- Problem: " + guide.label,
      "- Recent change: " + changeLabels[changeKey],
      "- Backup status: " + backupLabels[backupKey],
      "",
      "## Protect the container first",
      "- [ ] Close the container normally if it is still responsive.",
      "- [ ] Record the current runtime versions, graphics path and relevant settings.",
      "- [ ] " + safety,
      "- [ ] Keep saves and user-created files separate from temporary installer files.",
      "",
      "## Focused checks",
      ...steps.map((step, index) => "- [ ] " + (index + 1) + ". " + step),
      "",
      "## Repeatable test",
      "- [ ] Reproduce the same action and record the exact result.",
      "- [ ] Change only one variable between comparison runs.",
      "- [ ] Record the before/after setting, build and log excerpt.",
      "- [ ] Stop if the container's data appears missing, damaged or unexpectedly different.",
      "",
      "## Observation supplied",
      observation,
      "",
      "## Privacy check before sharing",
      "Remove account names, passwords, access tokens, device serials and private file paths from logs or screenshots. This worksheet does not automatically detect or redact them.",
      "",
      "This is a guided evidence and recovery checklist. It does not inspect the phone, repair a container, install runtimes, or certify compatibility. Do not delete or reset a prefix as a generic troubleshooting step."
    ].join("\n");

    return { report, state: backupKey === "yes" ? "good" : "caution" };
  }

  function downloadReport(filename, content) {
    try {
      const url = URL.createObjectURL(new Blob([content], { type: "text/markdown;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.append(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      return true;
    } catch {
      return false;
    }
  }

  async function copyReport(content) {
    try {
      await navigator.clipboard.writeText(content);
      return true;
    } catch {
      const field = document.createElement("textarea");
      field.value = content;
      field.style.position = "fixed";
      field.style.opacity = "0";
      document.body.append(field);
      field.select();
      let copied = false;
      try { copied = document.execCommand("copy"); } catch {}
      field.remove();
      return copied;
    }
  }

  let currentReport = "";
  const status = $("lab-recovery-status");
  const output = $("lab-recovery-results");
  const copy = $("lab-recovery-copy");
  const download = $("lab-recovery-download");

  $("lab-recovery-generate").addEventListener("click", () => {
    try {
      const result = buildRecoveryPlan();
      currentReport = result.report;
      output.textContent = result.report;
      output.hidden = false;
      copy.disabled = false;
      download.disabled = false;
      status.dataset.state = result.state;
      status.textContent = result.state === "good"
        ? "Worksheet generated. Keep the backup untouched while testing."
        : "Worksheet generated with a backup warning. Do not reset or delete the container before a verified backup exists.";
    } catch (error) {
      status.dataset.state = "error";
      status.textContent = error.message;
    }
  });

  copy.addEventListener("click", async () => {
    if (!currentReport) return;
    status.textContent = await copyReport(currentReport)
      ? "Recovery worksheet copied."
      : "Clipboard unavailable. Select the report text to copy it.";
  });

  download.addEventListener("click", () => {
    if (!currentReport) return;
    status.textContent = downloadReport("winlator-mali-recovery-worksheet.md", currentReport)
      ? "Markdown worksheet download prepared."
      : "Could not create the download.";
  });
})();