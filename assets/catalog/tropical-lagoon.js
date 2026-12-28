export default function tropicalLagoon(T, random, p) {
  return T.waterSurface(T, random, p, {"period":2.1,"band":0.12,"heading":15});
}
