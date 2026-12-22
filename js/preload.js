/* global Image */

const cowPic = getPicture('img/cow_sprite.png')
const turtlePic = getPicture('img/turtle_sprite.png')
const applePic = getPicture('img/apple_sprite.png')
const eatenApplePic = getPicture('img/apple_eaten_sprite.png')
const stonePic = getPicture('img/stone_sprite.png')
const smallStonePic = getPicture('img/stone_small_sprite.png')
const crossPic = getPicture('img/cross_sprite.png')
const errorPic = getPicture('img/error_sprite.png')

function getPicture (path) {
  const pic = new Image()
  pic.src = path
  return pic
}
