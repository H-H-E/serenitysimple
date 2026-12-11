/* Static reading pages: local-only email drafting. No requests or analytics. */
for(const form of document.querySelectorAll('[data-inquiry-form]')){
 form.hidden=false;
 form.addEventListener('submit',event=>{
  event.preventDefault();if(!form.reportValidity())return;
  const data=new FormData(form),name=String(data.get('name')||'').trim();
  const subject="Richiesta a Serenity Power da "+name;
  const body=`Nome: ${name}\nEmail: ${data.get('email')}\nAzienda: ${data.get('company')}\nSettore: ${data.get('industry')||'Non specificato'}\n\nMessaggio:\n${data.get('message')}`;
  form.querySelector('[data-draft-text]').value=`To: contact@serenitypower.ca\nSubject: ${subject}\n\n${body}`;
  const link=form.querySelector('[data-mail-link]');link.href='mailto:contact@serenitypower.ca?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
  form.querySelector('.document-draft').hidden=false;link.focus();
 });
 form.querySelector('[data-copy-draft]')?.addEventListener('click',async()=>{
  const field=form.querySelector('[data-draft-text]'),status=form.querySelector('[data-copy-status]');
  try{await navigator.clipboard.writeText(field.value);status.textContent='Dettagli email copiati.';}catch{field.focus();field.select();status.textContent='Seleziona e copia il testo della bozza.';}
 });
}
