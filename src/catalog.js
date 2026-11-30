import { readFileSync } from 'node:fs';
import { all, one } from './db.js';

const logo = readFileSync(new URL('../public/logo.png', import.meta.url)).toString('base64');
const css = readFileSync(new URL('../public/catalog.css', import.meta.url), 'utf8');
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const money = value => new Intl.NumberFormat('pt-BR', {style:'currency', currency:'BRL'}).format(value / 100);
const freight = 1000;

export function catalogData(db, company) {
  const products = all(db, 'SELECT id,name,details FROM products WHERE company=? ORDER BY name,id', company);
  const pictures = all(db, 'SELECT id,product FROM images WHERE company=? ORDER BY created,id', company);
  const variants = all(db, "SELECT v.id,v.product,v.color,v.size,v.price,COALESCE(SUM(l.qty),0) available FROM variants v LEFT JOIN lots l ON l.item=v.id AND l.company=v.company AND l.kind='goods' WHERE v.company=? GROUP BY v.id ORDER BY v.color,v.size",company);
  const byProduct = rows => {
    const groups = new Map();
    for (const row of rows) {
      if (!groups.has(row.product)) groups.set(row.product, []);
      groups.get(row.product).push(row);
    }
    return groups;
  };
  const photos = byProduct(pictures);
  const sizes = byProduct(variants);
  return products.map(product => ({
    ...product,
    details: JSON.parse(product.details),
    images: photos.get(product.id) ?? [],
    variants: sizes.get(product.id) ?? []
  }));
}

function whatsapp(product, variant, phone) {
  const message = [
    'Olá, 2STYLE! Quero pedir esta camiseta:',
    product.name,
    'Cor: ' + variant.color + ' · Tamanho: ' + variant.size,
    'Camiseta: ' + money(variant.price),
    'Entrega em Ariquemes: ' + money(freight),
    'Total com entrega: ' + money(variant.price + freight),
    'Pode confirmar a disponibilidade?'
  ].join('\n');
  return 'https://wa.me/' + phone + '?text=' + encodeURIComponent(message);
}

function requestForm(product, variants, kind) {
  const reserve = kind === 'reserve';
  const key = esc(product.id) + '-' + kind;
  return `<details class="request"><summary>${reserve?'Solicitar reserva':'Tenho interesse'} <span aria-hidden="true">+</span></summary>
    <form method="post" action="/api/restock" data-demand="${kind}">
      <p id="help-${key}">${reserve?'Pedido para uma próxima remessa, sujeito à disponibilidade do fornecedor. Nenhuma compra ou cobrança é feita.':'Ajude a 2STYLE a escolher o que repor. Se quiser ser avisado, informe seu WhatsApp.'}</p>
      <label>Cor e tamanho desejados<select name="variant" required>${variants.map(v=>`<option value="${esc(v.id)}">${esc(v.color)} · ${esc(v.size)}</option>`).join('')}</select></label>
      ${reserve?'<label>Quantidade<input name="qty" type="number" min="1" max="10" value="1" required></label><label>Nome<input name="name" autocomplete="name" maxlength="80" required></label>':''}
      <label>WhatsApp ${reserve?'':'(opcional)'}<input name="phone" type="tel" autocomplete="tel" maxlength="24" ${reserve?'required':''}></label>
      <label class="consent"><input name="consent" type="checkbox" ${reserve?'required':''}> Autorizo contato da 2STYLE pelo WhatsApp sobre esta reposição. <a href="#privacidade">Uso dos dados</a></label>
      <div hidden><label>Website<input name="website" tabindex="-1" autocomplete="off"></label></div>
      <button class="ink" type="submit">${reserve?'Enviar solicitação':'Registrar interesse'} <span aria-hidden="true">↗</span></button>
      <p role="status" class="feedback" aria-live="polite"></p>
    </form>
  </details>`;
}

