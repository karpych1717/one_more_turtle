/* global liveCTX SIZE CENTER toScreen turtle turtlePic errorPic quest crosses logTheError turtleLog isQuestActive */

const MAX_DT = 40 // довша пауза між кадрами (наприклад, вкладка була у фоні) рахується як 40 мс

let lastTime = null
let frameRequested = false
let crashed = false // помилка зламала кадр: черепаха стоїть, доки не буде reset()
const CRASH_MESSAGE = 'Мене зламала помилка. Введіть reset(), щоб почати знову.'

// Просить намалювати наступний кадр. Поки щось рухається, цикл підтримує себе сам,
// а коли все завмирає — зупиняється, і його будить наступна зміна (команда, клік, reset()...)
function requestRender () {
  if (frameRequested) return

  frameRequested = true
  window.requestAnimationFrame(render)
}

function render (now) {
  frameRequested = false

  const dt = lastTime === null ? 0 : Math.min(now - lastTime, MAX_DT)
  lastTime = now

  if (crashed) {
    drawCrash(liveCTX) // черепаха стоїть до reset(): команди лише перемальовують аварію
  } else {
    drawFrame(dt)
  }

  if (!crashed && isAnimating()) {
    requestRender()
  } else {
    lastTime = null // цикл зупиняється; після простою перший кадр почнеться з dt = 0
  }
}

// Звичайний кадр: усе рухається на dt мс і малюється наново.
// Помилка зупиняє черепаху до reset(), і замість кадру малюється аварія
function drawFrame (dt) {
  try {
    quest.evolve(dt)
    crosses.evolve(dt)
    turtle.evolve(dt)

    liveCTX.clearRect(0, 0, SIZE, SIZE)
    quest.draw(liveCTX)
    crosses.draw(liveCTX)
    turtle.draw(liveCTX)
  } catch (error) {
    crashed = true
    logTheError(error)
    turtleLog(CRASH_MESSAGE)
    drawCrash(liveCTX)
  }
}

function isAnimating () {
  return turtle.isBusy() || isQuestActive() || !crosses.isEmpty() || turtle.cow
}

// Спрайт аварії на місці черепахи (але повністю в межах полотна)
function drawCrash (ctx) {
  ctx.resetTransform() // виняток міг вилетіти посеред малювання, коли полотно ще повернуте
  ctx.clearRect(0, 0, SIZE, SIZE)

  const [turtleX, turtleY] = Number.isFinite(turtle.x) && Number.isFinite(turtle.y)
    ? toScreen(Math.round(turtle.x), Math.round(turtle.y))
    : [CENTER, CENTER]

  if (errorPic.complete && errorPic.naturalWidth > 0) {
    const halfWidth = errorPic.naturalWidth / 2
    const halfHeight = errorPic.naturalHeight / 2
    const x = Math.min(Math.max(turtleX, halfWidth), SIZE - halfWidth)
    const y = Math.min(Math.max(turtleY, halfHeight), SIZE - halfHeight)
    ctx.drawImage(errorPic, x - halfWidth, y - halfHeight)
  } else {
    // Запасний варіант без картинок: аварію могла спричинити саме картинка, що не завантажилась
    ctx.fillStyle = 'red'
    ctx.beginPath()
    ctx.arc(turtleX, turtleY, 12, 0, 2 * Math.PI)
    ctx.fill()
    ctx.fillStyle = 'white'
    ctx.font = 'bold 18px sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('!', turtleX, turtleY)
  }
}

function clearCrash () {
  crashed = false
}

// Перший кадр малюємо одразу, а коли спрайти довантажаться — ще раз.
// Так черепаха з'явиться, навіть якщо картинка завантажилась до цього рядка
requestRender()
turtlePic.addEventListener('load', requestRender)
errorPic.addEventListener('load', requestRender)
