{
  const timer=setInterval(()=>{
    const report=window.report;
    if(!report?.ready&&!report?.errors?.length)return;
    clearInterval(timer);
    parent.postMessage({type:'studio-preview',id:location.pathname.split('/')[1],
      ready:!!report.ready&&!report.errors.length},'*');
  },150);
}
