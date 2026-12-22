/* global crossPic liveCVS turtleLog logTheError isQuestActive placeAt fromScreen requestRender */

// Хрестик на місці кліку по полотну: крутиться й зникає, а в консолі з'являються координати

const CROSS_LIFETIME = 1000 // мс, поки хрестик видно
const CROSS_SIZE = 21 // спрайт 42×42 малюємо вдвічі меншим

// Спершу хрестик робить оберт за CROSS_SPIN_PERIOD мс, а далі крутиться дедалі швидше:
// кут росте як t + CROSS_SPIN_ACCELERATION·t², тож наприкінці (t = 1000 мс) швидкість подвоюється
const CROSS_SPIN_PERIOD = 1100
const CROSS_SPIN_ACCELERATION = 0.0005

const crosses = {
  list: [],
  add (x, y) {
    this.list.push(new Cross(x, y))
    requestRender()
  },
  isEmpty () {
    return this.list.length === 0
  },
  evolve (dt) {
    for (const cross of this.list) {
      cross.time += dt
    }
    this.list = this.list.filter((cross) => cross.time <= CROSS_LIFETIME)
  },
  draw (ctx) {
    for (const cross of this.list) {
      cross.draw(ctx)
    }
  }
}

// Хрестик зберігає координати полотна (як їх дає подія кліку)
class Cross {
  x
  y
  time

  constructor (x, y) {
    this.x = x
    this.y = y
    this.time = 0
  }

  draw (ctx) {
    const turns = (this.time + CROSS_SPIN_ACCELERATION * this.time ** 2) / CROSS_SPIN_PERIOD

    placeAt(ctx, this.x, this.y, turns * 2 * Math.PI)
    ctx.drawImage(crossPic, -CROSS_SIZE / 2, -CROSS_SIZE / 2, CROSS_SIZE, CROSS_SIZE)
    ctx.resetTransform()
  }
}

function crossOnClick (event) {
  if (event.button !== 0) return // лише ліва кнопка миші (дотик і перо теж дають 0)

  if (isQuestActive()) {
    logTheError(new Error('Під час квесту координати не підказуємо :)'))
    return
  }

  crosses.add(event.offsetX, event.offsetY)

  const [x, y] = fromScreen(event.offsetX, event.offsetY)
  turtleLog(`координати: (${Math.round(x)}, ${Math.round(y)})`)
}

liveCVS.addEventListener('pointerdown', crossOnClick)
