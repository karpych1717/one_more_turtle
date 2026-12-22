/* global applePic eatenApplePic stonePic smallStonePic turtle turtleLog toScreen DEG normalizeAngle */

// Квест: яблука на полотні, які черепаха має з'їсти, а на старших рівнях ще й камені,
// від яких вона відбивається. Запускає його startQuest() з commands.js

// Яблуко з'їдено, коли черепаха ближче до його центру, ніж 80 % від половини меншої сторони спрайта
const EAT_RATIO = 0.8

// Розкладки рівнів: точки [x, y] у координатах черепахи. Рівень n — це LEVELS[n - 1].
// Рівні 6 і 7 повторюють 4 і 5, але на прямих шляхах до яблук лежать камені.
// Камінь займає прямокутник свого спрайта, і черепаха не стає на жодну його точку, разом із краєм
const LEVELS = [
  { apples: [[-100, 100]] },
  { apples: [[-100, 100], [-100, -100]] },
  { apples: [[-100, 100], [-100, -100], [-200, -200]] },
  { apples: [[-100, 100], [-100, -100], [-200, -200], [200, -200]] },
  { apples: [[-100, 100], [-100, -100], [-200, -200], [200, -200], [200, 200]] },
  {
    apples: [[-100, 100], [-100, -100], [-200, -200], [200, -200]],
    stones: [[-100, 0], [0, -200]],
    smallStones: [[-50, 50], [-150, -150]]
  },
  {
    apples: [[-100, 100], [-100, -100], [-200, -200], [200, -200], [200, 200]],
    stones: [[-100, 0], [0, -200], [200, 0]],
    smallStones: [[-50, 50], [-150, -150], [150, 200], [100, 100]]
  }
]

const quest = {
  // З'їдені яблука лишаються огризками, а камені — каменями, доки не почнеться новий квест чи reset()
  apples: [],
  stones: [],
  timer: 0,
  level: 0,
  // level уже перевірено в startQuest(): ціле число від 1 до LEVELS.length
  setUp (level) {
    const layout = LEVELS[level - 1]
    this.timer = 0
    this.level = level

    this.apples = layout.apples.map(([x, y]) => ({ x, y, eaten: false }))
    this.stones = [
      ...(layout.stones ?? []).map(([x, y]) => ({ x, y, pic: stonePic })),
      ...(layout.smallStones ?? []).map(([x, y]) => ({ x, y, pic: smallStonePic }))
    ]
  },

  evolve (dt) {
    if (!isQuestActive()) return

    this.timer += dt

    const eatDistance = EAT_RATIO * Math.min(applePic.naturalWidth, applePic.naturalHeight) / 2
    const nearApple = this.apples.find(
      (apple) => !apple.eaten && Math.hypot(turtle.x - apple.x, turtle.y - apple.y) <= eatDistance
    )
    if (nearApple) this.eatApple(nearApple)
  },

  eatApple (apple) {
    apple.eaten = true

    const seconds = Math.trunc(this.timer / 1000)
    turtleLog('Смачно!')
    turtleLog(`Часу минуло ${seconds} секунд.`)

    if (!isQuestActive()) {
      turtleLog(`Дякую! Остаточний результат за рівень ${this.level} складає ${seconds} секунд.`)
    }
  },

  // Черепаха йде з точки at на length кроків у напрямку at.angle (length < 0 — задом).
  // Кроки — по 1, лише останній може бути коротшим. Повертає null, якщо жоден крок
  // не стає на камінь, інакше { steps, angle }: скільки кроків черепаха встигне зробити
  // до каменя (зі знаком length) і куди дивитиметься, відбившись від нього, як від дзеркала.
  // Камінь, на якому черепаха вже стоїть (туди її може поставити goto()), не заважає з нього зійти
  findBump (at, length) {
    const total = Math.abs(length)
    const dx = Math.sign(length) * Math.cos(at.angle * DEG)
    const dy = Math.sign(length) * Math.sin(at.angle * DEG)

    let bump = null
    for (const stone of this.stones) {
      const halfWidth = stone.pic.naturalWidth / 2
      const halfHeight = stone.pic.naturalHeight / 2
      // Шлях — точки at + t·(dx, dy). На камені він, поки t між enter і exit
      const [xEnter, xExit] = crossing(at.x, dx, stone.x - halfWidth, stone.x + halfWidth)
      const [yEnter, yExit] = crossing(at.y, dy, stone.y - halfHeight, stone.y + halfHeight)
      const enter = Math.max(xEnter, yEnter)
      const exit = Math.min(xExit, yExit)
      if (enter <= 0 || enter > exit) continue // камінь позаду, осторонь, або черепаха вже на ньому

      // Перший крок, що закінчується на камені чи за ним. Але шлях може скінчитися раніше,
      // а кроки — переступити ріжок каменя, не ставши на нього
      const step = Math.min(Math.ceil(enter), total)
      if (step < enter || step > exit) continue

      if (bump === null || enter < bump.enter) bump = { enter, step, xEnter, yEnter }
    }
    if (bump === null) return null

    return {
      steps: Math.sign(length) * (Math.ceil(bump.step) - 1), // усі кроки перед тим, що веде на камінь
      angle: reflect(at.angle, bump.xEnter, bump.yEnter)
    }
  },

  // Усе нерухоме. Спрайти мають непарні розміри, тож за цілих координат
  // їхні кути припадають рівно на межі пікселів, і картинки не розмиваються
  draw (ctx) {
    for (const stone of this.stones) {
      const [x, y] = toScreen(stone.x, stone.y)
      ctx.drawImage(stone.pic, x - stone.pic.naturalWidth / 2, y - stone.pic.naturalHeight / 2)
    }
    for (const apple of this.apples) {
      const pic = apple.eaten ? eatenApplePic : applePic
      const [x, y] = toScreen(apple.x, apple.y)
      ctx.drawImage(pic, x - pic.naturalWidth / 2, y - pic.naturalHeight / 2)
    }
  }
}

// Коли (за яких t) координата s + t·d лежить між lo і hi: повертає [від, до]
function crossing (s, d, lo, hi) {
  if (Math.abs(d) < 1e-12) { // уздовж цієї осі черепаха не рухається
    return lo <= s && s <= hi ? [-Infinity, Infinity] : [Infinity, -Infinity]
  }
  const a = (lo - s) / d
  const b = (hi - s) / d
  return [Math.min(a, b), Math.max(a, b)]
}

// Відбивання від каменя, як від дзеркала. Черепаха ступає на камінь через сторону,
// до якої шлях дійшов останньою. Через бічну сторону рух уздовж x змінюється на протилежний,
// через верхню чи нижню — уздовж y, а точно в ріжок — обидва, тобто черепаха йде назад
function reflect (angle, xEnter, yEnter) {
  if (Math.abs(xEnter - yEnter) < 1e-9) return normalizeAngle(angle + 180)
  return normalizeAngle(xEnter > yEnter ? 180 - angle : -angle)
}

function isQuestActive () {
  return quest.apples.some((apple) => !apple.eaten)
}

function questReset () {
  quest.apples = []
  quest.stones = []
}
