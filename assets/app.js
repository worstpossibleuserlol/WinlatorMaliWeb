const state = {
  devices: [],
  gpu: "all",
  manufacturer: "all",
  sort: "number",
  query: "",
  activeDevice: null,
  category: "all",
  saved: new Set(),
  compared: new Set(),
  file: null
};

const $ = (selector) => document.querySelector(selector);
const grid = $("#device-grid");
const dialog = $("#device-dialog");
const searchInput = $("#device-search");
const gpuFilter = $("#gpu-filter");
const manufacturerFilter = $("#manufacturer-filter");
const sortOrder = $("#sort-order");
const menuToggle = $("#menu-toggle");
const siteNav = $("#site-nav");
const runtimeGrid = $("#runtime-grid");
const runtimeSearch = $("#runtime-search");
const runtimeFilters = $("#runtime-filters");
const runtimeCatalogSourceList = $("#runtime-catalog-source-list");
let runtimeCatalogSources = [];
let runtimeGroups = [];
let runtimeCategory = "all";
const compareDialog = $("#compare-dialog");
const savedStorageKey = "winlator-mali-saved-devices";

try {
  const stored = JSON.parse(localStorage.getItem(savedStorageKey) || "[]");
  if (Array.isArray(stored)) state.saved = new Set(stored.filter((id) => typeof id === "string"));
} catch {
  state.saved = new Set();
}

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
  const manufacturerMatches = state.manufacturer === "all" || device.manufacturer === state.manufacturer;
  const categoryMatches = state.category === "all" ||
    (state.category === "saved" ? state.saved.has(device.id) : device.recordType === state.category);
  return gpuMatches && manufacturerMatches && categoryMatches && (!query || searchableText(device).includes(query));
}

function addText(parent, tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.textContent = content == null ? "" : String(content);
  parent.append(node);
  return node;
}

