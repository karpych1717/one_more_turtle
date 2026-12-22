/* global help crashed CRASH_MESSAGE markErrorLine programLine */

// Консоль базової версії: рядок для команди й поле виводу. Сюди ж іде весь вивід черепахи

const _consoleInput = document.getElementById('console-input')
const _textInput = _consoleInput.querySelector('.text-input')
const _textOutput = document.getElementById('console-output')

// Консоль пам'ятає лише останні рядки: кожен запис у поле коштує пропорційно всьому його тексту
const MAX_LOG_LINES = 500
const ERROR_FRAME_WIDTH = 60 // символів; рядок консолі вміщає близько 80
const _logLines = []
let _flushScheduled = false

_consoleInput.addEventListener('submit', handleInput)

_consoleInput.addEventListener('reset', () => _textInput.classList.remove('input-error'))
_textInput.addEventListener('input', () => _textInput.classList.remove('input-error'))

consoleReset()
// Неперехоплену помилку браузер уже сам показав у консолі розробника, тож тут лише рамка на сторінці
window.addEventListener('error', (event) => logErrorToPage(event.error ?? event.message))

function handleInput (event) {
  event.preventDefault()

  const task = _textInput.value.trim()

  if (task === '') {
    help()
  } else {
    try {
      eval(task)
    } catch (error) {
      _textInput.classList.add('input-error')
      logTheError(error)
    }
  }

  // Під час аварії команди лише стають у чергу (навіть help()), тож нагадуємо, як з неї вийти.
  // Після reset() прапорець уже скинутий, і нагадування не буде
  if (crashed) turtleLog(CRASH_MESSAGE)
}

// Увесь вивід програми дублюється: у консоль на сторінці і в консоль розробника.
// Помилку туди передаємо цілим об'єктом, а не текстом: тоді видно стек і посилання на рядок
function logTheError (error) {
  console.error(error)
  markErrorLine(programLine(error)) // у просунутій версії номер рядка з помилкою стає червоним (якщо помилка з програми)
  logErrorToPage(error)
}

function log (text) {
  console.log(String(text).replace(/^\n+|\n+$/g, '')) // порожні рядки-відступи потрібні лише на сторінці
  logToPage(text)
}

// Помилка на сторінці — в рамці з рядків «=» завширшки ERROR_FRAME_WIDTH символів.
// Довге повідомлення переноситься по словах, щоб не виходити за рамку, а кожен його рядок стоїть по центру
function logErrorToPage (error) {
  const message = String(error?.message ?? error) // кинути можна будь-що, не лише Error

  const width = ERROR_FRAME_WIDTH
  const title = ' ПОМИЛКА! '
  const side = '='.repeat((width - title.length) / 2)
  logToPage(side + title + side)
  for (const line of message.split('\n').flatMap((paragraph) => wrapEvenly(paragraph, width))) {
    logToPage(line.padStart(Math.floor((width + line.length) / 2)))
  }
  logToPage('='.repeat(width) + '\n')
}

// Як wrapLine(), але рядки виходять якомога рівнішими: спершу рахуємо, скільки рядків потрібно
// за ширини width, а тоді шукаємо найменшу ширину з тією ж кількістю рядків.
// Так останній рядок не лишається з одним коротким словом
function wrapEvenly (text, width) {
  const lineCount = wrapLine(text, width).length
  for (let narrower = Math.ceil(text.length / lineCount); narrower < width; narrower++) {
    const lines = wrapLine(text, narrower)
    if (lines.length === lineCount) return lines
  }
  return wrapLine(text, width)
}

// Ділить рядок на шматки не довші за width символів. Переносить по пробілах,
// а слово, довше за width, розрізає
function wrapLine (text, width) {
  const lines = []
  let line = ''
  for (const word of text.split(' ')) {
    if (line === '') {
      line = word
    } else if (line.length + 1 + word.length <= width) {
      line += ' ' + word
    } else {
      lines.push(line)
      line = word
    }

    while (line.length > width) {
      lines.push(line.slice(0, width))
      line = line.slice(width)
    }
  }
  lines.push(line)
  return lines
}

// logToPage() лише запам'ятовує рядки, а в поле вони потрапляють одним записом на всю пачку:
// на весь help(), на всі say() одного кадру. Кожен запис у поле і кожне читання scrollHeight
// змушують браузер наново розмітити весь текст, тож робити це після кожного рядка надто дорого
function logToPage (text) {
  if (isProgramMode()) return // у просунутій версії консолі на сторінці немає: вивід лише в консоль розробника

  const lines = String(text).split('\n').slice(-MAX_LOG_LINES)
  _logLines.push(...lines)
  if (_logLines.length > MAX_LOG_LINES) _logLines.splice(0, _logLines.length - MAX_LOG_LINES)

  if (!_flushScheduled) {
    _flushScheduled = true
    queueMicrotask(flushLog) // виконається одразу після поточного коду, ще до малювання сторінки
  }
}

function flushLog () {
  _flushScheduled = false
  _textOutput.value = _logLines.join('\n') + '\n'
  _textOutput.scrollTop = _textOutput.scrollHeight
}

function turtleLog (text) {
  log(`the Turtle: '${text}'`)
}

// Режим ставить скрипт у <head> index.html ще до першого малювання сторінки
function isProgramMode () {
  return document.documentElement.dataset.mode === 'advanced'
}

function consoleReset () {
  _logLines.length = 0
  log('Використайте команду help() щоб отримати список доступних команд.\n')
}
