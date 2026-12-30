// The kit handles movement, doors, camera, sword, buttons and dialogue.
// Add one interaction at a time. Keep sites tied to live positions.
Studio.quest(({town,site,say,goal,note})=>{
  const person=town.people[0];
  let met=false;
  function reset(){
    met=false;
    goal('Find '+person.name+' on the lane.');
  }
  reset();
  site('Speak with '+person.name,person.group.position,()=>{
    say(person.name+'\n'+(met?'Welcome back.':'Welcome to the village.'));
    note('Met '+person.name+' on the lane.');
    met=true;
    goal('Explore the houses. Press R to restart.');
  });
  return {reset,state:()=>({met})};
},{style:'dark-fantasy',village:{weather:'rain',season:'autumn'}});