function populateManufacturerFilter() {
  const manufacturers = [...new Set(state.devices.map((device) => device.manufacturer).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
  manufacturerFilter.replaceChildren();
  const all = document.createElement("option");
  all.value = "all";
  all.textContent = "All manufacturers";
  manufacturerFilter.append(all);
  for (const manufacturer of manufacturers) {
    const option = document.createElement("option");
    option.value = manufacturer;
    option.textContent = manufacturer;
    manufacturerFilter.append(option);
  }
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
      : "Device report";
  const chip = addText(source, "span", "source-chip source-" + device.recordType, sourceLabel);
  chip.title = device.sourceLabel || "";
  row.append(source);

  const actions = document.createElement("div");
  actions.className = "row-actions";
  const saved = state.saved.has(device.id);
  const save = addText(actions, "button", "row-save", saved ? "★" : "☆");
  save.type = "button";
  save.setAttribute("aria-pressed", String(saved));
  save.setAttribute("aria-label", (saved ? "Remove " : "Save ") + device.name + (saved ? " from saved devices" : " to saved devices"));
  save.title = saved ? "Saved on this device" : "Save this device";
  save.addEventListener("click", () => toggleSaved(device));

  const compared = state.compared.has(device.id);
  const compare = addText(actions, "button", "row-compare", compared ? "Selected" : "Compare");
  compare.type = "button";
  compare.setAttribute("aria-pressed", String(compared));
  compare.setAttribute("aria-label", (compared ? "Remove " : "Add ") + device.name + (compared ? " from" : " to") + " comparison");
  compare.addEventListener("click", () => toggleCompared(device));

  const details = addText(actions, "button", "row-details", "Details");
  details.type = "button";
  details.setAttribute("aria-label", "Open details for " + device.name);
  details.addEventListener("click", () => showDetails(device));
  row.append(actions);

  return row;
}

function render() {
  const visible = state.devices.filter(matches);
  const comparators = {
    number: (a, b) => a.number - b.number,
    name: (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
    manufacturer: (a, b) => a.manufacturer.localeCompare(b.manufacturer, undefined, { sensitivity: "base" }) || a.name.localeCompare(b.name),
    soc: (a, b) => a.soc.localeCompare(b.soc, undefined, { numeric: true, sensitivity: "base" }) || a.name.localeCompare(b.name),
    gpu: (a, b) => a.gpu.localeCompare(b.gpu, undefined, { numeric: true, sensitivity: "base" }) || a.name.localeCompare(b.name)
  };
  visible.sort(comparators[state.sort] || comparators.number);
  const fragment = document.createDocumentFragment();

  for (const device of visible) {
    fragment.append(createDeviceRow(device));
  }

  grid.replaceChildren(fragment);
  updateCategoryUI();
  updateCompareUI();
  $("#visible-count").textContent = String(visible.length);
  $("#results-label").textContent = visible.length === state.devices.length
    ? "Showing all " + state.devices.length + " entries"
    : "Showing " + visible.length + " of " + state.devices.length + " entries";
  $("#empty-state").hidden = visible.length !== 0;
  $(".directory-footnote").hidden = visible.length === 0;
  grid.setAttribute("aria-busy", "false");
}

function showDetails(device) {
  state.activeDevice = device;
  $("#report-copy-status").textContent = "";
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
    link.textContent = "Open source report ↗";
    sources.append(link);
  }

  if (typeof dialog.showModal === "function") dialog.showModal();
}

function updateFilters() {
  state.query = searchInput.value;
  state.gpu = gpuFilter.value;
  state.manufacturer = manufacturerFilter.value;
  state.sort = sortOrder.value;
  render();
}

function clearFilters() {
  searchInput.value = "";
  gpuFilter.value = "all";
  manufacturerFilter.value = "all";
  sortOrder.value = "number";
  state.category = "all";
  updateFilters();
  searchInput.focus();
}

searchInput.addEventListener("input", updateFilters);
gpuFilter.addEventListener("change", updateFilters);
manufacturerFilter.addEventListener("change", updateFilters);
sortOrder.addEventListener("change", updateFilters);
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


function categoryDevices(category) {
  if (category === "all") return state.devices.length;
  if (category === "saved") return state.devices.filter((device) => state.saved.has(device.id)).length;
  return state.devices.filter((device) => device.recordType === category).length;
}

function categoryDescription(category) {
  const descriptions = {
    all: "All devices. Save useful entries to build a shortlist for later.",
    project: "The main Winlator Mali target. This is the project's own focus device, not a general compatibility promise.",
    upstream: "These devices appear in an upstream PanVK community list. That is not the same as a Winlator Mali test.",
    report: "These reports help identify the phone, chipset and GPU. They do not confirm that Winlator or a driver works.",
    saved: "Your personal shortlist. Saved devices are kept only in this browser on this device."
  };
  return descriptions[category] || descriptions.all;
}

function updateCategoryUI() {
  document.querySelectorAll("[data-category]").forEach((button) => {
    const active = button.dataset.category === state.category;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  document.querySelectorAll("[data-category-count]").forEach((node) => {
    node.textContent = String(categoryDevices(node.dataset.categoryCount));
  });
  $("#category-description").textContent = categoryDescription(state.category);
}

function saveSavedDevices() {
  try {
    localStorage.setItem(savedStorageKey, JSON.stringify([...state.saved]));
    return true;
  } catch {
    return false;
  }
}

function toggleSaved(device) {
  if (state.saved.has(device.id)) state.saved.delete(device.id);
  else state.saved.add(device.id);
  const persisted = saveSavedDevices();
  $("#saved-status").textContent = persisted
    ? (state.saved.has(device.id) ? device.name + " saved on this browser." : device.name + " removed from saved devices.")
    : "Your browser blocked saving. This change may not remain after closing the page.";
  render();
}

function updateCompareUI() {
  $("#compare-count").textContent = String(state.compared.size);
  $("#compare-open").disabled = state.compared.size < 2;
  if (state.compared.size === 0) $("#compare-status").textContent = "Select up to 3 devices to compare.";
  else if (state.compared.size === 1) $("#compare-status").textContent = "Choose one more device to compare.";
  else $("#compare-status").textContent = state.compared.size + " devices selected. You can compare up to 3.";
}

function toggleCompared(device) {
  if (state.compared.has(device.id)) {
    state.compared.delete(device.id);
  } else if (state.compared.size >= 3) {
    $("#compare-status").textContent = "You can compare up to 3 devices at a time.";
    return;
  } else {
    state.compared.add(device.id);
  }
  render();
}

function reportTypeLabel(device) {
  return device.recordType === "project" ? "Project target"
    : device.recordType === "upstream" ? "PanVK community report" : "Device report";
}

function openComparison() {
  const selected = state.devices.filter((device) => state.compared.has(device.id));
  if (selected.length < 2 || selected.length > 3) return;
  const wrap = $("#compare-table-wrap");
  wrap.replaceChildren();
  const table = document.createElement("table");
  table.className = "compare-table";
  const head = document.createElement("thead");
  const headRow = document.createElement("tr");
  const blank = document.createElement("th");
  blank.scope = "col";
  blank.textContent = "Details";
  headRow.append(blank);
  selected.forEach((device) => {
    const th = document.createElement("th");
    th.scope = "col";
    th.textContent = device.name;
    headRow.append(th);
  });
  head.append(headRow);
  table.append(head);
  const body = document.createElement("tbody");
  const fields = [
    ["Manufacturer", (d) => d.manufacturer],
    ["System-on-chip", (d) => d.soc],
    ["Mali GPU", (d) => d.gpu],
    ["Category", reportTypeLabel],
    ["Default graphics", (d) => d.defaultGraphicsDriver || "Android System"],
    ["Driver / compatibility status", (d) => d.panvkStatus || "Not specified"],
    ["Notes", (d) => d.note || "No additional notes."]
  ];
  fields.forEach(([label, value]) => {
    const row = document.createElement("tr");
    const th = document.createElement("th");
    th.scope = "row";
    th.textContent = label;
    row.append(th);
    selected.forEach((device) => {
      const td = document.createElement("td");
      td.textContent = value(device);
      row.append(td);
    });
    body.append(row);
  });
  table.append(body);
  wrap.append(table);
  if (typeof compareDialog.showModal === "function") compareDialog.showModal();
}

document.querySelectorAll("[data-category]").forEach((button) => {
  button.addEventListener("click", () => {
    state.category = button.dataset.category;
    render();
  });
});
$("#compare-open").addEventListener("click", openComparison);
$("#compare-close").addEventListener("click", () => compareDialog.close());
$("#compare-done").addEventListener("click", () => compareDialog.close());
compareDialog.addEventListener("click", (event) => {
  if (event.target === compareDialog) compareDialog.close();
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
        data.devices.slice(21).some((device) => device.recordType !== "report")) {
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
    populateReportDeviceOptions();
    populateWorkbenchDeviceOptions();
    $("#hero-total").textContent = String(data.devices.length);
    populateGpuFilter();
    populateManufacturerFilter();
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


const reportForm = $("#report-builder-form");
const reportDevice = $("#report-device");
const reportPreview = $("#report-preview");
const reportPreviewWrap = $("#report-preview-wrap");

function populateReportDeviceOptions() {
  if (!reportDevice) return;
  const current = reportDevice.value;
  reportDevice.replaceChildren();
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "Choose a device…";
  reportDevice.append(placeholder);
  state.devices.forEach((device) => {
    const option = document.createElement("option");
    option.value = device.id;
    option.textContent = String(device.number).padStart(2, "0") + " — " + device.name;
    reportDevice.append(option);
  });
  if (state.devices.some((device) => device.id === current)) reportDevice.value = current;
}

function reportFieldValue(id) {
  return $("#" + id).value.trim();
}

function buildCommunityReport() {
  const device = state.devices.find((item) => item.id === reportDevice.value);
  if (!device) {
    $("#report-builder-status").textContent = "Choose a device from the directory first.";
    return false;
  }

  const lines = [
    "# Winlator Mali test report",
    "",
    "- Date: " + new Date().toISOString().slice(0, 10),
    "- Device: " + device.name + " (#" + device.number + ")",
    "- Manufacturer: " + device.manufacturer,
    "- SoC: " + device.soc,
    "- GPU: " + device.gpu,
    "- Device category: " + (device.recordType === "project" ? "Project target" : device.recordType === "upstream" ? "PanVK community report" : "Device report"),
    "- Application / game: " + reportFieldValue("report-app"),
    "- Android version / build: " + (reportFieldValue("report-android") || "Not provided"),
    "- Winlator Mali build / commit: " + (reportFieldValue("report-build") || "Not provided"),
    "- Runtime / graphics path: " + (reportFieldValue("report-graphics") || "Not provided"),
    "- Test area: " + $("#report-area").value,
    "- Result: " + $("#report-status").value,
    "",
    "## Expected result",
    reportFieldValue("report-expected") || "Not provided",
    "",
    "## Actual result",
    reportFieldValue("report-actual"),
    "",
    "## Evidence / sanitized log notes",
    reportFieldValue("report-evidence") || "Not provided",
    "",
    "## Device-list source",
    ...(device.sourceUrls || []).map((url) => "- " + url),
    "",
    "## Reproducibility reminder",
    "This report describes only the exact device and software configuration above. A device-list entry or upstream community report is not an independent Winlator Mali test."
  ];
  reportPreview.value = lines.join("\n");
  reportPreviewWrap.hidden = false;
  $("#report-builder-status").textContent = "Report generated locally. Review it before sharing.";
  return true;
}

if (reportForm) {
  reportForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!reportForm.reportValidity()) return;
    buildCommunityReport();
  });

  reportForm.addEventListener("reset", () => {
    window.setTimeout(() => {
      reportPreviewWrap.hidden = true;
      reportPreview.value = "";
      $("#report-builder-status").textContent = "Fields cleared. Your information was not uploaded.";
    }, 0);
  });
}

$("#copy-generated-report").addEventListener("click", async () => {
  if (!reportPreview.value) return;
  try {
    if (!navigator.clipboard || !navigator.clipboard.writeText) throw new Error("Clipboard unavailable");
    await navigator.clipboard.writeText(reportPreview.value);
    $("#report-builder-status").textContent = "Report copied to clipboard.";
  } catch {
    reportPreview.focus();
    reportPreview.select();
    $("#report-builder-status").textContent = "Clipboard access was blocked. The report is selected so you can copy it manually.";
  }
});

$("#download-generated-report").addEventListener("click", () => {
  if (!reportPreview.value) return;
  const url = URL.createObjectURL(new Blob([reportPreview.value], { type: "text/markdown;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "winlator-mali-test-report.md";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  $("#report-builder-status").textContent = "Markdown report downloaded. Review it before sharing.";
});

function filteredDevices() {
  const visible = state.devices.filter(matches);
  const compare = {
    number: (a, b) => a.number - b.number,
    name: (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
    manufacturer: (a, b) => a.manufacturer.localeCompare(b.manufacturer, undefined, { sensitivity: "base" }) || a.name.localeCompare(b.name),
    soc: (a, b) => a.soc.localeCompare(b.soc, undefined, { numeric: true, sensitivity: "base" }),
    gpu: (a, b) => a.gpu.localeCompare(b.gpu, undefined, { numeric: true, sensitivity: "base" })
  };
  return visible.sort(compare[state.sort] || compare.number);
}

function csvCell(value) {
  const text = Array.isArray(value) ? value.join(" | ") : String(value ?? "");
  return '"' + text.replace(/"/g, '""') + '"';
}

$("#export-csv").addEventListener("click", () => {
  const rows = [
    ["Number", "Device", "Manufacturer", "SoC", "Mali GPU", "Report type", "Source", "Default graphics", "Driver status", "Notes", "Source URLs"],
    ...filteredDevices().map((d) => [
      d.number, d.name, d.manufacturer, d.soc, d.gpu, d.recordType,
      d.sourceLabel, d.defaultGraphicsDriver, d.panvkStatus, d.note, d.sourceUrls
    ])
  ];
  const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "winlator-mali-device-reports.csv";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
});

function buildDeviceReport(device) {
  return [
    "# " + device.name,
    "",
    "- Directory number: " + device.number,
    "- Manufacturer: " + device.manufacturer,
    "- SoC: " + device.soc,
    "- Mali GPU: " + device.gpu,
    "- Classification: " + (device.recordType === "project" ? "Project target" : device.recordType === "upstream" ? "Upstream PanVK community report" : "Device report"),
    "- Source: " + (device.sourceLabel || "Not specified"),
    "- Default graphics: " + (device.defaultGraphicsDriver || "Android System"),
    "- Driver status: " + (device.panvkStatus || "Not specified"),
    "",
    "## Notes",
    device.note || "No additional notes.",
    "",
    "## Sources",
    ...(device.sourceUrls || []).map((url) => "- " + url)
  ].join("\n");
}

$("#copy-device-report").addEventListener("click", async () => {
  if (!state.activeDevice) return;
  const text = buildDeviceReport(state.activeDevice);
  const status = $("#report-copy-status");
  try {
    if (!navigator.clipboard || !navigator.clipboard.writeText) throw new Error("Clipboard access is unavailable.");
    await navigator.clipboard.writeText(text);
    status.textContent = "Report copied.";
  } catch {
    status.textContent = "Clipboard unavailable. Open a source link to view the report.";
  }
});


function getRuntimeItems() {
  return runtimeGroups.flatMap((group) => group.items.map((item) => ({ ...item, categoryTitle: group.title, categoryId: group.id })));
}

function renderRuntimeFilters() {
  runtimeFilters.replaceChildren();
  const groups = [{ id: "all", title: "All components", items: getRuntimeItems() }, ...runtimeGroups];
  for (const group of groups) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "runtime-filter" + (runtimeCategory === group.id ? " is-active" : "");
    button.dataset.runtimeCategory = group.id;
    button.setAttribute("aria-pressed", String(runtimeCategory === group.id));
    button.append(document.createTextNode(group.title + " "));
    const count = document.createElement("span");
    count.textContent = String(group.items.length);
    button.append(count);
    button.addEventListener("click", () => {
      runtimeCategory = group.id;
      renderRuntimeFilters();
      renderRuntimes();
    });
    runtimeFilters.append(button);
  }
}

function createRuntimeCard(item) {
  const card = document.createElement("article");
  card.className = "runtime-card";
  card.setAttribute("role", "listitem");

  const top = document.createElement("div");
  top.className = "runtime-card-top";
  const category = document.createElement("span");
  category.className = "runtime-category-label";
  category.textContent = item.categoryTitle;
  const status = document.createElement("span");
  status.className = "runtime-status runtime-status-" + item.status;
  status.textContent = item.status_label;
  top.append(category, status);
  card.append(top);

  addText(card, "h3", "", item.name);
  addText(card, "p", "runtime-role", item.role);
  addText(card, "p", "", item.app_integration);
  addText(card, "p", "", "Availability: " + item.package_source);

  const versions = Array.isArray(item.package_versions) ? item.package_versions : [];
  if (versions.length) {
    const versionList = document.createElement("div");
    versionList.className = "runtime-version-list";
    versions.forEach((version) => addText(versionList, "span", "runtime-version", version));
    card.append(versionList);
  }

  const packages = Array.isArray(item.catalog_packages) ? item.catalog_packages : [];
  const packageHeading = addText(card, "strong", "runtime-package-heading",
    packages.length ? "Community packages listed" : "Package availability");
  if (packages.length) {
    const packageList = document.createElement("div");
    packageList.className = "runtime-package-list";
    packages.forEach((pkg) => {
      const packageCard = document.createElement("div");
      packageCard.className = "runtime-package";
      const packageCopy = document.createElement("div");
      packageCopy.className = "runtime-package-copy";
      addText(packageCopy, "strong", "", pkg.name);
      addText(packageCopy, "small", "", pkg.architecture + " · " + pkg.channel);
      addText(packageCopy, "p", "", pkg.note);
      const packageActions = document.createElement("div");
      packageActions.className = "runtime-package-actions";
      const catalog = runtimeCatalogSources.find((source) => source.id === pkg.catalog_id);
      if (catalog) {
        const sourceLink = document.createElement("a");
        sourceLink.href = catalog.repository_url;
        sourceLink.target = "_blank";
        sourceLink.rel = "noopener noreferrer";
        sourceLink.textContent = "Catalog ↗";
        packageActions.append(sourceLink);
      }
      const download = document.createElement("a");
      download.className = "runtime-package-download";
      download.href = pkg.url;
      download.target = "_blank";
      download.rel = "noopener noreferrer";
      download.textContent = pkg.artifact_type === "mali-vulkan-driver" ? "Open driver ZIP ↗" : "Open package ↗";
      packageActions.append(download);
      if (pkg.checksum_url) {
        const checksum = document.createElement("a");
        checksum.href = pkg.checksum_url;
        checksum.target = "_blank";
        checksum.rel = "noopener noreferrer";
        checksum.textContent = "SHA-256 list ↗";
        packageActions.append(checksum);
      }
      packageCard.append(packageCopy, packageActions);
      packageList.append(packageCard);
    });
    card.append(packageHeading, packageList);
  } else {
    packageHeading.classList.add("runtime-package-empty");
    addText(card, "p", "runtime-package-empty-note", "No direct package link is listed here. Check the configured community catalogs for current availability.");
  }

  const notes = Array.isArray(item.notes) ? item.notes : [];
  if (notes.length) {
    const list = document.createElement("ul");
    list.className = "runtime-notes";
    notes.forEach((note) => addText(list, "li", "", note));
    card.append(list);
  }

  const links = document.createElement("div");
  links.className = "runtime-source-links";
  (item.source_urls || []).forEach((url, index) => {
    const link = document.createElement("a");
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = item.source_urls.length > 1 ? "Source " + (index + 1) + " ↗" : "Open upstream source ↗";
    links.append(link);
  });
  card.append(links);
  return card;
}


function renderRuntimeCatalogSources() {
  runtimeCatalogSourceList.replaceChildren();
  runtimeCatalogSources.forEach((source) => {
    const row = document.createElement("article");
    row.className = "runtime-catalog-source";
    const copy = document.createElement("div");
    copy.className = "runtime-catalog-source-copy";
    addText(copy, "strong", "", source.name);
    addText(copy, "small", "", source.app_source);
    addText(copy, "p", "", source.note);
    const actions = document.createElement("div");
    actions.className = "runtime-catalog-source-actions";
    const catalogLink = document.createElement("a");
    catalogLink.href = source.catalog_url;
    catalogLink.target = "_blank";
    catalogLink.rel = "noopener noreferrer";
    catalogLink.textContent = source.id === "fristone-panvk" ? "Browse releases ↗" : "Open contents.json ↗";
    actions.append(catalogLink);
    const repositoryLink = document.createElement("a");
    repositoryLink.href = source.repository_url;
    repositoryLink.target = "_blank";
    repositoryLink.rel = "noopener noreferrer";
    repositoryLink.textContent = "Repository ↗";
    actions.append(repositoryLink);
    row.append(copy, actions);
    runtimeCatalogSourceList.append(row);
  });
}

function renderRuntimes() {
  const query = (runtimeSearch.value || "").trim().toLowerCase();
  const items = getRuntimeItems().filter((item) => {
    const categoryMatches = runtimeCategory === "all" || item.categoryId === runtimeCategory;
    const haystack = [
      item.name, item.role, item.categoryTitle, item.status_label,
      item.app_integration, item.package_source,
      ...(item.package_versions || []), ...(item.notes || []),
      ...(item.catalog_packages || []).flatMap((pkg) => [pkg.name, pkg.architecture, pkg.channel, pkg.note, pkg.catalog_id])
    ].join(" ").toLowerCase();
    return categoryMatches && (!query || haystack.includes(query));
  });

  const fragment = document.createDocumentFragment();
  items.forEach((item) => fragment.append(createRuntimeCard(item)));
  runtimeGrid.replaceChildren(fragment);
  runtimeGrid.setAttribute("aria-busy", "false");
  $("#runtime-results-label").textContent = "Showing " + items.length + " of " + getRuntimeItems().length + " components";
  $("#runtime-total").textContent = String(getRuntimeItems().length);
  if (!items.length) addText(runtimeGrid, "p", "loading-row", "No matching runtime components. Try another category or search.");
}

async function loadRuntimes() {
  try {
    const response = await fetch("./data/runtimes.json", { cache: "no-cache" });
    if (!response.ok) throw new Error("Could not load runtime catalog (HTTP " + response.status + ").");
    const data = await response.json();
    const groups = data.groups;
    const catalogSources = data.catalog_sources;
    if (data.schema_version !== 1 || !Array.isArray(groups) || groups.length !== 4 || !Array.isArray(catalogSources) || catalogSources.length !== 4) {
      throw new Error("Runtime catalog failed its category validation.");
    }
    const items = groups.flatMap((group) => group.items || []);
    const ids = items.map((item) => item.id);
    if (items.length !== 14 || new Set(ids).size !== ids.length) {
      throw new Error("Runtime catalog failed its 14-entry integrity check.");
    }
    const catalogSourceIds = catalogSources.map((source) => source.id);
    if (new Set(catalogSourceIds).size !== catalogSourceIds.length || catalogSources.some((source) =>
      !source.name || !source.app_source || !/^https:\/\//i.test(source.repository_url) || !/^https:\/\//i.test(source.catalog_url))) {
      throw new Error("Runtime catalog source links failed validation.");
    }
    const packages = items.flatMap((item) => item.catalog_packages || []);
    const packageIds = packages.map((pkg) => pkg.id);
    if (new Set(packageIds).size !== packageIds.length || packages.some((pkg) =>
      !pkg.name || !catalogSourceIds.includes(pkg.catalog_id) || !/^https:\/\//i.test(pkg.url) ||
      (pkg.checksum_url && !/^https:\/\//i.test(pkg.checksum_url)))) {
      throw new Error("Runtime package options failed validation.");
    }
    if (items.some((item) => !item.name || !item.role || !item.status_label ||
      !Array.isArray(item.source_urls) ||
      item.source_urls.some((url) => typeof url !== "string" || !/^https:\/\//i.test(url)))) {
      throw new Error("Runtime catalog contains incomplete entries or invalid source links.");
    }
    if (!items.some((item) => item.id === "proton") ||
        !items.some((item) => item.id === "box64") ||
        !items.some((item) => item.id === "wine") ||
        !items.some((item) => item.id === "android-system" && item.recommended_default === true)) {
      throw new Error("Runtime catalog is missing a required runtime or the Android System default.");
    }
    runtimeGroups = groups;
    runtimeCatalogSources = catalogSources;
    renderRuntimeCatalogSources();
    renderRuntimeFilters();
    renderRuntimes();
  } catch (error) {
    runtimeGrid.setAttribute("aria-busy", "false");
    runtimeGrid.replaceChildren();
    runtimeCatalogSourceList.replaceChildren();
    addText(runtimeGrid, "p", "loading-row", error.message + " Please refresh the website.");
    $("#runtime-results-label").textContent = "Runtime catalog unavailable";
    $("#runtime-total").textContent = "—";
  }
}

runtimeSearch.addEventListener("input", renderRuntimes);
loadRuntimes();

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



// ---------------------------------------------------------------------------
// Local workbench: setup planner, diagnostic helper and private test logbook.
// No form in this section sends data to a server.
// ---------------------------------------------------------------------------

const workbenchStorageKey = "winlator-mali-test-history-v1";
const workbenchMaxRecords = 100;
let workbenchRecords = [];

function workbenchText(value, limit = 1200) {
  return typeof value === "string" ? value.trim().slice(0, limit) : "";
}

function safeRecord(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const allowed = ["NOT TESTED", "PASS", "PARTIAL", "FAIL", "BLOCKED"];
  const record = {
    id: workbenchText(raw.id, 80) || (Date.now() + "-" + Math.random().toString(36).slice(2, 8)),
    createdAt: workbenchText(raw.createdAt, 40) || new Date().toISOString(),
    deviceId: workbenchText(raw.deviceId, 120),
    deviceName: workbenchText(raw.deviceName, 160),
    app: workbenchText(raw.app, 120),
    area: workbenchText(raw.area, 100),
    result: allowed.includes(raw.result) ? raw.result : "NOT TESTED",
    build: workbenchText(raw.build, 180),
    graphics: workbenchText(raw.graphics, 180),
    notes: workbenchText(raw.notes, 1200)
  };
  if (!record.deviceName || !record.app || !record.notes) return null;
  return record;
}

try {
  const storedRecords = JSON.parse(localStorage.getItem(workbenchStorageKey) || "[]");
  if (Array.isArray(storedRecords)) {
    workbenchRecords = storedRecords.map(safeRecord).filter(Boolean).slice(0, workbenchMaxRecords);
  }
} catch {
  workbenchRecords = [];
}

function populateWorkbenchDeviceOptions() {
  ["planner-device", "session-device", "preflight-device"].forEach((id) => {
    const select = document.getElementById(id);
    if (!select) return;
    const previous = select.value;
    select.replaceChildren();
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "Choose a device…";
    select.append(placeholder);
    state.devices.forEach((device) => {
      const option = document.createElement("option");
      option.value = device.id;
      option.textContent = String(device.number).padStart(2, "0") + " — " + device.name;
      select.append(option);
    });
    if (state.devices.some((device) => device.id === previous)) select.value = previous;
  });
}

function downloadWorkbenchFile(filename, contents, mimeType) {
  try {
    const blob = new Blob([contents], { type: mimeType || "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
}

async function copyWorkbenchText(contents, statusNode, successMessage) {
  try {
    if (!navigator.clipboard || !navigator.clipboard.writeText) throw new Error("Clipboard access unavailable");
    await navigator.clipboard.writeText(contents);
    statusNode.textContent = successMessage || "Copied to clipboard.";
    return true;
  } catch {
    statusNode.textContent = "Clipboard access was blocked. Select the generated text and copy it manually.";
    return false;
  }
}

function plannerValue(id) {
  const node = document.getElementById(id);
  return node ? node.value.trim() : "";
}

const plannerForm = document.getElementById("planner-form");
const plannerOutputWrap = document.getElementById("planner-output-wrap");
const plannerOutput = document.getElementById("planner-output");

function buildSetupWorksheet() {
  const device = state.devices.find((item) => item.id === plannerValue("planner-device"));
  if (!device) {
    document.getElementById("planner-status").textContent = "Choose a device from the loaded directory.";
    return;
  }

  const app = plannerValue("planner-app");
  if (!app) {
    document.getElementById("planner-status").textContent = "Enter the application or game name.";
    return;
  }

  const layer = plannerValue("planner-layer");
  const translator = plannerValue("planner-translator");
  const driver = plannerValue("planner-driver");
  const api = plannerValue("planner-api");
  const wrapper = plannerValue("planner-wrapper");
  const warnings = [
    "This worksheet records a test plan. It does not install components or certify compatibility.",
    "Verify every architecture and runtime version against the exact Winlator Mali build before changing a container.",
    "Keep a clean baseline and change one variable at a time. Record how to restore the original settings."
  ];

  if (driver === "PanVK CSF research path") {
    warnings.push("PanVK CSF is a research path and is not validated on the Infinix NOTE Edge project target. Confirm the exact GPU ID, kernel interface and userspace driver requirements before any test.");
  } else if (driver === "PanVK Job Manager community build") {
    warnings.push("PanVK Job Manager builds are community driver packages. Check the exact GPU-family list, kernel compatibility and release notes; a GPU-family label alone is not enough.");
  }
  if (layer === "Proton community package") {
    warnings.push("The Proton links in this project are community Winlator packages, not official Valve Android runtime builds. Verify the Android/Bionic package format and source before use.");
  }
  if (api === "Direct3D 12" && wrapper !== "VKD3D / VKD3D-Proton") {
    warnings.push("You selected Direct3D 12 but did not select VKD3D / VKD3D-Proton as the translation layer. Confirm the application's actual graphics API and required path; do not assume this combination is correct.");
  }
  if (["Direct3D 8 / 9", "Direct3D 10 / 11"].includes(api) && wrapper === "VKD3D / VKD3D-Proton") {
    warnings.push("VKD3D is generally associated with Direct3D 12. Check the application's actual API and the intended translation layer before testing.");
  }
  if (driver === "Android System (baseline)") {
    warnings.push("Android System is recorded as the baseline graphics path in this project. This is a reference starting point, not a guarantee that every application will run.");
  }

  const category = device.recordType === "project" ? "Project target"
    : device.recordType === "upstream" ? "Upstream community report" : "Hardware-identification report";
  const lines = [
    "# Winlator Mali setup worksheet",
    "",
    "- Created: " + new Date().toISOString(),
    "- Device: " + device.name,
    "- Manufacturer: " + device.manufacturer,
    "- SoC: " + device.soc,
    "- Mali GPU: " + device.gpu,
    "- Directory category: " + category,
    "- Device note: " + (device.note || "No additional note listed."),
    "- Application / game: " + app,
    "- Application architecture: " + plannerValue("planner-architecture"),
    "- Windows compatibility layer: " + (layer || "Not selected"),
    "- CPU translation component: " + (translator || "Not selected"),
    "- Graphics driver path: " + driver,
    "- Application graphics API: " + api,
    "- Graphics translation layer: " + wrapper,
    "- Resolution / display mode: " + (plannerValue("planner-resolution") || "Not specified"),
    "- Device directory default: " + (device.defaultGraphicsDriver || "Android System"),
    "",
    "## Checks before the test",
    "- [ ] Confirm the application's architecture from a reliable source.",
    "- [ ] Confirm that each selected runtime package matches the app build and Android/Bionic environment.",
    "- [ ] Record the exact runtime versions and source URLs.",
    "- [ ] Keep a clean container or backup before changing runtime or graphics components.",
    "- [ ] Start with the device's normal graphics path unless a specific test requires otherwise.",
    "- [ ] Change only one setting at a time and record the result.",
    "",
    "## Compatibility cautions",
    ...warnings.map((warning) => "- " + warning),
    "",
    "## Additional notes",
    plannerValue("planner-notes") || "Not provided.",
    "",
    "## Test result",
    "Not tested yet. Use the Test History tool after performing the test.",
    "",
    "## Device directory source",
    ...(Array.isArray(device.sourceUrls) ? device.sourceUrls.map((url) => "- " + url) : ["- Source not listed"])
  ];

  plannerOutput.value = lines.join("\n");
  plannerOutputWrap.hidden = false;
  document.getElementById("planner-status").textContent = "Worksheet generated. Review every selected value before using it.";
}

if (plannerForm) {
  plannerForm.addEventListener("submit", (event) => {
    event.preventDefault();
    buildSetupWorksheet();
  });
  plannerForm.addEventListener("reset", () => {
    plannerOutputWrap.hidden = true;
    document.getElementById("planner-status").textContent = "Planner cleared.";
  });
}
document.getElementById("planner-copy").addEventListener("click", () => {
  copyWorkbenchText(plannerOutput.value, document.getElementById("planner-status"), "Worksheet copied.");
});
document.getElementById("planner-download").addEventListener("click", () => {
  const ok = downloadWorkbenchFile("winlator-mali-setup-worksheet.md", plannerOutput.value, "text/markdown;charset=utf-8");
  document.getElementById("planner-status").textContent = ok ? "Worksheet download prepared." : "The browser could not create the download. Copy the worksheet instead.";
});

// Symptom-first diagnostic helper.
const diagnosticGuides = {
  startup: {
    title: "App or container will not start",
    checks: [
      "Separate container startup from application startup: record which one fails first.",
      "Check whether another known-good application opens in the same container.",
      "Confirm the app's CPU architecture and the selected Wine / CPU translation versions.",
      "Capture the first relevant error line and the exact build identifier.",
      "Try a clean test container only after preserving the original container and its data."
    ],
    capture: ["Container start result", "Application architecture", "Wine and Box64 / FEXCore versions", "First error line"]
  },
  "black-screen": {
    title: "Black screen or missing window",
    checks: [
      "Record whether the process remains open and whether audio or input still responds.",
      "Write down the selected graphics driver, renderer, wrapper and display mode.",
      "Compare against the normal Android System graphics path in a separate clean test.",
      "Capture the affected screen and the relevant graphics log; do not switch several drivers at once."
    ],
    capture: ["Process still running or exited", "Renderer and graphics wrapper", "Resolution and window mode", "Screenshot and log excerpt"]
  },
  graphics: {
    title: "Visual glitches or missing textures",
    checks: [
      "Record the exact scene and whether the problem appears every time.",
      "Identify the application's Direct3D / OpenGL / Vulkan API where known.",
      "Record the graphics driver, translation layer and exact versions.",
      "Compare one graphics setting at a time and keep the baseline result."
    ],
    capture: ["GPU and driver path", "Graphics API and wrapper", "Exact affected scene", "Screenshot and repeatability"]
  },
  performance: {
    title: "Stuttering or inconsistent performance",
    checks: [
      "Repeat the same scene with the same resolution, frame cap and container settings.",
      "Record average FPS only when measured, and note whether frame pacing is steady.",
      "Note whether the issue occurs immediately or only after the device has been running for a while.",
      "Close unrelated background tasks normally and repeat the same controlled test; avoid changing multiple settings together."
    ],
    capture: ["Resolution and frame-rate cap", "Measured FPS and measurement method", "Scene and test duration", "Runtime versions and observed device state"]
  },
  "input-audio": {
    title: "Audio or controller input is missing",
    checks: [
      "Test audio and input separately so one failure does not hide the other.",
      "Record the selected audio backend and output route where available.",
      "Check whether keyboard, touch and controller input behave differently.",
      "Compare a second application and capture the exact button or audio path that fails."
    ],
    capture: ["Audio backend and output route", "Input device and connection type", "Application-specific or system-wide", "Steps to reproduce"]
  },
  download: {
    title: "Runtime package download or installation fails",
    checks: [
      "Confirm the release still exists at the upstream source and note its publication version.",
      "Check that the package is intended for the app's Android/Bionic environment and target architecture.",
      "Compare the downloaded file's SHA-256 with a checksum published by the trusted release source, when available.",
      "Keep the original package and error details; do not install a renamed or unexplained file."
    ],
    capture: ["Upstream release URL", "Package name and architecture", "SHA-256 result if supplied", "Exact download or import error"]
  },
  restart: {
    title: "It works once, then fails after restart",
    checks: [
      "Record whether the container and application were closed normally.",
      "Compare the runtime versions and settings before and after the successful run.",
      "Check whether the issue also occurs after a normal app restart without changing settings.",
      "Keep a copy of the original logs and avoid deleting the prefix before preserving needed data."
    ],
    capture: ["Last known-good build and settings", "Shutdown sequence", "First failing restart log", "Whether a second clean test reproduces it"]
  }
};

let activeDiagnostic = null;
function renderDiagnosticGuide() {
  const key = document.getElementById("diagnosis-symptom").value;
  const output = document.getElementById("diagnostic-output");
  const copyButton = document.getElementById("diagnostic-copy");
  output.replaceChildren();
  activeDiagnostic = diagnosticGuides[key] || null;
  copyButton.disabled = !activeDiagnostic;
  document.getElementById("diagnostic-status").textContent = "";
  if (!activeDiagnostic) {
    addText(output, "p", "empty-history", "Choose a symptom to see the checks.");
    return;
  }
  addText(output, "h4", "", activeDiagnostic.title);
  addText(output, "strong", "diagnostic-subheading", "Checks to work through");
  const checks = document.createElement("ol");
  activeDiagnostic.checks.forEach((item) => addText(checks, "li", "", item));
  output.append(checks);
  addText(output, "strong", "diagnostic-subheading", "Useful evidence to record");
  const capture = document.createElement("ul");
  activeDiagnostic.capture.forEach((item) => addText(capture, "li", "", item));
  output.append(capture);
  addText(output, "p", "fine-print", "These checks help organize evidence. They are not a guaranteed fix for every device or application.");
}

document.getElementById("diagnosis-symptom").addEventListener("change", renderDiagnosticGuide);
document.getElementById("diagnostic-copy").addEventListener("click", () => {
  if (!activeDiagnostic) return;
  const text = [
    "# Winlator Mali diagnostic checklist",
    "",
    activeDiagnostic.title,
    "",
    "## Checks",
    ...activeDiagnostic.checks.map((item, index) => (index + 1) + ". " + item),
    "",
    "## Evidence to record",
    ...activeDiagnostic.capture.map((item) => "- " + item)
  ].join("\n");
  copyWorkbenchText(text, document.getElementById("diagnostic-status"), "Diagnostic checklist copied.");
});

// Test history is stored locally and capped to the latest 100 records.
function persistWorkbenchRecords() {
  try {
    localStorage.setItem(workbenchStorageKey, JSON.stringify(workbenchRecords));
    return true;
  } catch {
    return false;
  }
}

function renderWorkbenchRecords() {
  const list = document.getElementById("session-history");
  const count = document.getElementById("session-count");
  const exportJson = document.getElementById("session-export-json");
  const exportCsv = document.getElementById("session-export-csv");
  const clear = document.getElementById("session-clear");
  list.replaceChildren();
  count.textContent = workbenchRecords.length + (workbenchRecords.length === 1 ? " record" : " records");
  exportJson.disabled = workbenchRecords.length === 0;
  exportCsv.disabled = workbenchRecords.length === 0;
  clear.disabled = workbenchRecords.length === 0;

  if (!workbenchRecords.length) {
    addText(list, "p", "empty-history", "Your saved test records will appear here.");
    return;
  }

  workbenchRecords.forEach((record) => {
    const card = document.createElement("article");
    card.className = "session-card";
    const head = document.createElement("div");
    head.className = "session-card-heading";
    const title = document.createElement("div");
    addText(title, "h4", "", record.app);
    addText(title, "small", "", record.deviceName + " · " + new Date(record.createdAt).toLocaleString());
    const status = addText(head, "span", "session-result session-result-" + record.result.toLowerCase().replaceAll(" ", "-"), record.result);
    head.append(title, status);
    card.append(head);

    const details = document.createElement("div");
    details.className = "session-card-details";
    [
      ["Test area", record.area],
      ["Build / runtimes", record.build || "Not recorded"],
      ["Graphics path", record.graphics || "Not recorded"]
    ].forEach(([label, value]) => {
      const item = document.createElement("div");
      addText(item, "span", "", label);
      addText(item, "strong", "", value);
      details.append(item);
    });
    card.append(details);
    addText(card, "p", "session-notes", record.notes);

    const actions = document.createElement("div");
    actions.className = "session-card-actions";
    const remove = addText(actions, "button", "text-link", "Delete record");
    remove.type = "button";
    remove.addEventListener("click", () => {
      workbenchRecords = workbenchRecords.filter((item) => item.id !== record.id);
      const saved = persistWorkbenchRecords();
      renderWorkbenchRecords();
      document.getElementById("session-history-status").textContent = saved
        ? "Record deleted from this browser."
        : "Record removed from this page, but browser storage could not be updated.";
    });
    card.append(actions);
    list.append(card);
  });
}

document.getElementById("session-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const device = state.devices.find((item) => item.id === document.getElementById("session-device").value);
  const app = workbenchText(document.getElementById("session-app").value, 120);
  const notes = workbenchText(document.getElementById("session-notes").value, 1200);
  if (!device || !app || !notes) {
    document.getElementById("session-status").textContent = "Choose a directory device, enter an application and describe the observed result.";
    return;
  }

  const record = safeRecord({
    id: Date.now() + "-" + Math.random().toString(36).slice(2, 8),
    createdAt: new Date().toISOString(),
    deviceId: device.id,
    deviceName: device.name,
    app,
    area: document.getElementById("session-area").value,
    result: document.getElementById("session-result").value,
    build: document.getElementById("session-build").value,
    graphics: document.getElementById("session-graphics").value,
    notes
  });
  if (!record) {
    document.getElementById("session-status").textContent = "The record is incomplete. Check the required fields.";
    return;
  }
  workbenchRecords = [record, ...workbenchRecords.filter((item) => item.id !== record.id)].slice(0, workbenchMaxRecords);
  const saved = persistWorkbenchRecords();
  renderWorkbenchRecords();
  document.getElementById("session-status").textContent = saved
    ? "Test record saved in this browser. Export a backup to move it to another device."
    : "Record added for this page, but browser storage is unavailable. Export it before closing this page.";
  document.getElementById("session-history-status").textContent = "";
  event.target.reset();
});

document.getElementById("session-export-json").addEventListener("click", () => {
  const ok = downloadWorkbenchFile("winlator-mali-test-history.json", JSON.stringify({
    format: "winlator-mali-test-history",
    version: 1,
    exportedAt: new Date().toISOString(),
    records: workbenchRecords
  }, null, 2), "application/json;charset=utf-8");
  document.getElementById("session-history-status").textContent = ok ? "JSON backup prepared." : "Could not create the backup download.";
});

function csvValue(value) {
  return '"' + String(value == null ? "" : value).replace(/"/g, '""') + '"';
}
document.getElementById("session-export-csv").addEventListener("click", () => {
  const columns = ["createdAt", "deviceName", "app", "area", "result", "build", "graphics", "notes"];
  const rows = [columns.join(",")].concat(workbenchRecords.map((record) => columns.map((key) => csvValue(record[key])).join(",")));
  const ok = downloadWorkbenchFile("winlator-mali-test-history.csv", rows.join("\n"), "text/csv;charset=utf-8");
  document.getElementById("session-history-status").textContent = ok ? "CSV export prepared." : "Could not create the CSV download.";
});

document.getElementById("session-clear").addEventListener("click", () => {
  if (!workbenchRecords.length || !window.confirm("Delete all locally saved Winlator Mali test records from this browser? Export a backup first if you need one.")) return;
  workbenchRecords = [];
  const saved = persistWorkbenchRecords();
  renderWorkbenchRecords();
  document.getElementById("session-history-status").textContent = saved
    ? "All local test records were cleared."
    : "Records were cleared from this page, but browser storage could not be updated.";
});

document.getElementById("session-import-file").addEventListener("change", async (event) => {
  const file = event.target.files && event.target.files[0];
  if (!file) return;
  const status = document.getElementById("session-history-status");
  try {
    if (file.size > 1024 * 1024) throw new Error("Backup file is larger than 1 MiB.");
    const parsed = JSON.parse(await file.text());
    const incoming = Array.isArray(parsed) ? parsed : parsed.records;
    if (!Array.isArray(incoming)) throw new Error("This file does not contain a test-record list.");
    if (incoming.length > 1000) throw new Error("The backup contains too many records.");
    const valid = incoming.map(safeRecord).filter(Boolean);
    if (!valid.length && incoming.length) throw new Error("No valid test records were found.");
    const byId = new Map(workbenchRecords.map((record) => [record.id, record]));
    valid.forEach((record) => byId.set(record.id, record));
    workbenchRecords = [...byId.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, workbenchMaxRecords);
    const saved = persistWorkbenchRecords();
    renderWorkbenchRecords();
    status.textContent = "Imported " + valid.length + " valid record(s)" + (saved ? " and merged them into this browser's history." : "; browser storage is unavailable, so export the merged list now.");
  } catch (error) {
    status.textContent = "Import failed: " + error.message;
  } finally {
    event.target.value = "";
  }
});

renderWorkbenchRecords();


// Compatibility pre-flight: consistency checks and missing-evidence prompts only.
const preflightForm = document.getElementById("preflight-form");
const preflightResults = document.getElementById("preflight-results");
const preflightReport = document.getElementById("preflight-report");
let latestPreflightReport = "";

function runPreflightCheck() {
  const value = (id) => document.getElementById(id).value;
  const device = state.devices.find((item) => item.id === value("preflight-device"));
  if (!device) {
    document.getElementById("preflight-status").textContent = "Choose a device from the loaded directory.";
    return;
  }

  const architecture = value("preflight-architecture");
  const api = value("preflight-api");
  const wrapper = value("preflight-wrapper");
  const translator = value("preflight-translator");
  const driver = value("preflight-driver");
  const warnings = [];
  const completed = [];

  if (architecture === "Not confirmed" || architecture === "Multiple architectures") {
    warnings.push(["RESEARCH", "Application architecture is not pinned to one target. Check the publisher's requirements before selecting a CPU translation path."]);
  } else {
    completed.push(["CHECKED", "Application architecture recorded as " + architecture + ". Confirm it against the publisher's documentation."]);
  }

  if (architecture === "x86-64" && translator === "Not selected") {
    warnings.push(["MISSING", "A CPU translation component has not been selected for this x86-64 application plan. Check the exact app build and its supported translation path."]);
  } else if (architecture === "x86 (32-bit)") {
    warnings.push(["VERIFY", "Confirm how the exact Winlator Mali build handles 32-bit x86 code. Do not assume that choosing a 64-bit translator alone covers every 32-bit requirement."]);
  } else if (architecture === "ARM64 / ARM64EC" && translator !== "Not selected") {
    warnings.push(["REVIEW", "Confirm that the selected x86 translation component is actually required for this ARM64 / ARM64EC application."]);
  } else if (translator !== "Not selected") {
    completed.push(["RECORDED", "CPU translation selection recorded as " + translator + ". This does not verify its version or compatibility."]);
  } else {
    warnings.push(["MISSING", "No CPU translation component is recorded. Check whether this application needs one in the selected runtime."]);
  }

  if (api === "Direct3D 12" && wrapper !== "VKD3D / VKD3D-Proton") {
    warnings.push(["MISMATCH", "The selected API is Direct3D 12, but the selected wrapper is not VKD3D / VKD3D-Proton. Verify the application's actual API and its documented translation path."]);
  } else if (api === "Direct3D 7" && !["D7VK", "WineD3D"].includes(wrapper)) {
    warnings.push(["MISMATCH", "The selected API is Direct3D 7. Check whether D7VK or the application's documented WineD3D path is appropriate; the current wrapper selection does not match that common route."]);
  } else if (["Direct3D 8 / 9", "Direct3D 10 / 11"].includes(api) && !["DXVK", "WineD3D"].includes(wrapper)) {
    warnings.push(["MISMATCH", "The selected API is Direct3D 8–11. Check whether DXVK or WineD3D is the intended path; the chosen wrapper is not the usual pairing for this API range."]);
  } else if (api === "Direct3D 12") {
    completed.push(["PAIRING", "Direct3D 12 and VKD3D are paired in this plan. This is a configuration consistency check, not a device compatibility result."]);
  } else if (api === "Direct3D 7" && ["D7VK", "WineD3D"].includes(wrapper)) {
    completed.push(["PAIRING", "Direct3D 7 and the selected wrapper are a plausible route to investigate. Check the exact application and package notes."]);
  } else if (["Direct3D 8 / 9", "Direct3D 10 / 11"].includes(api) && ["DXVK", "WineD3D"].includes(wrapper)) {
    completed.push(["PAIRING", "The selected wrapper is a common route for this Direct3D range. Confirm version requirements and renderer support."]);
  } else if (["OpenGL", "Vulkan"].includes(api)) {
    if (["DXVK", "VKD3D / VKD3D-Proton", "D7VK"].includes(wrapper)) {
      warnings.push(["REVIEW", "The chosen API is " + api + ", while the selected wrapper translates a Direct3D path. Confirm which graphics API the application actually uses."]);
    } else {
      completed.push(["API", "The selected API is " + api + ". Record the actual renderer and extension requirements during testing."]);
    }
  } else {
    warnings.push(["RESEARCH", "Graphics API or wrapper pairing is not fully specified. Check the application's documentation before testing."]);
  }

  if (driver === "PanVK CSF research path") {
    warnings.push(["CAUTION", "PanVK CSF is a research driver path. It is not a validated compatibility result for this device; keep Android System as the baseline and verify exact GPU, kernel and userspace requirements."]);
  } else if (driver === "PanVK Job Manager community build") {
    warnings.push(["CAUTION", "PanVK Job Manager is a community driver path. Check the exact GPU-family list, kernel interface, release notes and checksum before considering an import."]);
  } else if (driver === "Vortek / Gladio path") {
    warnings.push(["REVIEW", "Vortek / Gladio behavior depends on the host graphics API and device integration. Record the exact build and verify the path on the target device."]);
  } else if (driver === "Android System (baseline)") {
    completed.push(["BASELINE", "Android System is selected as the baseline graphics path."]);
  } else {
    warnings.push(["MISSING", "Graphics driver path is not confirmed. Record the exact active driver before testing."]);
  }

  const evidenceChecks = [
    ["SOURCE", "Application requirements checked", document.getElementById("preflight-source").checked],
    ["BACKUP", "Clean container or restore path prepared", document.getElementById("preflight-backup").checked],
    ["LOGS", "Relevant logs can be collected", document.getElementById("preflight-logs").checked]
  ];
  evidenceChecks.forEach(([tag, label, checked]) => {
    if (checked) completed.push([tag, label + "."]);
    else warnings.push(["TODO", label + " — mark this only after it is actually prepared."]);
  });

  const resultList = document.getElementById("preflight-result-list");
  resultList.replaceChildren();
  const allRows = warnings.map((item) => ({kind:"warning", tag:item[0], text:item[1]}))
    .concat(completed.map((item) => ({kind:"good", tag:item[0], text:item[1]})));
  allRows.forEach((item) => {
    const row = document.createElement("div");
    row.className = "preflight-result-item " + (item.kind === "warning" ? "is-warning" : "is-good");
    addText(row, "span", "", item.tag);
    addText(row, "p", "", item.text);
    resultList.append(row);
  });

  const resultTitle = document.getElementById("preflight-result-title");
  const resultSummary = document.getElementById("preflight-result-summary");
  const resultLabel = document.getElementById("preflight-result-label");
  resultTitle.textContent = warnings.length ? "Review before testing" : "Preparation checks recorded";
  resultSummary.textContent = completed.length + " recorded checks · " + warnings.length + " items to review";
  resultLabel.textContent = warnings.length ? "REVIEW" : "CHECKS RECORDED";
  resultLabel.className = "preflight-result-label " + (warnings.length ? "has-warnings" : "ready-checks");

  const category = device.recordType === "project" ? "Project target"
    : device.recordType === "upstream" ? "Upstream community report" : "Hardware-identification report";
  latestPreflightReport = [
    "# Winlator Mali compatibility pre-flight",
    "",
    "- Date: " + new Date().toISOString(),
    "- Device: " + device.name,
    "- SoC: " + device.soc,
    "- GPU: " + device.gpu,
    "- Directory record type: " + category,
    "- Application architecture: " + architecture,
    "- Graphics API: " + api,
    "- Graphics wrapper: " + wrapper,
    "- CPU translation: " + translator,
    "- Mali graphics path: " + driver,
    "",
    "## Items to review",
    ...(warnings.length ? warnings.map((item) => "- [" + item[0] + "] " + item[1]) : ["- No automated consistency warning was raised."]),
    "",
    "## Recorded checks",
    ...(completed.length ? completed.map((item) => "- [" + item[0] + "] " + item[1]) : ["- None recorded."]),
    "",
    "## Scope",
    "This is a planning and consistency report, not a compatibility certification, benchmark, driver detector or package verifier.",
    "",
    "## Device source links",
    ...(Array.isArray(device.sourceUrls) ? device.sourceUrls.map((url) => "- " + url) : ["- No source link listed"])
  ].join("\n");

  preflightReport.value = latestPreflightReport;
  preflightReport.hidden = true;
  preflightResults.hidden = false;
  document.getElementById("preflight-status").textContent = warnings.length
    ? "Pre-flight finished. Review the cautions and missing evidence below."
    : "Pre-flight finished. Your selected checks are recorded; compatibility is still unverified.";
}

preflightForm.addEventListener("submit", (event) => {
  event.preventDefault();
  runPreflightCheck();
});
preflightForm.addEventListener("reset", () => {
  preflightResults.hidden = true;
  document.getElementById("preflight-status").textContent = "Pre-flight check reset.";
  latestPreflightReport = "";
});
document.getElementById("preflight-copy").addEventListener("click", async () => {
  const ok = await copyWorkbenchText(latestPreflightReport, document.getElementById("preflight-status"), "Pre-flight report copied.");
  if (!ok) {
    preflightReport.hidden = false;
    preflightReport.focus();
    preflightReport.select();
  }
});
document.getElementById("preflight-download").addEventListener("click", () => {
  const ok = downloadWorkbenchFile("winlator-mali-preflight.md", latestPreflightReport, "text/markdown;charset=utf-8");
  document.getElementById("preflight-status").textContent = ok ? "Pre-flight report download prepared." : "Could not create the download. Copy the report instead.";
});

// Reading progress and quick return-to-top control.
const progressBar = document.getElementById("reading-progress-bar");
const backToTop = document.getElementById("back-to-top-fab");
let scrollUpdatePending = false;
function updateReadingControls() {
  const scrollingRange = document.documentElement.scrollHeight - window.innerHeight;
  const progress = scrollingRange > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollingRange)) : 0;
  progressBar.style.transform = "scaleX(" + progress + ")";
  backToTop.classList.toggle("is-visible", window.scrollY > 520);
  scrollUpdatePending = false;
}
window.addEventListener("scroll", () => {
  if (scrollUpdatePending) return;
  scrollUpdatePending = true;
  window.requestAnimationFrame(updateReadingControls);
}, { passive: true });
window.addEventListener("resize", updateReadingControls, { passive: true });
backToTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
updateReadingControls();


// Winlator Lab entry/exit: logo tap fades between the home site and hidden Lab.
const labEntry = document.getElementById("lab-entry");
const winlatorLab = document.getElementById("winlator-lab");
const labExit = document.getElementById("lab-exit");
const labReturnHome = document.getElementById("lab-return-home");
let labCloseTimer = null;
let labReturnFocus = null;

function enterWinlatorLab() {
  if (!winlatorLab || !labEntry || winlatorLab.classList.contains("is-active")) return;
  if (labCloseTimer) {
    window.clearTimeout(labCloseTimer);
    labCloseTimer = null;
  }
  labReturnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : labEntry;
  winlatorLab.hidden = false;
  winlatorLab.setAttribute("aria-hidden", "false");
  document.body.classList.add("lab-open");
  labEntry.setAttribute("aria-expanded", "true");
  window.requestAnimationFrame(() => {
    winlatorLab.classList.add("is-active");
    labExit.focus({ preventScroll: true });
  });
}

function exitWinlatorLab() {
  if (!winlatorLab || winlatorLab.hidden || !winlatorLab.classList.contains("is-active")) return;
  winlatorLab.classList.remove("is-active");
  winlatorLab.setAttribute("aria-hidden", "true");
  document.body.classList.remove("lab-open");
  labEntry.setAttribute("aria-expanded", "false");
  labCloseTimer = window.setTimeout(() => {
    winlatorLab.hidden = true;
    labCloseTimer = null;
    if (labReturnFocus && labReturnFocus.isConnected) {
      labReturnFocus.focus({ preventScroll: true });
    } else {
      labEntry.focus({ preventScroll: true });
    }
  }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 20 : 420);
}

labEntry.addEventListener("click", enterWinlatorLab);
labExit.addEventListener("click", exitWinlatorLab);
labReturnHome.addEventListener("click", exitWinlatorLab);

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !winlatorLab.hidden) {
    event.preventDefault();
    exitWinlatorLab();
  }
});

// Secret messages rotate locally. The supplied user message is first and unchanged.
const labMessages = [
  { text: "You found this? You're awesome. Also you're cool, User.", author: "A NOTE FROM THE COMMUNITY" },
  { text: "One clean baseline beats five mystery tweaks.", author: "A DEBUGGING REMINDER" },
  { text: "A black screen is a clue, not a verdict. Check the logs.", author: "FROM THE TROUBLESHOOTING DESK" },
  { text: "Make every test repeatable. Future you will appreciate it.", author: "FROM THE LAB ARCHIVE" },
  { text: "A package that installs is only the beginning of the test.", author: "A RUNTIME REMINDER" },
  { text: "Keep experimenting. Keep your backups. Keep your notes.", author: "FROM WINLATOR MALI" }
];
let currentLabMessage = 0;
function nextSecretMessage() {
  currentLabMessage = (currentLabMessage + 1) % labMessages.length;
  const message = labMessages[currentLabMessage];
  const textNode = document.getElementById("lab-message-text");
  textNode.classList.add("is-changing");
  window.setTimeout(() => {
    textNode.textContent = message.text;
    document.getElementById("lab-message-author").textContent = message.author;
    textNode.classList.remove("is-changing");
  }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 150);
}
document.getElementById("lab-next-message").addEventListener("click", nextSecretMessage);

// Three-question runtime challenge. Answers are educational, not a compatibility test.
const labQuestions = [
  {
    question: "Which component provides Windows API compatibility?",
    options: ["Wine", "Box64", "PanVK"],
    answer: 0,
    correct: "Correct. Wine provides the Windows API compatibility layer.",
    wrong: "Not quite. Wine is the Windows API compatibility layer."
  },
  {
    question: "What is Box64 mainly designed to run on a supported 64-bit ARM Linux host?",
    options: ["x86-64 Linux programs", "Android APKs", "Mali GPU firmware"],
    answer: 0,
    correct: "Correct. Box64 translates x86-64 Linux programs for supported non-x86-64 hosts.",
    wrong: "Not quite. Box64 is for x86-64 Linux programs on supported non-x86-64 systems."
  },
  {
    question: "Proton is Valve's compatibility tool intended for use with which client?",
    options: ["Steam", "A standalone Android launcher", "The Android system settings"],
    answer: 0,
    correct: "Correct. Proton is Valve's Steam Play compatibility tool based on Wine and additional components.",
    wrong: "Not quite. Valve describes Proton as a compatibility tool for Steam Play."
  }
];
let labQuestionIndex = 0;
let labScore = 0;
let labAnswered = false;

function renderMiniChallenge() {
  const question = labQuestions[labQuestionIndex];
  const options = document.getElementById("lab-answer-grid");
  document.getElementById("lab-question-count").textContent =
    "QUESTION " + String(labQuestionIndex + 1).padStart(2, "0") + " / " + String(labQuestions.length).padStart(2, "0");
  document.getElementById("lab-question").textContent = question.question;
  document.getElementById("lab-score").textContent = "SCORE " + labScore + " / " + labQuestions.length;
  document.getElementById("lab-challenge-progress").style.width =
    ((labQuestionIndex + (labAnswered ? 1 : 0)) / labQuestions.length * 100) + "%";
  document.getElementById("lab-answer-feedback").textContent = "Choose an answer to continue.";
  document.getElementById("lab-answer-feedback").className = "lab-answer-feedback";
  const next = document.getElementById("lab-next-question");
  next.disabled = true;
  next.textContent = labQuestionIndex === labQuestions.length - 1 ? "See result" : "Next question →";
  options.replaceChildren();
  question.options.forEach((label, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "lab-answer";
    button.dataset.answer = String(index);
    button.textContent = label;
    button.addEventListener("click", () => answerMiniChallenge(index));
    options.append(button);
  });
  labAnswered = false;
}

function answerMiniChallenge(choice) {
  if (labAnswered) return;
  labAnswered = true;
  const question = labQuestions[labQuestionIndex];
  const correct = choice === question.answer;
  if (correct) labScore += 1;
  document.querySelectorAll("#lab-answer-grid .lab-answer").forEach((button, index) => {
    button.disabled = true;
    if (index === question.answer) button.classList.add("is-correct");
    else if (index === choice) button.classList.add("is-wrong");
  });
  const feedback = document.getElementById("lab-answer-feedback");
  feedback.textContent = correct ? question.correct : question.wrong;
  feedback.classList.add(correct ? "is-correct" : "is-wrong");
  document.getElementById("lab-score").textContent = "SCORE " + labScore + " / " + labQuestions.length;
  document.getElementById("lab-challenge-progress").style.width =
    ((labQuestionIndex + 1) / labQuestions.length * 100) + "%";
  document.getElementById("lab-next-question").disabled = false;
}

function advanceMiniChallenge() {
  if (!labAnswered) return;
  if (labQuestionIndex < labQuestions.length - 1) {
    labQuestionIndex += 1;
    renderMiniChallenge();
    return;
  }

  const options = document.getElementById("lab-answer-grid");
  options.replaceChildren();
  document.getElementById("lab-question-count").textContent = "CHALLENGE COMPLETE";
  document.getElementById("lab-question").textContent =
    labScore === 3 ? "Perfect run. Runtime knowledge unlocked." :
    labScore === 2 ? "Nice work. You know your runtime layers." :
    "Good first run. The Lab notes have the answers.";
  const feedback = document.getElementById("lab-answer-feedback");
  feedback.textContent = "Final score: " + labScore + " / " + labQuestions.length + ". Run it again whenever you want.";
  feedback.className = "lab-answer-feedback is-correct";
  document.getElementById("lab-challenge-progress").style.width = "100%";
  const next = document.getElementById("lab-next-question");
  next.disabled = false;
  next.textContent = "Try again";
  next.dataset.restart = "true";
}

document.getElementById("lab-next-question").addEventListener("click", () => {
  const next = document.getElementById("lab-next-question");
  if (next.dataset.restart === "true") {
    labQuestionIndex = 0;
    labScore = 0;
    next.dataset.restart = "false";
    renderMiniChallenge();
    return;
  }
  advanceMiniChallenge();
});
renderMiniChallenge();
