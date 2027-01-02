// Heuristic review only. Declared player abilities can legitimately change location.
export function routeWarnings(source){
  const risks=[];
  if(/\b(debugSolve|skipLevel|instantWin|forceWin|testMode|debugKeys?|cheat|presetRecovery)\b/i.test(source))
    risks.push('Review development bindings before export. Check the delivered build with normal controls.');
  if(/\b(?:window|globalThis)\.(?:gameState|state)\.\w+\s*=(?!=)/.test(source))
    risks.push('Review direct state writes. Confirm controls and test hooks separately.');
  return risks;
}
