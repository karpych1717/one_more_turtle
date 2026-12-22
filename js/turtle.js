/* global cowPic turtlePic drawCTX SIZE toScreen placeAt requestRender quest */

// Рушій черепахи: її стан, черга завдань і анімація. Команди учня — у commands.js

// Швидкість змінюється кроками вдвічі: 2, 4, 8, … 1024
const DEFAULT_SPEED = 16
const MIN_SPEED = 2
const MAX_SPEED = 1024
const DEFAULT_COLOR = 'dodgerblue' // звичайний 'blue' на темному тлі полотна ледь видно
const DEFAULT_WIDTH = 1
const HOME = { x: 0, y: 0, angle: 90 } // центр полотна, обличчям угору

// За швидкості 1 черепаха проходить 0.002 px/мс і повертає на 0.007 °/мс
const MOVE_COEF = 0.002
const TURN_COEF = 0.007

// Миттєвих дій немає: дія без руху (колір, перо, say()…) триває стільки ж, скільки поворот на 1°.
// Це й найкоротша можлива дія, тож рух на 0 px чи поворот на 0° теж займає цей час
const ACTION_DEGREES = 1

const DEG = Math.PI / 180

// Найбільше відбивань від каменів за один forward(). Більше буває, лише коли черепаха ходить
// туди-сюди між двома каменями, і без межі якийсь forward(1e9) повісив би сторінку
const MAX_BOUNCES = 1000

// Спрайт корівки — стрічка з COW_FRAMES кадрів по COW_FRAME×COW_FRAME px, між кадрами COW_GAP px
const COW_FRAMES = 20
const COW_FRAME = 51
const COW_GAP = 2

// the Cow sprite
const cow = {
  time: 0,
  period: 2000, // мс на всі кадри
  evolve (dt) {
    this.time = (this.time + dt) % this.period
  },
  draw (ctx) {
    const frame = Math.floor(this.time / this.period * COW_FRAMES)
    ctx.rotate(-Math.PI / 2) // на спрайті корівка дивиться праворуч, а черепаха — вгору
    // Кадр зсунуто в бік спини корівки, щоб вона стояла копитами на точці черепахи:
    // найнижчий рядок копит у кадрах — 46-й, і він лягає одразу над пікселем цієї точки
    ctx.drawImage(
      cowPic,
      frame * (COW_FRAME + COW_GAP), 0, COW_FRAME, COW_FRAME,
      -COW_FRAME / 2, -47.5, COW_FRAME, COW_FRAME
    )
  }
}

