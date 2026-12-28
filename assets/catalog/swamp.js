export default function swamp(T, random, p) {
  return T.waterSurface(T, random, p, {"period":2.3,"band":0.06,"heading":70,"flow":0.08});
}
