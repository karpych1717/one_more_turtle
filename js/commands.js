/* global turtle quest LEVELS isQuestActive DEFAULT_SPEED requestRender
   log turtleLog consoleReset clearCrash turtleReset questReset */

// Усі команди, якими учень керує черепахою з консолі чи з програми.
// Самі вони лише перевіряють аргументи й ставлять завдання в чергу черепахи (turtle.js),
// а виконує їх рушій згодом, кадр за кадром

// Довідку видно в коді такою, якою вона буде в консолі
const HELP_TEXT = `
the Turtle: 'Список доступних команд'

  reset()               - перезапуск черепашки

  startQuest()          - запустити квест
  └ startQuest(number)  - запустити number рівень квесту

  forward()             - йти вперед на 30 кроків
  └ forward(number)     - йти вперед на number кроків

  left()                - повернути ліворуч на 90 градусів
  └ left(number)        - повернути ліворуч на number градусів
  right()               - повернути праворуч на 90 градусів
  └ right(number)       - повернути праворуч на number градусів

  width(number)         - встановити товщину лінії number пікселів
  color('color')        - встановити колір color (англійською мовою)

  penUp()               - перестати малювати
  penDown()             - почати малювати

  say('text')           - вивести text в консоль

  speedUp()             - збільшити швидкість удвічі
  speedDown()           - зменшити швидкість удвічі

  theCow()              - увімкнути режим корівки

  getX()                - координата x черепахи
  getY()                - координата y черепахи
  getAngle()            - кут черепахи в градусах
  runFunction(function) - виконати function після попередніх команд

  cheats()              - список чит-команд
`

const CHEATS_TEXT = `
the Turtle: 'Список чит-команд'

  goto(x, y)            - телепортація на координати (x, y)
  angle(number)         - встановити кут на number градусів

  speedUp(number)       - збільшити швидкість удвічі number разів
  speedUp('max')        - збільшити швидкість до максимуму
  speedDown(number)     - зменшити швидкість удвічі number разів
  speedDown('min')      - зменшити швидкість до мінімуму
`

// ---------- Команди з help() ----------

function reset () {
  consoleReset()
  clearCrash()
  turtleReset()
  questReset()
}

function startQuest (level = 1) {
  requireLevel(level) // спершу перевірка: якщо рівень хибний, черепаха лишиться як була
  quest.setUp(level)
  turtle.resetPosition()
  turtle.speed = DEFAULT_SPEED
}

function forward (length = 30) {
  turtle.queueMove(requireNumber(length, 'forward()'))
}

function left (degrees = 90) {
  turtle.queueTurn(requireNumber(degrees, 'left()'))
}

function right (degrees = 90) {
  turtle.queueTurn(-requireNumber(degrees, 'right()'))
}

function width (size) {
  if (requireNumber(size, 'width()') <= 0) {
    throw new Error(`width(): товщина має бути більшою за 0, а отримано ${size}`)
  }
  turtle.addTask({ type: 'width', width: size })
}

function color (value) {
  turtle.addTask({ type: 'color', color: requireColor(value) })
}

function penUp () {
  turtle.addTask({ type: 'penup' })
}

function penDown () {
  turtle.addTask({ type: 'pendown' })
}

function say (text) {
  const message = String(text) // одразу: помилку перетворення побачить той, хто викликав say()
  runFunction(() => turtleLog(message))
}

// speedUp() — на один крок удвічі, speedUp(3) — на три кроки, speedUp('max') — до максимуму.
// Під час квесту швидкість змінювати не можна
function speedUp (steps = 1) {
  assertNoQuest('speedUp()')
  const count = steps === 'max' ? Infinity : requireSteps(steps, 'speedUp()', 'max')
  turtle.addTask({ type: 'speed', steps: count })
}

// speedDown() — на один крок удвічі, speedDown(3) — на три кроки, speedDown('min') — до мінімуму
function speedDown (steps = 1) {
  assertNoQuest('speedDown()')
  const count = steps === 'min' ? Infinity : requireSteps(steps, 'speedDown()', 'min')
  turtle.addTask({ type: 'speed', steps: -count })
}

function theCow () {
  turtle.cow = !turtle.cow
  requestRender()
}

// Повертають положення черепахи після всіх команд, що вже стоять у черзі
function getX () {
  return turtle.plan.x
}

function getY () {
  return turtle.plan.y
}

function getAngle () {
  return turtle.plan.angle
}

// Виконує callback, коли до нього дійде черга: після всіх команд, поставлених раніше
function runFunction (callback) {
  turtle.addTask({ type: 'runFunction', callback })
}

function help () {
  runFunction(() => log(HELP_TEXT))
}

function cheats () {
  runFunction(() => log(CHEATS_TEXT))
}

// ---------- Чит-команди з cheats(): під час квесту заборонені ----------

function goto (x, y) {
  assertNoQuest('goto()')
  turtle.queueGoto(requireNumber(x, 'goto()'), requireNumber(y, 'goto()'))
}

function angle (degrees) {
  assertNoQuest('angle()')
  turtle.queueAngle(requireNumber(degrees, 'angle()'))
}

// ---------- Перевірки аргументів ----------
// Кожна повертає значення, якщо воно годиться, інакше кидає зрозумілу помилку

// Звичайне скінченне число. Рядки на кшталт '45' теж відхиляються: учень має бачити,
// що передав рядок, а не число
function requireNumber (value, command) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`${command}: потрібне число, а отримано ${describe(value)}`)
  }
  return value
}

// Кількість кроків для speedUp()/speedDown(): ціле число від 1
function requireSteps (value, command, mode) {
  if (!Number.isInteger(value) || value < 1) {
    throw new Error(`${command}: потрібна кількість кроків (ціле число від 1) або '${mode}', а отримано ${describe(value)}`)
  }
  return value
}

// Рівень квесту: ціле число від 1 до кількості рівнів
function requireLevel (value) {
  const maxLevel = LEVELS.length
  if (!Number.isInteger(value) || value < 1 || value > maxLevel) {
    throw new Error(`startQuest(): рівень має бути цілим числом від 1 до ${maxLevel}, а отримано ${describe(value)}`)
  }
  return value
}

// Допоміжне полотно для перевірки кольорів: на ньому нічого не малюється
const colorProbe = document.createElement('canvas').getContext('2d')

// Колір, який розуміє полотно.
// Невідомий колір полотно мовчки ігнорує й лишає попередній, тож ставимо по черзі два різні
// початкові кольори: якщо value прийнято, обидва рази вийде той самий результат
function requireColor (value) {
  colorProbe.fillStyle = '#000001'
  colorProbe.fillStyle = value
  const first = colorProbe.fillStyle

  colorProbe.fillStyle = '#000002'
  colorProbe.fillStyle = value

  if (colorProbe.fillStyle !== first) {
    throw new Error(`color(): невідомий колір ${describe(value)}`)
  }
  return value
}

function assertNoQuest (command) {
  if (isQuestActive()) throw new Error(`${command}: під час квесту ця команда заборонена`)
}

// Значення для повідомлення про помилку: рядки в лапках, щоб було видно, що це рядок
function describe (value) {
  return typeof value === 'string' ? `'${value}'` : String(value)
}
