"use strict";
const link = document.getElementById("download");
const retry = document.getElementById("retry");
const statusLine = document.getElementById("status");
const help = document.getElementById("help");
const missing = "Откройте полную ссылку из сообщения владельца Pirate. Если она обрезана, попросите прислать её ещё раз.";
let sequence = 0;
let objectURL;
let controller;

async function unlock() {
  const request = ++sequence;
  const focus = document.activeElement === retry;
  controller?.abort();
  controller = new AbortController();
  if (objectURL) URL.revokeObjectURL(objectURL);
  link.removeAttribute("href");
  link.hidden = retry.hidden = help.hidden = true;
  const fragment = location.hash.slice(1);
  if (!/^[\w-]{43}$/.test(fragment)) {
    statusLine.textContent = missing;
    return;
  }
  if (!window.crypto?.subtle) {
    statusLine.textContent = "Откройте ссылку в актуальной версии Edge или Chrome.";
    return;
  }
  statusLine.textContent = "Готовим установщик…";
  const signal = controller.signal;
  const timeout = setTimeout(() => { if (request === sequence) controller.abort(); }, 90000);
  try {
    const response = await fetch("./setup.bin", {signal, credentials:"omit", cache:"no-cache", redirect:"error"});
    if (!response.ok) throw Error();
    const file = new Uint8Array(await response.arrayBuffer());
    const raw = Uint8Array.from(atob(fragment.replace(/-/g,"+").replace(/_/g,"/")+"="), c=>c.charCodeAt(0));
    const key = await crypto.subtle.importKey("raw",raw,"AES-GCM",false,["decrypt"]);
    const data = await crypto.subtle.decrypt({
      name:"AES-GCM",iv:file.slice(0,12),additionalData:new TextEncoder().encode(link.download)
    },key,file.subarray(12));
    if (request!==sequence) return;
    objectURL = URL.createObjectURL(new Blob([data],{type:"application/octet-stream"}));
    link.href = objectURL;
    link.hidden = help.hidden = false;
    const size = (data.byteLength/1e6).toFixed(1).replace(".",",");
    statusLine.textContent = size+" МБ · Для установки понадобится интернет. Вход в GitHub не требуется.";
    if (focus) link.focus();
  } catch (error) {
    if (request!==sequence) return;
    statusLine.textContent = error.name==="OperationError" ? missing : "Не удалось получить установщик. Проверьте соединение и попробуйте ещё раз.";
    retry.hidden=false;
    if (focus) retry.focus();
  } finally { clearTimeout(timeout); }
}
retry.addEventListener("click",unlock);
window.addEventListener("hashchange", unlock);
unlock();
