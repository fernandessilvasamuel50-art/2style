try {
  if (!sessionStorage.getItem('2style-intro')) {
    document.documentElement.classList.add('first-visit');
    sessionStorage.setItem('2style-intro','1');
  }
} catch { /* Browsers can block session storage. */ }

for (const piece of document.querySelectorAll('.piece')) {
  const photos = [...piece.querySelectorAll('.gallery figure')];
  const buttons = [...piece.querySelectorAll('[data-photo]')];
  if (!buttons.length) continue;
  const show = index => {
    photos.forEach((photo,i)=>{
      photo.hidden=i!==index;
      photo.classList.toggle('swap-in',i===index);
    });
    buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
  };
  photos.slice(1).forEach(photo=>{photo.hidden=true;});
  buttons.forEach((button,i)=>button.addEventListener('click',()=>show(i)));
}
const filters = [...document.querySelectorAll('[data-size]')];
const pieces = [...document.querySelectorAll('#disponiveis .piece')];
for (const button of filters) button.addEventListener('click',()=>{
  const size = button.dataset.size;
  for (const piece of pieces) piece.hidden=Boolean(size&&!piece.dataset.sizes.split('|').includes(size));
  for (const filter of filters) filter.setAttribute('aria-pressed',String(filter===button));
  document.getElementById('filter-count').textContent=pieces.filter(piece=>!piece.hidden).length+' modelos';
});
for (const form of document.querySelectorAll('form[data-demand]')) form.addEventListener('submit',async event=>{
  event.preventDefault();
  const status=form.querySelector('[role=status]');
  const button=event.submitter;
  button.disabled=true;
  status.textContent='Enviando…';
  try {
    const payload={...Object.fromEntries(new FormData(form)),kind:form.dataset.demand};
    const response=await fetch('/api/restock',{method:'POST',headers:{'Content-Type':'application/json','X-2style-Request':'1'},body:JSON.stringify(payload)});
    const body=await response.json();
    if (!response.ok) throw Error(body.error||'Não foi possível registrar. Tente novamente.');
    status.textContent=body.message;
    form.reset();
  } catch(error) {
    status.textContent=error.message;
  } finally {
    button.disabled=false;
  }
});

