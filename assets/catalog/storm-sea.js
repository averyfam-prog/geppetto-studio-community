export default function stormSea(T, random, p) {
  return T.waterSurface(T, random, p, {"period":2.8,"band":0.34,"heading":48,"crest":1.4,"flow":0.55});
}
