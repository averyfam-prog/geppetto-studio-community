Studio.story({title:'The Ember Road',steps:[
  {kind:'talk',name:'Speak to Orla',text:['The night watch lost its flame.','Carry this ember north.'],gives:'Ember'},
  {kind:'lights',name:'Light the lanterns',pattern:'000',needs:'Ember'},
  {kind:'duel',name:'The stone sentinel',hits:2},
  {kind:'find',name:'Claim the sunstone',gives:'Sunstone'}
],ending:'The pass is open.'});
