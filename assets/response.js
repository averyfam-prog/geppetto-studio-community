const retry = 'Request one coherent JavaScript entry. Do not combine drafts.';
export function extract(text){
  const marks = [...text.matchAll(/^[ \t]*```([^\r\n]*)\r?$/gm)];
  if(!marks.length)return {code:text,offset:0};
  if(marks.length!==2 || !/^(?:js|javascript)?$/i.test(marks[0][1].trim()) ||
     marks[1][1].trim() || text.slice(0,marks[0].index).trim() ||
     text.slice(marks[1].index+marks[1][0].length).trim())return {reject:retry};
  const offset=marks[0].index+marks[0][0].length+1;
  return {code:text.slice(offset,marks[1].index),offset};
}
