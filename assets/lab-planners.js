(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const format = (value, digits = 2) => Number(value).toLocaleString(undefined, { maximumFractionDigits: digits });
  const cleanNumber = (id, min, max, label) => {
    const node = $(id);
    const value = node ? Number(node.value) : NaN;
    if (!Number.isFinite(value) || value < min || value > max) {
      throw new Error(label + " must be between " + min + " and " + max + ".");
    }
    return value;
  };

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

  function bindReport(prefix, filename, getReport) {
    let report = "";
    const copy = $("lab-" + prefix + "-copy");
    const download = $("lab-" + prefix + "-download");
    const status = $("lab-" + prefix + "-status");
    copy.addEventListener("click", async () => {
      if (!report) return;
      status.textContent = await copyReport(report) ? "Report copied." : "Clipboard unavailable. Select the result text to copy it.";
    });
    download.addEventListener("click", () => {
      if (!report) return;
      status.textContent = downloadReport(filename, report) ? "Markdown download prepared." : "Could not create the download.";
    });
    return (text, state, outputId) => {
      report = text;
      const output = $(outputId);
      output.textContent = text;
      output.hidden = false;
      copy.disabled = false;
      download.disabled = false;
      status.dataset.state = state || "info";
    };
  }

  function calculateResolutionPlan() {
    const width = cleanNumber("lab-resolution-width", 320, 7680, "Base width");
    const height = cleanNumber("lab-resolution-height", 240, 4320, "Base height");
    const scale = cleanNumber("lab-resolution-scale", 25, 200, "Render scale");
    const even = (value) => Math.max(2, Math.round(value / 2) * 2);
    const outWidth = even(width * scale / 100);
    const outHeight = even(height * scale / 100);
    const basePixels = width * height;
    const outputPixels = outWidth * outHeight;
    const pixelShare = outputPixels / basePixels * 100;
    const megapixels = outputPixels / 1000000;
    const report = [
      "# Winlator Mali resolution scale estimate",
      "",
      "- Generated: " + new Date().toISOString(),
      "- Base resolution: " + width + " × " + height + " (" + format(basePixels / 1000000, 3) + " MP)",
      "- Render scale: " + scale + "%",
      "- Calculated output: " + outWidth + " × " + outHeight + " (" + format(megapixels, 3) + " MP)",
      "- Pixel count compared with base: " + format(pixelShare, 1) + "%",
      "- Pixel count change: " + (pixelShare <= 100 ? format(100 - pixelShare, 1) + "% fewer pixels" : format(pixelShare - 100, 1) + "% more pixels"),
      "",
      "## Interpretation",
      "This is a pixel-count estimate only. It does not predict frame rate, visual quality, memory use or compatibility. Actual output depends on the application, container, graphics wrapper and display path.",
      "Calculated dimensions are rounded to the nearest even pixel."
    ].join("\n");
    return { report, state: pixelShare <= 100 ? "good" : "caution" };
  }

  function calculateStoragePlan() {
    const app = cleanNumber("lab-storage-app", 0, 2000, "Installed app/game data");
    const prefix = cleanNumber("lab-storage-prefix", 0, 2000, "Prefix/runtime data");
    const temporary = cleanNumber("lab-storage-temp", 0, 2000, "Installer/temporary files");
    const extras = cleanNumber("lab-storage-extra", 0, 2000, "Mods/save data");
    const free = cleanNumber("lab-storage-free", 0, 2000, "Available free space");
    const persistent = app + prefix + extras;
    const peak = persistent + temporary;
    const buffer = Math.max(0.5, peak * 0.15);
    const recommended = peak + buffer;
    const remainingAtPeak = free - peak;
    const remainingAfterBuffer = free - recommended;
    let state = "good";
    let verdict = "Estimated free space covers the peak estimate and the suggested buffer.";
    if (free < peak) {
      state = "shortage";
      verdict = "The available space is below the estimated peak requirement.";
    } else if (free < recommended) {
      state = "caution";
      verdict = "The peak estimate fits, but the suggested safety buffer does not.";
    }
    const report = [
      "# Winlator Mali container storage estimate",
      "",
      "- Generated: " + new Date().toISOString(),
      "- Installed app/game data: " + format(app) + " GB",
      "- Prefix/runtime data: " + format(prefix) + " GB",
      "- Installer/temporary files: " + format(temporary) + " GB",
      "- Mods/save/extra files: " + format(extras) + " GB",
      "- Persistent data estimate after installation: " + format(persistent) + " GB",
      "- Peak estimate during installation: " + format(peak) + " GB",
      "- Suggested buffer (15%, minimum 0.5 GB): " + format(buffer) + " GB",
      "- Suggested free-space target: " + format(recommended) + " GB",
      "- Currently available free space: " + format(free) + " GB",
      "- Space remaining at peak: " + format(remainingAtPeak) + " GB",
      "- Space remaining after suggested buffer: " + format(remainingAfterBuffer) + " GB",
      "",
      "## Assessment",
      verdict,
      "",
      "This is a planning estimate, not a filesystem measurement. Android updates, caches and unrelated apps may require additional space."
    ].join("\n");
    return { report, state, verdict };
  }

  const showResolution = bindReport("resolution", "winlator-mali-resolution-estimate.md", calculateResolutionPlan);
  const showStorage = bindReport("storage", "winlator-mali-storage-estimate.md", calculateStoragePlan);

  $("lab-resolution-calculate").addEventListener("click", () => {
    try {
      const result = calculateResolutionPlan();
      showResolution(result.report, result.state, "lab-resolution-results");
      $("lab-resolution-status").textContent = "Resolution estimate calculated locally. This is not an FPS prediction.";
    } catch (error) {
      $("lab-resolution-status").textContent = error.message;
      $("lab-resolution-status").dataset.state = "error";
    }
  });

  $("lab-storage-calculate").addEventListener("click", () => {
    try {
      const result = calculateStoragePlan();
      showStorage(result.report, result.state, "lab-storage-results");
      $("lab-storage-status").textContent = result.verdict;
    } catch (error) {
      $("lab-storage-status").textContent = error.message;
      $("lab-storage-status").dataset.state = "error";
    }
  });
})();