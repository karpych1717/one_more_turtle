/* global reset storageSet */

// Два режими сторінки: базова версія (консоль) і просунута (програма в полі коду).
// Початковий режим ставить скрипт у <head> index.html, ще до першого малювання сторінки

const MODE_KEY = 'one_more_turtle:mode'

const _modeButtons = document.querySelectorAll('#mode-switch > button')

for (const button of _modeButtons) {
  button.addEventListener('click', () => setMode(button.value))
}
showMode()

function setMode (mode) {
  if (document.documentElement.dataset.mode === mode) return

  document.documentElement.dataset.mode = mode
  storageSet(MODE_KEY, mode)
  showMode()
  reset() // режими не працюють паралельно: кожен починає з чистої черепахи
}

function showMode () {
  for (const button of _modeButtons) {
    button.setAttribute('aria-pressed', String(button.value === document.documentElement.dataset.mode))
  }
}
