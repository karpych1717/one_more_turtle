/* global Blob reset storageGet storageSet evalProgram */

// Просунута версія: програма в полі коду з номерами рядків, над ним — назва файла.
// Вивід і помилки програми йдуть у консоль розробника (див. console.js)

const DRAFT_KEY = 'one_more_turtle:draft'
const DRAFT_NAME_KEY = 'one_more_turtle:draft_name'
const DEFAULT_PROGRAM_NAME = 'script.js'

const _programName = document.getElementById('program-name') // «Відкрити» ставить сюди назву файла, «Зберегти як» бере її звідси
const _programCode = document.getElementById('program-code')
const _lineNumbers = document.getElementById('line-numbers')
const _programFile = document.getElementById('program-file')
const _clearButton = document.getElementById('clear-program')
const _clearDialog = document.getElementById('clear-dialog')
const _clearNo = document.getElementById('clear-no')
// Поки питання про очищення відкрите, решта блоку коду не реагує:
// інакше під ним можна було б відкрити файл чи змінити код, і «Так» стерло б уже його
const _blockedByDialog = [
  document.getElementById('program-buttons'),
  document.getElementById('program-name-row'),
  _programCode
]

let _lineCount = 0
let _runName = null // під цією назвою консоль розробника показує рядки програми, запущеної останньою

document.getElementById('open-program').addEventListener('click', () => _programFile.click())
document.getElementById('save-program').addEventListener('click', saveProgram)
document.getElementById('run-program').addEventListener('click', runProgram)
_clearButton.addEventListener('click', askToClear)
_programFile.addEventListener('change', openProgram)

document.getElementById('clear-yes').addEventListener('click', () => closeClearDialog(true))
_clearNo.addEventListener('click', () => closeClearDialog(false))
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !_clearDialog.hidden) closeClearDialog(false)
})

_programCode.addEventListener('input', updateLineNumbers)
_programCode.addEventListener('scroll', () => { _lineNumbers.scrollTop = _programCode.scrollTop })
_programCode.addEventListener('keydown', insertTab)

// Чернетка (код і назва) зберігається, коли файл відкривають чи зберігають, і перед кожним запуском.
// Тож програма, що повісила вкладку, не пропаде: після перезавантаження сторінки вона знову в полі
_programCode.value = storageGet(DRAFT_KEY) ?? ''
_programName.value = storageGet(DRAFT_NAME_KEY) ?? DEFAULT_PROGRAM_NAME
updateLineNumbers()

window.addEventListener('error', (event) => {
  markErrorLine(programLine(event.error) ?? syntaxErrorLine(event))
})

// Увесь текст поля виконується непрямим eval у строгому режимі. Тож кожен запуск має власну
// область видимості: оголошення програми не потрапляють у глобальні й не лишаються до наступного.
// sourceURL дає коду ім'я з поля «Ім'я файлу»: помилки в консолі розробника посилаються на рядки
// цього «файла». "use strict" стоїть у тому ж рядку, що й код учня, тож номери рядків не зсуваються
function runProgram () {
  saveDraft() // спершу зберегти: якщо програма зависне, код не пропаде
  reset()
  clearErrorLine()
  // Пробіл у sourceURL Chrome не приймає: назву він тоді ігнорує й підписує код як анонімний eval
  _runName = programFileName().replace(/\s+/g, '_')
  // Без try/catch: помилку покаже консоль розробника разом зі стеком і посиланням на рядок програми.
  // evalProgram — у самій сторінці (index.html), щоб помилки було видно й зі сторінки, відкритої з диска
  evalProgram('"use strict"; ' + _programCode.value + '\n//# sourceURL=' + _runName)
}

function programFileName () {
  return _programName.value.trim() || DEFAULT_PROGRAM_NAME
}

async function openProgram () {
  const file = _programFile.files[0]
  if (!file) return

  setProgram(await file.text())
  _programName.value = file.name
  _programFile.value = '' // інакше повторний вибір того самого файла не викличе change
  saveDraft()
}

