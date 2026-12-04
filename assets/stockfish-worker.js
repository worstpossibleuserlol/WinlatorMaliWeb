"use strict";

const STOCKFISH_BASE = "https://cdn.jsdelivr.net/npm/stockfish@19.0.1/bin/";
self.Module = self.Module || {};
self.Module.locateFile = function (path) {
  if (String(path).endsWith(".wasm")) {
    return STOCKFISH_BASE + "stockfish-19-lite-single.wasm";
  }
  return STOCKFISH_BASE + path;
};

try {
  importScripts(STOCKFISH_BASE + "stockfish-19-lite-single.js");
} catch (error) {
  self.postMessage("error " + (error && error.message ? error.message : String(error)));
}