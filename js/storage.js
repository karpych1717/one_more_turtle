/* global localStorage */

// Сховище браузера: тут сторінка пам'ятає режим (mode.js) і чернетку програми (editor.js).
// Сховище буває вимкнене (наприклад, коли браузер блокує cookies) або переповнене:
// тоді сторінка просто нічого не пам'ятає між відвідинами

function storageGet (key) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function storageSet (key, value) {
  try {
    localStorage.setItem(key, value)
  } catch {}
}
