const state = { devices: [], gpu: "all", query: "" };
const $ = (selector) => document.querySelector(selector);

const grid = $("#device-grid");
const dialog = $("#device-dialog");
const searchInput = $("#device-search");
const gpuFilter = $("#gpu-filter");

function gpuFamily(gpu) {
  const match = String(gpu || "").match(/(?:Mali-|Immortalis-)?(G\d{2,3})/i);
  return match ? match[1].toUpperCase() : "";
}

function matches(device) {
  const search = state.query.trim().toLowerCase();
  const searchable = [
    device.number, device.name, device.manufacturer, device.soc,
    device.gpu, device.note, device.sourceLabel, device.panvkStatus
  ].join(" ").toLowerCase();
  const gpuOk = state.gpu === "all" || gpuFamily(device.gpu) === state.gpu;
  return gpuOk && (!search || searchable.includes(search));
}

function addText(parent, tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.textContent = content;
  parent.append(node);
  return node;
}

function render() {
  const visible = state.devices.filter(matches);
  grid.replaceChildren();
  $("#visible-count").textContent = String(visible.length);
  $("#results-label").textContent = visible.length === state.devices.length
    ? "Showing all " + state.devices.length + " entries"
    : "Showing " + visible.length + " of " + state.devices.length + " entries";
  $("#empty-state").hidden = visible.length !== 0;

  for (const device of visible) {
    const card = document.createElement("article");
    card.className = "device-card";

    const top = document.createElement("div");
    top.className = "card-top";
    addText(top, "span", "card-index", String(device.number).padStart(2, "0"));
    addText(top, "span", "status-pill status-" + device.recordType, device.sourceLabel);
    card.append(top);

    addText(card, "h3", "", device.name);

    const specs = document.createElement("div");
    specs.className = "device-specs";
    const socLine = document.createElement("div");
    socLine.className = "spec-line";
    addText(socLine, "span", "", "SoC");
    addText(socLine, "b", "", device.soc || "Not specified");
    specs.append(socLine);
    const gpuLine = document.createElement("div");
    gpuLine.className = "spec-line";
    addText(gpuLine, "span", "", "GPU");
    addText(gpuLine, "b", "", device.gpu || "Not specified");
    specs.append(gpuLine);
    card.append(specs);

    const footer = document.createElement("div");
    footer.className = "card-foot";
    addText(footer, "small", "", device.defaultGraphicsDriver || "Android System");
    const details = addText(footer, "button", "details-button", "Details →");
    details.type = "button";
    details.addEventListener("click", () => showDetails(device));
    card.append(footer);

    grid.append(card);
  }
  grid.setAttribute("aria-busy", "false");
}

function showDetails(device) {
  $("#dialog-status").textContent = device.sourceLabel.toUpperCase();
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
    link.rel = "noreferrer";
    link.textContent = "Open source reference ↗";
    sources.append(link);
  }
  dialog.showModal();
}

function updateFilters() {
  state.query = searchInput.value;
  state.gpu = gpuFilter.value;
  render();
}
searchInput.addEventListener("input", updateFilters);
gpuFilter.addEventListener("change", updateFilters);
$("#clear-filters").addEventListener("click", () => {
  searchInput.value = "";
  gpuFilter.value = "all";
  updateFilters();
});
$("#menu-toggle").addEventListener("click", () => {
  const expanded = $("#menu-toggle").getAttribute("aria-expanded") === "true";
  $("#menu-toggle").setAttribute("aria-expanded", String(!expanded));
  $("#site-nav").classList.toggle("open", !expanded);
});
$("#site-nav").addEventListener("click", (event) => {
  if (event.target.closest("a")) {
    $("#site-nav").classList.remove("open");
    $("#menu-toggle").setAttribute("aria-expanded", "false");
  }
});

async function loadDevices() {
  try {
    const response = await fetch("./data/devices.json", { cache: "no-cache" });
    if (!response.ok) throw new Error("Could not load device data (HTTP " + response.status + ").");
    const data = await response.json();
    if (!Array.isArray(data.devices) || data.devices.length !== 20) {
      throw new Error("The device list did not pass its 20-entry integrity check.");
    }
    const numbers = data.devices.map((device) => device.number);
    if (numbers.some((number, index) => number !== index + 1)) {
      throw new Error("The device list numbering is incomplete or out of order.");
    }
    const ids = data.devices.map((device) => device.id);
    if (new Set(ids).size !== ids.length || ids.some((id) => typeof id !== "string" || !id)) {
      throw new Error("The device list contains missing or duplicate IDs.");
    }
    if (data.devices[0].id !== "infinix-note-edge-x6887" ||
        data.devices.some((device, index) => index > 0 && device.recordType !== "upstream")) {
      throw new Error("The device list source order did not pass validation.");
    }
    state.devices = data.devices;
    $("#hero-total").textContent = String(data.devices.length);
    render();
  } catch (error) {
    grid.setAttribute("aria-busy", "false");
    grid.replaceChildren();
    addText(grid, "p", "loading-card", error.message + " Run this site through a local web server or GitHub Pages.");
  }
}
loadDevices();

function setHashResult(message, kind = "") {
  const result = $("#hash-result");
  result.textContent = message;
  result.className = ("hash-result " + kind).trim();
}
$("#hash-button").addEventListener("click", async () => {
  const file = $("#hash-file").files && $("#hash-file").files[0];
  const expected = $("#expected-hash").value.trim().toLowerCase();
  $("#hash-output-wrap").hidden = true;
  if (!file) {
    setHashResult("Choose a file before calculating its hash.", "error");
    return;
  }
  const maxBytes = 512 * 1024 * 1024;
  if (file.size > maxBytes) {
    setHashResult("This browser checker is limited to files up to 512 MiB to avoid excessive memory use. Use a trusted local SHA-256 tool for larger files.", "error");
    return;
  }
  if (expected && !/^[a-f0-9]{64}$/.test(expected)) {
    setHashResult("The expected SHA-256 must contain exactly 64 hexadecimal characters.", "error");
    return;
  }
  if (!globalThis.crypto || !globalThis.crypto.subtle) {
    setHashResult("Web Crypto is unavailable. Open the site over HTTPS or localhost.", "error");
    return;
  }
  const button = $("#hash-button");
  button.disabled = true;
  button.textContent = "Calculating…";
  setHashResult("Reading the selected file locally…");
  try {
    const bytes = await file.arrayBuffer();
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    const actual = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
    $("#hash-output").textContent = actual;
    $("#hash-output-wrap").hidden = false;
    if (!expected) setHashResult("Hash calculated. Paste the publisher's checksum to compare it.", "success");
    else if (actual === expected) setHashResult("MATCH — the file matches the supplied SHA-256 digest.", "success");
    else setHashResult("MISMATCH — the file does not match the supplied SHA-256 digest.", "error");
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
    await navigator.clipboard.writeText(hash);
    $("#copy-hash").textContent = "Copied";
  } catch {
    setHashResult("Clipboard access was blocked. Select and copy the hash manually.", "error");
  }
});