// the Turtle
//
// Команди не виконуються одразу, а стають у чергу tasks, і кожна з них триває якийсь час
// (що саме робить кожне завдання, див. taskTypes нижче).
//
// Тому в черепахи два стани:
//   x, y, angle — те, що зараз на екрані (змінюється плавно, поки йде анімація);
//   plan        — де черепаха опиниться після всіх команд у черзі
//                 (його повертають getX(), getY(), getAngle()).
const turtle = {
  x: HOME.x,
  y: HOME.y,
  angle: HOME.angle,
  plan: { ...HOME },
  speed: DEFAULT_SPEED,
  color: DEFAULT_COLOR,
  width: DEFAULT_WIDTH,
  penIsDown: true,
  cow: false,
  tasks: [],
  currentTask: null,

  draw (ctx) {
    const task = this.currentTask
    if (this.penIsDown && task?.type === 'move') {
      this.drawLine(ctx, task.from, { x: this.x, y: this.y }) // лінія, яка ще малюється
    }

    const [x, y] = toScreen(Math.round(this.x), Math.round(this.y))

    if (this.penIsDown) { // кружечок пера: перо опущене й малює цим кольором
      ctx.fillStyle = this.color
      ctx.beginPath()
      ctx.arc(x, y, 3.5, 0, 2 * Math.PI)
      ctx.fill()
    }

    placeAt(ctx, x, y, (90 - this.angle) * DEG)
    if (this.cow) {
      cow.draw(ctx)
    } else {
      ctx.drawImage(turtlePic, -turtlePic.naturalWidth / 2, -turtlePic.naturalHeight / 2)
    }
    ctx.resetTransform()
  },

  drawLine (ctx, from, to) {
    ctx.beginPath()
    ctx.moveTo(...toScreen(from.x, from.y))
    ctx.lineTo(...toScreen(to.x, to.y))
    ctx.lineCap = 'round'
    ctx.lineWidth = this.width
    ctx.strokeStyle = this.color
    ctx.stroke()
  },

  // dt — бюджет часу на цей кадр. Завдання з черги витрачають його по черзі:
  // якщо завдання завершилось, решта бюджету дістається наступному в тому ж кадрі.
  // Цикл скінченний, бо кожне завдання триває щонайменше actionTime() > 0
  evolve (dt) {
    cow.evolve(dt)

    let budget = dt
    while (true) {
      if (this.currentTask === null) {
        const task = this.tasks.shift()
        if (task === undefined) return
        this.startTask(task)
      }

      const task = this.currentTask
      const remaining = task.duration - task.elapsed

      if (budget < remaining) { // бюджет скінчився посеред завдання: продовжимо в наступному кадрі
        task.elapsed += budget
        taskTypes[task.type].progress?.(task, task.elapsed / task.duration)
        return
      }

      budget -= remaining
      this.currentTask = null
      taskTypes[task.type].finish(task)
    }
  },

  // Тривалість рахуємо на старті, а не при постановці в чергу:
  // швидкість могла змінити speedUp()/speedDown(), що стояла в черзі раніше
  startTask (task) {
    const ownTime = taskTypes[task.type].duration?.(task) ?? 0
    task.duration = Math.max(ownTime, actionTime())
    task.elapsed = 0
    this.currentTask = task
  },

  // Команди, що змінюють положення, одразу оновлюють plan і ставлять анімацію в чергу

  // Черепаха йде кроками по 1. Крок, яким вона стала б на камінь квесту, замінює поворот:
  // черепаха відбивається, як від дзеркала (quest.findBump), і йде рештою шляху в новому напрямку.
  // Тож у черзі опиняються рух до каменя, поворот і решта руху, а plan, отже й getX(), getY(),
  // getAngle(), одразу знає, де черепаха опиниться. У чергу все йде, лише коли шлях пораховано
  // до кінця: якщо forward() кине помилку, і черга, і plan лишаться як були
  queueMove (length) {
    const at = { ...this.plan }
    const tasks = []
    let rest = length

    for (let bounces = 0; ; bounces++) {
      const bump = quest.findBump(at, rest)
      const steps = bump === null ? rest : bump.steps

      if (bump === null || steps !== 0) { // якщо на камінь веде вже перший крок, руху немає, лише поворот
        const from = { x: at.x, y: at.y }
        at.x = cleanNumber(from.x + steps * Math.cos(at.angle * DEG))
        at.y = cleanNumber(from.y + steps * Math.sin(at.angle * DEG))
        tasks.push({ type: 'move', from, to: { x: at.x, y: at.y } })
      }
      if (bump === null) break

      if (bounces === MAX_BOUNCES) {
        throw new Error(`forward(): черепаха відбилася від каменів понад ${MAX_BOUNCES} разів, задайте коротший шлях`)
      }
      tasks.push({ type: 'turn', from: at.angle, delta: shortestTurn(at.angle, bump.angle), to: bump.angle })
      at.angle = bump.angle
      rest -= steps
    }

    this.plan = at
    for (const task of tasks) this.addTask(task)
  },

  queueTurn (delta) {
    const from = this.plan.angle
    this.plan.angle = normalizeAngle(from + delta)
    this.addTask({ type: 'turn', from, delta, to: this.plan.angle })
  },

  // angle(n) — це поворот найкоротшим шляхом до кута n
  queueAngle (target) {
    this.queueTurn(shortestTurn(this.plan.angle, target))
  },

  queueGoto (x, y) {
    this.plan.x = x
    this.plan.y = y
    this.addTask({ type: 'goto', x, y })
  },

  addTask (task) {
    this.tasks.push(task)
    requestRender()
  },

  isBusy () {
    return this.currentTask !== null || this.tasks.length > 0
  },

  // Ставить черепаху в HOME і скасовує всі команди в черзі
  resetPosition () {
    this.tasks = []
    this.currentTask = null
    this.x = HOME.x
    this.y = HOME.y
    this.angle = HOME.angle
    this.plan = { ...HOME }
    requestRender()
  }
}

