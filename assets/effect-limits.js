// Numeric API rules shared by the engine, source diagnostics and Studio contracts.
const bounded=(min,max,integer=false)=>integer?{min,max,integer}:{min,max};
const seed=bounded(0,4294967295,true);
const unit=bounded(0,1);
export const fogDistance=bounded(1,100000);
export const climateLimits={
  hour:bounded(0,24),humidity:unit,grade:unit,scatter:unit,sun:unit,fog:bounded(0,.025),
  fogDistance,wind:unit,cloud:unit,exposure:bounded(0,2),bloom:unit,rain:unit,roughness:unit
};
export const burstLimits={seed,capacity:bounded(1,4096,true),wind:bounded(-500,500)};
export const particleSizes={
  rain:{radius:.018,max:.1,stretch:10},snow:{radius:.055,max:.25,stretch:1},
  dust:{radius:.035,max:.25,stretch:1},spray:{radius:.05,max:.5,stretch:1}
};
export const particleLimits={
  seed,count:bounded(1,32768,true),width:bounded(.01,100000),height:bounded(.01,100000),
  fall:bounded(-500,500),radius:bounded(.0001,.5),stretch:bounded(.01,100),
  gravity:bounded(-500,500),life:bounded(.01,120),spread:bounded(0,500)
};
export const sizeHint='Radius sizes one particle in metres. Omit radius for the preset size. Use width and height for coverage.';
export function invalidValue(key,value,rule){
  const {min,max,integer}=rule;
  if(!Number.isFinite(value)||value<min||value>max||(integer&&!Number.isInteger(value)))
    return key+' must be '+(integer?'an integer ':'')+'in '+min+'..'+max+' (received '+String(value)+')';
}
export function validateOptions(api,values,rules,kind){
  for(const [key,value] of Object.entries(values)){
    if(!Object.hasOwn(rules,key))throw Error('Invalid '+api+' parameter '+key);
    const issue=invalidValue(key,value,rules[key]);
    if(issue)throw RangeError(api+': '+issue+(key==='radius'?'. '+sizeHint:''));
  }
  if(kind){
    const issue=particleIssue(kind,values.radius,values.stretch);
    if(issue)throw RangeError(api+': '+issue+'. '+sizeHint);
  }
}
export function particleIssue(kind,radius,stretch){
  if(Object.hasOwn(particleSizes,kind)&&radius>particleSizes[kind].max)
    return kind+' radius exceeds '+particleSizes[kind].max+' m (received '+radius+')';
  if(radius*stretch>2)return 'radius x stretch exceeds 2 m. Reduce stretch or radius';
}
export function fogDensity(distance){
  const issue=invalidValue('fogDistance',distance,fogDistance);
  if(issue)throw RangeError(issue+'. Use metres to 50% fog.');
  return Math.sqrt(Math.LN2)/distance;
}
