const state = { devices: [], status: "all", gpu: "all", query: "" };
const $ = (selector) => document.querySelector(selector);

const grid = $("#device-grid");
const dialog = $("#device-dialog");
const searchInput = $("#device-search");
const statusFilter = $("#status-filter");
const gpuFilter = $("#gpu-filter");

function statusLabel(group) {
  return group === "recommended" ? "Recommended" :
    group === "community" ? "Community report" : "Experimental";
}
function gpuFamily(gpu) {
  const match = String(gpu || "").match(/(?:Mali-|Immortalis-)?(G\d{2,3})/i);
  return match ? match[1].toUpperCase() : "";
}
function matches(device) {
  const search = state.query.trim().toLowerCase();
  const searchable = [device.name, device.manufacturer, device.soc, device.gpu, device.gpuFamily, device.note].join(" ").toLowerCase();
  const statusOk = state.status === "all" || device.group === state.status;
  const gpuOk = state.gpu === "all" || gpuFamily(device.gpu) === state.gpu;
  return statusOk && gpuOk && (!search || searchable.includes(search));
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
    ? "Showing all devices"
    : `Showing ${visible.length} of ${state.devices.length} devices`;
  $("#empty-state").hidden = visible.length !== 0;
  for (const device of visible) {
    const card = document.createElement("article");
    card.className = "device-card";
    const top = document.createElement("div");
    top.className = "card-top";
    const badge = addText(top, "span", `status-pill status-${device.group}`, statusLabel(device.group));
    addText(top, "span", "card-index", device.id.toUpperCase().replaceAll("-", " ").slice(0, 22));
    card.append(top);
    addText(card, "h3", "", device.name);
    const specs = document.createElement("div");
    addText(specs, "div", "spec-line", "SoC");
    specs.lastChild.append(document.createElement("b"));
    specs.lastChild.querySelector("b").textContent = device.soc || "Not specified";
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
  $("#device-grid").setAttribute("aria-busy", "false");
}
function showDetails(device) {
  $("#dialog-status").textContent = statusLabel(device.group).toUpperCase();
  $("#dialog-title").textContent = device.name;
  $("#dialog-soc").textContent = device.soc || "Not specified";
  $("#dialog-gpu").textContent = device.gpu || "Not specified";
  $("#dialog-driver").textContent = device.defaultGraphicsDriver || "Android System";
  $("#dialog-panvk").textContent = device.panvkStatus || "Not independently validated";
  $("#dialog-note").textContent = device.note || "No additional notes.";
  const sources = $("#dialog-sources");
  sources.replaceChildren();
  for (const source of device.sourceUrls || []) {
    const link = document.createElement("a");
    link.href = source;
    link.target = "_blank";
    link.rel = "noreferrer";
    link.textContent = "Open reference ↗";
    sources.append(link);
  }
  dialog.showModal();
}
function updateFilters() {
  state.query = searchInput.value;
  state.status = statusFilter.value;
  state.gpu = gpuFilter.value;
  render();
}
searchInput.addEventListener("input", updateFilters);
statusFilter.addEventListener("change", updateFilters);
gpuFilter.addEventListener("change", updateFilters);
$("#clear-filters").addEventListener("click", () => {
  searchInput.value = "";
  statusFilter.value = "all";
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
    if (!response.ok) throw new Error(`Could not load device data (HTTP ${response.status}).`);
    const data = await response.json();
    if (!Array.isArray(data.devices) || data.devices.length !== 76) {
      throw new Error("The device catalogue did not pass its 76-entry integrity check.");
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
  result.className = `hash-result ${kind}`.trim();
}
$("#hash-button").addEventListener("click", async () => {
  const file = $("#hash-file").files?.[0];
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
  if (!globalThis.crypto?.subtle) {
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
    const actual = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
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
