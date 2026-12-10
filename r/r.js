"use strict";
// Permanent card link: https://dftar.github.io/r/#CODE (8 characters, no 0/O/1/I).
// The code stays after "#", so it is never sent to any server.
// V1.1: fill FORWARD with the form address; "{code}" is replaced by the teacher's code.
// Moving to an own domain/server later: point FORWARD there, old printed cards keep working.
const FORWARD = "";
const PATTERN = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/;

function show() {
  let code = "";
  try { code = decodeURIComponent(location.hash.slice(1)).trim().toUpperCase(); } catch (e) { code = ""; }
  const valid = PATTERN.test(code);
  document.getElementById("bad").hidden = valid;
  document.getElementById("ok").hidden = !valid;
  document.getElementById("code").textContent = valid ? code : "";
  if (valid && FORWARD) {
    document.getElementById("wait").hidden = true;
    document.getElementById("go").hidden = false;
    location.replace(FORWARD.replace("{code}", encodeURIComponent(code)));
  }
}

document.addEventListener("DOMContentLoaded", show);
window.addEventListener("hashchange", show);
