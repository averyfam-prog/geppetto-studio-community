export default function forestPond(T, random, p) {
  return T.waterSurface(T, random, p, {"period":1.7,"band":0.05,"heading":65});
}