export function catalogHTML(db, company, embedded=false, interactive=false) {
  const products = catalogData(db, company).filter(p=>p.variants.length);
  const settings = JSON.parse(one(db,'SELECT settings FROM companies WHERE id=?',company).settings);
  const phone = String(settings.whatsapp||'5569993846851').replace(/\D/g,'');
  const inStock = products.filter(p=>p.variants.some(v=>v.available>0));
  const archive = products.filter(p=>!p.variants.some(v=>v.available>0));
  const feature = inStock.find(p=>p.images.length) || archive.find(p=>p.images.length);
  const featureSrc = feature ? '/media/'+feature.images[0].id : '';
  const gallery = p => p.images.length ? p.images.map((im,index)=>{
    const data=embedded?one(db,'SELECT mime,bytes FROM images WHERE id=?',im.id):null;
    const src=data?'data:'+data.mime+';base64,'+Buffer.from(data.bytes).toString('base64'):'/media/'+esc(im.id);
    return `<figure class="photo" id="foto-${esc(p.id)}-${index}"><img src="${src}" alt="${esc(p.name)} — foto ${index+1}" width="900" height="900" loading="lazy" decoding="async"></figure>`;
  }).join('') : '<div class="photo no-image">Foto em breve</div>';
  const card = (p,index) => {
    const live=p.variants.filter(v=>v.available>0), gone=p.variants.filter(v=>v.available===0);
    const prices=[...new Set((live.length?live:p.variants).map(v=>v.price))];
    const stock=live.reduce((n,v)=>n+v.available,0);
    const description=String(p.details.description||'').replace(/Marca na imagem:\s*[^.]+\.\s*/i,'').replace(/\b(?:Cor|Tamanho):\s*[^.]+\.\s*/gi,'').replace(/^Composição:\s*/i,'').trim();
    return `<article class="piece" id="peca-${esc(p.id)}" data-sizes="${esc(live.map(v=>v.size).join('|'))}">
      <div class="piece-index"><span>${String(index+1).padStart(2,'0')} / 2STYLE</span><span>${!live.length?'ESGOTADA':stock===1?'ÚLTIMA UNIDADE':'EM ESTOQUE'}</span></div>
      <div class="gallery">${gallery(p)}</div>
      ${interactive&&p.images.length>1?`<div class="photo-nav" aria-label="Fotos de ${esc(p.name)}">${p.images.map((_,i)=>`<button type="button" data-photo="${i}" aria-pressed="${i===0}">Foto ${i+1}</button>`).join('')}</div>`:''}
      <div class="piece-meta"><h3>${esc(p.name)}</h3><p>${prices.length>1?'A partir de ':''}${money(Math.min(...prices))}</p></div>
      ${description?`<p class="description">${esc(description)}</p>`:''}
      ${live.length?`<fieldset class="variants"><legend>Escolha cor e tamanho</legend>
        ${live.map((v,i)=>`<div class="choice"><label><input type="radio" name="size-${esc(p.id)}" ${i===0?'checked':''}><span>${esc(v.color)} / ${esc(v.size)}${prices.length>1?' · '+money(v.price):''}</span></label>
        ${phone?`<a class="ink order" href="${whatsapp(p,v,phone)}" rel="noreferrer">Pedir no WhatsApp <span aria-hidden="true">↗</span></a>`:''}</div>`).join('')}
      </fieldset>`:''}
      ${gone.length?`<p class="variants-out">${gone.map(v=>esc(v.color)+' / '+esc(v.size)).join(' · ')} — sem estoque</p>`:''}
      ${interactive&&gone.length?requestForm(p,gone,'interest')+requestForm(p,gone,'reserve'):''}
    </article>`;
  };
  const sizes=[...new Set(inStock.flatMap(p=>p.variants.filter(v=>v.available>0).map(v=>v.size)))].sort();
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#000"><title>2STYLE · Da rua, pra rua</title>${embedded?'':'<link rel="icon" href="/logo.png" type="image/png">'}<style>${css}</style>${interactive?'<script src="/catalog-ui.js" defer></script>':''}</head><body id="topo">
  <a class="skip" href="#disponiveis">Pular para as camisetas</a>
  <header class="mast"><a href="#topo" aria-label="2STYLE, início"><img src="${embedded?'data:image/png;base64,'+logo:'/logo.png'}" alt="2STYLE" width="70" height="70"></a><nav aria-label="Catálogo"><a href="#disponiveis">Disponíveis</a><a href="#arquivo">Esgotadas</a></nav><span class="location">ARIQUEMES / RO</span></header>
  <main>
    <section class="hero" aria-labelledby="campaign"><div class="hero-copy"><p class="stamp">2STYLE / CATÁLOGO</p><h1 id="campaign"><span><b>DA RUA,</b></span><span><b>PRA RUA.</b></span></h1><a class="hero-link" href="#disponiveis">Explorar camisetas <span aria-hidden="true">↓</span></a></div>
    ${feature&&!embedded?`<figure class="hero-shot"><img src="${featureSrc}" fetchpriority="high" width="900" height="900" alt="${esc(feature.name)}"><figcaption>${esc(feature.name)}</figcaption></figure>`:''}</section>
    <div class="ticker"><span>ENTREGA EM ARIQUEMES</span><strong>${money(freight)}</strong><span>PEDIDOS PELO WHATSAPP ↗</span></div>
    <section class="floor" id="disponiveis"><div class="section-head"><div><p class="stamp">CATÁLOGO / EM ESTOQUE</p><h2>Disponíveis<br>agora.</h2></div><p>${inStock.length} ${inStock.length===1?'modelo':'modelos'}</p></div>
      ${interactive&&sizes.length>1?`<div class="filters" aria-label="Filtrar por tamanho"><button type="button" data-size="" aria-pressed="true">Todos</button>${sizes.map(size=>`<button type="button" data-size="${esc(size)}" aria-pressed="false">${esc(size)}</button>`).join('')}<output id="filter-count" aria-live="polite"></output></div>`:''}
      <div class="rack">${inStock.map((p,i)=>card(p,i)).join('')}</div>${!inStock.length?'<p>Sem peças disponíveis no momento. Veja os modelos esgotados abaixo.</p>':''}
    </section>
    <section class="floor archive" id="arquivo"><div class="section-head"><div><p class="stamp">CATÁLOGO / REPOSIÇÃO</p><h2>Peças<br>esgotadas.</h2></div><p>${archive.length} ${archive.length===1?'modelo':'modelos'}</p></div>
    <div class="rack">${archive.map((p,i)=>card(p,inStock.length+i)).join('')}</div>${!archive.length?'<p>Nenhum modelo esgotado no momento.</p>':''}</section>
  </main>
  <footer id="privacidade"><strong>2STYLE / Ariquemes</strong><p>${embedded?'Recorte do catálogo. Confirme preços e disponibilidade com a loja.':'Preço e estoque exibidos conforme o cadastro. Confirme o pedido pelo WhatsApp.'}</p>
  ${interactive?'<p>Usamos seu nome e WhatsApp para tratar a solicitação de reposição. O contato fica no painel privado da loja. Para corrigir ou solicitar exclusão dos dados, fale com a 2STYLE pelo WhatsApp.</p>':''}
  ${phone?`<a href="https://wa.me/${phone}" rel="noreferrer">Falar com a 2STYLE ↗</a>`:''}<a href="#topo">Voltar ao topo ↑</a></footer>
  </body></html>`;
}


