export default function coastalBeach(T, random, p) {
  return T.waterSurface(T, random, p, {"period":2.9,"band":0.28,"heading":90,"flow":0.24,"crest":0.48});
}