// Звичайне завантаження працює в усіх браузерах: файл ляже в теку завантажень
// (або браузер спитає, куди його зберегти, якщо так налаштований)
function saveProgram () {
  saveDraft()
  const url = URL.createObjectURL(new Blob([_programCode.value], { type: 'text/javascript' }))
  const link = document.createElement('a')
  link.href = url
  link.download = programFileName()
  link.click()
  setTimeout(() => URL.revokeObjectURL(url))
}

// Очищення стирає і поле, і чернетку, тож код, не збережений у файл, пропаде: спершу питаємо.
// Фокус стає на «Ні»: випадковий Enter нічого не зітре
function askToClear () {
  setClearDialogOpen(true)
  _clearNo.focus()
}

function closeClearDialog (confirmed) {
  setClearDialogOpen(false)
  if (confirmed) {
    clearProgram()
  } else {
    _clearButton.focus()
  }
}

function setClearDialogOpen (open) {
  _clearDialog.hidden = !open
  for (const element of _blockedByDialog) element.inert = open
}

function clearProgram () {
  setProgram('')
  _programName.value = DEFAULT_PROGRAM_NAME
  saveDraft() // порожня чернетка: після перезавантаження сторінки старий код не повернеться
  _programCode.focus()
}

// Зміна value з коду не викликає подію input, тож номери оновлюємо самі
function setProgram (text) {
  _programCode.value = text
  updateLineNumbers()
  clearErrorLine()
}

function saveDraft () {
  storageSet(DRAFT_KEY, _programCode.value)
  storageSet(DRAFT_NAME_KEY, _programName.value)
}

// Номери — окремі <div>, а не друга textarea: так рядок із помилкою можна підсвітити.
// Перебудовуються лише тоді, коли змінилася кількість рядків
function updateLineNumbers () {
  const count = _programCode.value.split('\n').length
  if (count !== _lineCount) {
    _lineCount = count
    _lineNumbers.replaceChildren(...Array.from({ length: count }, (_, i) => {
      const number = document.createElement('div')
      number.textContent = i + 1
      return number
    }))
  }
  _lineNumbers.scrollTop = _programCode.scrollTop
}

// line — номер рядка програми, з 1. Помилка не з програми дає null: тоді позначка лишається як була
function markErrorLine (line) {
  if (!line) return

  clearErrorLine()
  _lineNumbers.children[line - 1]?.classList.add('error')
}

function clearErrorLine () {
  _lineNumbers.querySelector('.error')?.classList.remove('error')
}

// Номер рядка програми зі стеку помилки: «at eval (script.js:3:1)».
// Перед назвою має стояти дужка, пробіл чи @. Справжні файли сайту стоять у стеку з повною адресою
// (…/js/editor.js), тож не сплутаються з програмою, яку учень назвав editor.js
function programLine (error) {
  if (!_runName) return null

  const name = _runName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') // крапка й дужки в назві — звичайні символи
  const match = new RegExp(`(?:^|[\\s(@])${name}:(\\d+)`, 'm').exec(error?.stack ?? '')
  return match ? Number(match[1]) : null
}

// У синтаксичної помилки рядка програми в стеку немає, але номер рядка в самій події правильний.
// Виняток — «Unexpected end of input» (скажімо, не закрита дужка): програма скінчилася, а щось
// лишилося відкритим. Chrome відносить таку помилку до рядка після програми, де стоїть коментар
// sourceURL, тож позначаємо останній непорожній рядок програми
function syntaxErrorLine (event) {
  if (!(event.error instanceof SyntaxError)) return null
  if (event.lineno <= _lineCount) return event.lineno

  const lines = _programCode.value.split('\n')
  const lastFilled = lines.findLastIndex((line) => line.trim() !== '')
  return lastFilled === -1 ? _lineCount : lastFilled + 1
}

// Tab вставляє два пробіли замість переходу до наступної кнопки.
// Shift+Tab, як і раніше, переводить фокус назад, тож поле не стає пасткою для клавіатури
function insertTab (event) {
  if (event.key !== 'Tab' || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return

  event.preventDefault()
  // execCommand лишає вставку в історії Ctrl+Z; setRangeText — запасний варіант
  if (!document.execCommand('insertText', false, '  ')) {
    _programCode.setRangeText('  ', _programCode.selectionStart, _programCode.selectionEnd, 'end')
  }
}
