const state = {
  devices: [],
  gpu: "all",
  query: "",
  file: null
};

const $ = (selector) => document.querySelector(selector);
const grid = $("#device-grid");
const dialog = $("#device-dialog");
const searchInput = $("#device-search");
const gpuFilter = $("#gpu-filter");
const menuToggle = $("#menu-toggle");
const siteNav = $("#site-nav");

function gpuFamily(gpu) {
  const match = String(gpu || "").match(/(G\d{2,3}|T\d{3}|\b\d{3}\b)/i);
  return match ? match[1].toUpperCase() : "";
}

function searchableText(device) {
  return [
    device.number,
    device.name,
    device.manufacturer,
    device.soc,
    device.gpu,
    device.note,
    device.sourceLabel,
    device.panvkStatus
  ].join(" ").toLowerCase();
}

function matches(device) {
  const query = state.query.trim().toLowerCase();
  const family = gpuFamily(device.gpu);
  const gpuMatches = state.gpu === "all" || family === state.gpu;
  return gpuMatches && (!query || searchableText(device).includes(query));
}

function addText(parent, tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.textContent = content == null ? "" : String(content);
  parent.append(node);
  return node;
}

function populateGpuFilter() {
  const families = [...new Set(state.devices.map((device) => gpuFamily(device.gpu)).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  gpuFilter.replaceChildren();
  const all = document.createElement("option");
  all.value = "all";
  all.textContent = "All Mali GPUs";
  gpuFilter.append(all);

  for (const family of families) {
    const option = document.createElement("option");
    option.value = family;
    option.textContent = "Mali-" + family;
    gpuFilter.append(option);
  }
}

function createDeviceRow(device) {
  const row = document.createElement("article");
  row.className = "device-row";
  row.setAttribute("role", "listitem");

  addText(row, "span", "row-number", String(device.number).padStart(2, "0"));

  const identity = document.createElement("div");
  identity.className = "row-device";
  addText(identity, "strong", "", device.name);
  addText(identity, "small", "", device.manufacturer || "Manufacturer not listed");
  addText(identity, "small", "mobile-specs", (device.soc || "SoC not listed") + " · " + (device.gpu || "GPU not listed"));
  row.append(identity);

  const soc = document.createElement("div");
  soc.className = "row-soc";
  addText(soc, "span", "", "CHIPSET");
  addText(soc, "strong", "", device.soc || "Not specified");
  row.append(soc);

  const gpu = document.createElement("div");
  gpu.className = "row-gpu";
  addText(gpu, "span", "", "GPU");
  addText(gpu, "strong", "", device.gpu || "Not specified");
  row.append(gpu);

  const source = document.createElement("div");
  source.className = "row-source";
  const sourceLabel = device.recordType === "project"
    ? "Project target"
    : device.recordType === "upstream"
      ? "PanVK report"
      : "Device reference";
  const chip = addText(source, "span", "source-chip source-" + device.recordType, sourceLabel);
  chip.title = device.sourceLabel || "";
  row.append(source);

  const details = addText(row, "button", "row-details", "Details");
  details.type = "button";
  details.setAttribute("aria-label", "Open details for " + device.name);
  details.addEventListener("click", () => showDetails(device));

  return row;
}

function render() {
  const visible = state.devices.filter(matches);
  const fragment = document.createDocumentFragment();

  for (const device of visible) {
    fragment.append(createDeviceRow(device));
  }

  grid.replaceChildren(fragment);
  $("#visible-count").textContent = String(visible.length);
  $("#results-label").textContent = visible.length === state.devices.length
    ? "Showing all " + state.devices.length + " entries"
    : "Showing " + visible.length + " of " + state.devices.length + " entries";
  $("#empty-state").hidden = visible.length !== 0;
  $(".directory-footnote").hidden = visible.length === 0;
  grid.setAttribute("aria-busy", "false");
}

function showDetails(device) {
  $("#dialog-status").textContent = device.sourceLabel || "Device notes";
  $("#dialog-title").textContent = device.name;
  $("#dialog-soc").textContent = device.soc || "Not specified";
  $("#dialog-gpu").textContent = device.gpu || "Not specified";
  $("#dialog-driver").textContent = device.defaultGraphicsDriver || "Android System";
  $("#dialog-panvk").textContent = device.panvkStatus || "No driver-specific report";
  $("#dialog-note").textContent = device.note || "No additional notes.";

  const sources = $("#dialog-sources");
  sources.replaceChildren();

  for (const source of device.sourceUrls || []) {
    const link = document.createElement("a");
    link.href = source;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "Open source reference ↗";
    sources.append(link);
  }

  if (typeof dialog.showModal === "function") dialog.showModal();
}

function updateFilters() {
  state.query = searchInput.value;
  state.gpu = gpuFilter.value;
  render();
}

function clearFilters() {
  searchInput.value = "";
  gpuFilter.value = "all";
  updateFilters();
  searchInput.focus();
}

searchInput.addEventListener("input", updateFilters);
gpuFilter.addEventListener("change", updateFilters);
$("#clear-filters").addEventListener("click", clearFilters);
$("#empty-clear").addEventListener("click", clearFilters);

menuToggle.addEventListener("click", () => {
  const expanded = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded", String(!expanded));
  menuToggle.setAttribute("aria-label", expanded ? "Open navigation" : "Close navigation");
  siteNav.classList.toggle("open", !expanded);
});

siteNav.addEventListener("click", (event) => {
  if (event.target.closest("a")) {
    siteNav.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Open navigation");
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey) {
    const target = event.target;
    const typing = target instanceof HTMLElement &&
      (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
    if (!typing && !dialog.open) {
      event.preventDefault();
      searchInput.focus();
    }
  }

  if (event.key === "Escape" && siteNav.classList.contains("open")) {
    siteNav.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Open navigation");
  }
});

$("#dialog-close").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});

async function loadDevices() {
  try {
    const response = await fetch("./data/devices.json", { cache: "no-cache" });
    if (!response.ok) {
      throw new Error("Could not load the device list (HTTP " + response.status + ").");
    }

    const data = await response.json();
    if (!Array.isArray(data.devices) || data.devices.length !== 100) {
      throw new Error("The device list did not pass its 100-entry integrity check.");
    }

    const numbers = data.devices.map((device) => device.number);
    if (numbers.some((number, index) => number !== index + 1)) {
      throw new Error("The device list numbering is incomplete or out of order.");
    }

    const ids = data.devices.map((device) => device.id);
    if (new Set(ids).size !== ids.length || ids.some((id) => typeof id !== "string" || !id)) {
      throw new Error("The device list contains missing or duplicate IDs.");
    }

    if (data.devices[0].id !== "infinix-note-edge-x6887" || data.devices[0].recordType !== "project" ||
        data.devices.slice(1, 21).some((device) => device.recordType !== "upstream") ||
        data.devices.slice(21).some((device) => device.recordType !== "reference")) {
      throw new Error("The device list source groups or ordering did not pass validation.");
    }

    if (data.devices.some((device) =>
      !device.name || !device.manufacturer || !device.soc || !device.gpu || !device.note ||
      !Array.isArray(device.sourceUrls) || !device.sourceUrls.length ||
      device.sourceUrls.some((url) => typeof url !== "string" || !/^https?:\/\//i.test(url))
    )) {
      throw new Error("One or more device entries are missing required details or valid source links.");
    }

    state.devices = data.devices;
    $("#hero-total").textContent = String(data.devices.length);
    populateGpuFilter();
    render();
  } catch (error) {
    grid.setAttribute("aria-busy", "false");
    grid.replaceChildren();
    addText(grid, "p", "loading-row", error.message + " Please refresh or open the site through GitHub Pages.");
    $("#visible-count").textContent = "—";
    $("#results-label").textContent = "Device data unavailable";
  }
}

loadDevices();

function setHashResult(message, kind = "") {
  const result = $("#hash-result");
  result.textContent = message;
  result.className = ("hash-result " + kind).trim();
}

function formatBytes(bytes) {
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

function setSelectedFile(file) {
  state.file = file || null;
  const selected = $("#selected-file");

  if (!state.file) {
    selected.hidden = true;
    $("#file-name").textContent = "";
    $("#file-size").textContent = "";
    return;
  }

  selected.hidden = false;
  $("#file-name").textContent = state.file.name;
  $("#file-size").textContent = formatBytes(state.file.size);
  setHashResult("File selected. Calculate its SHA-256 digest when ready.");
}

$("#hash-file").addEventListener("change", (event) => {
  const file = event.target.files && event.target.files[0];
  setSelectedFile(file || null);
});

$("#remove-file").addEventListener("click", () => {
  $("#hash-file").value = "";
  setSelectedFile(null);
  $("#hash-output-wrap").hidden = true;
  setHashResult("Select a file to begin.");
});

const dropzone = $("#dropzone");
dropzone.addEventListener("dragover", (event) => {
  event.preventDefault();
  dropzone.classList.add("drag-over");
});
dropzone.addEventListener("dragleave", (event) => {
  if (!dropzone.contains(event.relatedTarget)) dropzone.classList.remove("drag-over");
});
dropzone.addEventListener("drop", (event) => {
  event.preventDefault();
  dropzone.classList.remove("drag-over");
  const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
  if (!file) return;
  $("#hash-file").value = "";
  setSelectedFile(file);
  $("#hash-output-wrap").hidden = true;
});

$("#hash-button").addEventListener("click", async () => {
  const file = state.file;
  const expected = $("#expected-hash").value.trim().toLowerCase();
  $("#hash-output-wrap").hidden = true;

  if (!file) {
    setHashResult("Choose a file before calculating its hash.", "error");
    return;
  }

  const maxBytes = 512 * 1024 * 1024;
  if (file.size > maxBytes) {
    setHashResult("This browser checker is limited to files up to 512 MiB. Use a trusted local SHA-256 tool for larger files.", "error");
    return;
  }

  if (expected && !/^[a-f0-9]{64}$/.test(expected)) {
    setHashResult("The expected SHA-256 must contain exactly 64 hexadecimal characters.", "error");
    return;
  }

  if (!globalThis.crypto || !globalThis.crypto.subtle) {
    setHashResult("Web Crypto is unavailable. Open this site over HTTPS or localhost.", "error");
    return;
  }

  const button = $("#hash-button");
  button.disabled = true;
  button.textContent = "Calculating…";
  setHashResult("Reading the selected file locally…");

  try {
    const bytes = await file.arrayBuffer();
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    const actual = Array.from(
      new Uint8Array(digest),
      (byte) => byte.toString(16).padStart(2, "0")
    ).join("");

    $("#hash-output").textContent = actual;
    $("#hash-output-wrap").hidden = false;

    if (!expected) {
      setHashResult("Hash calculated. Paste the publisher's checksum to compare it.", "success");
    } else if (actual === expected) {
      setHashResult("MATCH — the file matches the supplied SHA-256 digest.", "success");
    } else {
      setHashResult("MISMATCH — the file does not match the supplied SHA-256 digest.", "error");
    }
  } catch (error) {
    setHashResult("Could not calculate this file's hash: " + error.message, "error");
  } finally {
    button.disabled = false;
    button.textContent = "Calculate SHA-256";
  }
});

$("#copy-hash").addEventListener("click", async () => {
  const hash = $("#hash-output").textContent;
  try {
    if (!navigator.clipboard || !navigator.clipboard.writeText) {
      throw new Error("Clipboard access is unavailable.");
    }
    await navigator.clipboard.writeText(hash);
    $("#copy-hash").textContent = "Copied";
    window.setTimeout(() => {
      $("#copy-hash").textContent = "Copy hash";
    }, 1600);
  } catch {
    setHashResult("Clipboard access was blocked. Select and copy the hash manually.", "error");
  }
});
