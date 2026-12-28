export default function openOcean(T, random, p) {
  return T.waterSurface(T, random, p, {"period":3.8,"band":0.19,"heading":28,"crest":0.6});
}
