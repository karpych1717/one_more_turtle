// Розмір полотна в пікселях. Центр (0, 0) черепахи — посередині центрального пікселя,
// тому цілі координати потрапляють на центри пікселів і лінії товщиною 1 px не розмиваються
const SIZE = 501
const CENTER = SIZE / 2

const { cvs: liveCVS, ctx: liveCTX } = canvasSetUp('animation-canvas', '2d', SIZE, SIZE)
const { ctx: drawCTX } = canvasSetUp('draw-canvas', '2d', SIZE, SIZE)

function canvasSetUp (id, context, width, height) {
  const cvs = document.getElementById(id)
  const ctx = cvs.getContext(context)
  cvs.width = width
  cvs.height = height

  return { cvs, ctx }
}

// Координати черепахи (0, 0 у центрі, y угору) → координати полотна (0, 0 у лівому верхньому куті, y донизу)
function toScreen (x, y) {
  return [CENTER + x, CENTER - y]
}

// Координати полотна → координати черепахи
function fromScreen (x, y) {
  return [x - CENTER, CENTER - y]
}

// Переносить початок координат у точку (x, y) полотна й повертає осі на angle радіан
// за годинниковою стрілкою. Після малювання поверніть звичайні осі: ctx.resetTransform()
function placeAt (ctx, x, y, angle = 0) {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  ctx.setTransform(cos, sin, -sin, cos, x, y)
}
