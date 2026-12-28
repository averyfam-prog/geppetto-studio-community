export default function riverRibbon(T, random, p) {
  return T.waterSurface(T, random, p, {"period":1.9,"band":0.16,"flow":0.95,"course":[[0.6,-5,2.7],[-0.2,-3,2.4],[0.5,-1,2.5],[-0.4,1,2.8],[0.4,3,3.1],[0,5,3.4]]});
}
