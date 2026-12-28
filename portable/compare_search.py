import sys,os
from pathlib import Path
# Run against the allowlisted portable kit with model files and wheel present.
sys.path.insert(0,str(Path(sys.argv[1]).resolve()/'portable'))
import brain
trials = [
 ('Studio.equipment',['api-2']),
 ('Studio.player',['api-4']),
 ('Studio.combustion',['api-1']),
 ('Studio.paintball',['api-3']),
 ('pressure plate',['recipes-0']),
 ('knock down a house',['recipes-2']),
 ('tower defense',['recipes-5']),
 ('jetliner', ['controls-2']),
 ('navigate a vessel', ['controls-3','water-7']),
 ('motorcar', ['drive-1','drive-2']),
 ('soundtrack', ['audio-3']),
 ('precipitation', ['environment-4']),
 ('hamlet',['village-1','village-2']),
 ('pedestrians',['environment-7','village-2']),
 ('underwater collision',['water-8']),
 ('racing laps',['drive-3']),
 ('steer with keyboard',['controls-1','worlds-2']),
 ('fly through the clouds',['controls-2']),
 ('boat',['controls-3','water-7']),
 ('sweepTrees',['worlds-4']),
 ('Studio.flight',['controls-2','worlds-2']),
 ('KeyR',['controls-1','worlds-2'])]
for mode in ('lexical','local'):
 os.environ['ABRAIN_EMBEDDINGS']=mode
 success=first=0
 for q,expected in trials:
  result=brain.query('explain',q)
  ids=[h['citation']['record_id'] for h in result['hits'][:3]]
  match=bool(set(ids)&set(expected))
  success+=match
  first+=bool(ids and ids[0] in expected)
  print(mode,q,match,ids)
 print(mode,'first',first,'top three',success,'/',len(trials))
