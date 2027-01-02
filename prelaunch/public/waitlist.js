(async ()=>{
 const form=document.getElementById('boarding-form');if(!form)return;
 const button=form.querySelector('button'), result=document.getElementById('signup-result');
 const warning=document.getElementById('consent-warning'),inboxLink=document.getElementById('inbox-link'),email=form.email,consent=form.consent;
 const buttonLabel=button.querySelector('.button-label'),arrow=button.querySelector('.button-arrow');
 let token='',widget=null,busy=false,complete=false,blocked=false,retryFailed=false,navigationFailed=false,pendingLabel='';
 const label='Join the boarding list';
 const validEmail=()=>{const s=email.value.trim();return email.validity.valid&&s.length<=254&&/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,63}$/i.test(s)&&s.split('@')[0].length<=64&&!s.includes('..')&&!s.startsWith('.')&&!s.split('@')[0].endsWith('.')};
 const clearConsentWarning=()=>{warning.textContent='';consent.removeAttribute('aria-invalid')};
 const sync=()=>{
  button.disabled=busy||complete||blocked||!token||!validEmail();
  button.dataset.state=busy?'loading':complete?'success':blocked?'blocked':retryFailed?'error':'idle';
  form.dataset.state=navigationFailed?'navigation-error':button.dataset.state;
  button.setAttribute('aria-busy',String(busy));
  buttonLabel.textContent=busy||complete?pendingLabel:blocked?'Verification unavailable':retryFailed?'Try again':label;
  arrow.hidden=blocked||navigationFailed;
 };
 const message=text=>{result.textContent=text};
 const reset=()=>{token='';if(widget!==null&&window.turnstile){try{window.turnstile.reset(widget)}catch{message('Verification could not restart. Please refresh the page.')}}sync()};
 form.addEventListener('input',()=>{if(consent.checked)clearConsentWarning();sync()});
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(busy||complete||blocked||!token||!validEmail())return;
  if(!consent.checked){warning.textContent='Please check the required consent box to continue.';consent.setAttribute('aria-invalid','true');consent.focus();return;}
  clearConsentWarning();
  const submittedToken=token;pendingLabel=buttonLabel.textContent;token='';busy=true;retryFailed=false;sync();message('Preparing your boarding pass…');
  let retry=true;
  try{
   const r=await fetch('/api/waitlist',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify({email:form.email.value,consent:form.consent.checked,companyWebsite:form.companyWebsite.value,turnstileToken:submittedToken})});
   const data=await r.json();
   if(r.ok&&data.ok===true){
    // Do not remove the widget or flash a second button label: navigation unloads the page.
    complete=true;retry=false;
    message('Request accepted. Opening your inbox instructions.');
    try{window.location.assign('/check-your-inbox/')}
    catch{navigationFailed=true;message('Request accepted. Continue to your inbox instructions.');inboxLink.hidden=false;form.querySelectorAll('input').forEach(el=>el.disabled=true)}
    return;
   }
   message((data.message||'Please try again.')+(data.code?' ('+data.code+')':''));
   if(data.retry===false){blocked=true;retry=false}else{retryFailed=true}
  }catch{retryFailed=true;message('Unable to connect. Please try again.')}
  finally{busy=false;if(retry)reset();else sync()}
 });
 try{
  const response=await fetch('/api/waitlist/config',{cache:'no-store',credentials:'same-origin'});
  if(!response.ok)return;
  const config=await response.json();if(!config.enabled||!config.siteKey)return;
  form.hidden=false;sync();
  const script=document.createElement('script');script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';script.async=true;
  script.onload=()=>{try{widget=window.turnstile.render('#captcha',{sitekey:config.siteKey,action:'waitlist',callback:t=>{if(!complete&&!blocked){token=t;sync()}},'expired-callback':()=>{token='';sync()},'error-callback':()=>{token='';sync();if(!complete&&!blocked)message('Verification unavailable. Please reload and try again.')}});sync()}catch{message('Verification unavailable. Please reload and try again.')}};
  script.onerror=()=>{message('Verification unavailable. Please reload and try again.')};
  document.head.append(script);
 }catch{return}
})();
