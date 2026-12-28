export default function mountainStream(T, random, p) {
  return T.waterSurface(T, random, p, {"period":1.7,"band":0.21,"heading":90,"flow":1.4});
}