// Що робить кожен тип завдання з черги:
//   duration(task)    — скільки мс воно триває за поточної швидкості
//                       (немає — триває actionTime(), як дія без руху);
//   progress(task, p) — проміжний стан, поки 0 ≤ p < 1 (лише для анімованих);
//   finish(task)      — кінцевий стан
const taskTypes = {
  move: {
    duration: (task) => Math.hypot(task.to.x - task.from.x, task.to.y - task.from.y) / (turtle.speed * MOVE_COEF),
    progress (task, p) {
      turtle.x = task.from.x + (task.to.x - task.from.x) * p
      turtle.y = task.from.y + (task.to.y - task.from.y) * p
    },
    finish (task) {
      turtle.x = task.to.x
      turtle.y = task.to.y
      if (turtle.penIsDown) turtle.drawLine(drawCTX, task.from, task.to)
    }
  },
  turn: {
    duration: (task) => turnTime(Math.abs(task.delta)),
    progress (task, p) {
      turtle.angle = task.from + task.delta * p
    },
    finish (task) {
      turtle.angle = task.to
    }
  },
  goto: {
    finish (task) {
      turtle.x = task.x
      turtle.y = task.y
    }
  },
  penup: {
    finish () {
      turtle.penIsDown = false
    }
  },
  pendown: {
    finish () {
      turtle.penIsDown = true
    }
  },
  width: {
    finish (task) {
      turtle.width = task.width
    }
  },
  color: {
    finish (task) {
      turtle.color = task.color
    }
  },
  // steps кроків удвічі: додатні прискорюють, від'ємні сповільнюють, ±Infinity — до межі.
  // За межі MIN_SPEED…MAX_SPEED швидкість мовчки не виходить
  speed: {
    finish (task) {
      turtle.speed = Math.min(Math.max(turtle.speed * 2 ** task.steps, MIN_SPEED), MAX_SPEED)
    }
  },
  runFunction: {
    finish (task) {
      task.callback()
    }
  }
}

function turnTime (degrees) {
  return degrees / (turtle.speed * TURN_COEF)
}

function actionTime () {
  return turnTime(ACTION_DEGREES)
}

function turtleReset () {
  drawCTX.clearRect(0, 0, SIZE, SIZE)

  turtle.resetPosition()

  turtle.speed = DEFAULT_SPEED
  turtle.color = DEFAULT_COLOR
  turtle.width = DEFAULT_WIDTH
  turtle.penIsDown = true

  turtle.cow = false
}

// Прибирає похибку обчислень з плаваючою комою: 6.123e-15 → 0, 49.99999999999999 → 50
function cleanNumber (value) {
  return Math.round(value * 1e9) / 1e9
}

// Найкоротший поворот від кута from до кута to: не більше ніж на 180° в один із боків
function shortestTurn (from, to) {
  const delta = normalizeAngle(to - from) // поворот ліворуч, від 0° до 360°
  return delta >= 180 ? delta - 360 : delta // більше ніж півоберта ліворуч — тоді коротше праворуч
}

// Зводить кут до проміжку [0, 360): -90 → 270, 810 → 90
function normalizeAngle (angle) {
  return ((cleanNumber(angle) % 360) + 360) % 360
}
