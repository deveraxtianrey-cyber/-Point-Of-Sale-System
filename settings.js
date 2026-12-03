$(function(){
  const STORE_KEY = 'store_info';
  // init controls
  const $storeName = $('#store-name');
  const $currency = $('#currency');
  const $storeAddress = $('#store-address');
  const $phone = $('#phone');
  const $email = $('#email');
  const $saveStore = $('#save-store');
  const $clearStore = $('#clear-store');
  const $storePreview = $('#store-preview');

  function loadStore(){
    const s = JSON.parse(localStorage.getItem(STORE_KEY) || '{}');
    $storeName.val(s.name || '');
    $currency.val(s.currency || '$');
    $storeAddress.val(s.address || '');
    $phone.val(s.phone || '');
    $email.val(s.email || '');
    renderStorePreview();
  }
  function renderStorePreview(){
    const name = $storeName.val() || 'Store Name';
    const currency = $currency.val() || '$';
    const address = $storeAddress.val() || 'Address line';
    const phone = $phone.val() || '';
    const email = $email.val() || '';
    let html = '<strong>'+escapeHtml(name)+'</strong>';
    html += '<div class="small">'+escapeHtml(address)+'</div>';
    if(phone) html += '<div class="small">Phone: '+escapeHtml(phone)+'</div>';
    if(email) html += '<div class="small">Email: '+escapeHtml(email)+'</div>';
    html += '<div style="margin-top:8px">Currency: <strong>'+escapeHtml(currency)+'</strong></div>';
    $storePreview.html(html);
  }
  function escapeHtml(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

  $saveStore.on('click', function(){
    const payload = { name: $storeName.val(), currency: $currency.val(), address: $storeAddress.val(), phone: $phone.val(), email: $email.val() };
    localStorage.setItem(STORE_KEY, JSON.stringify(payload));
    renderStorePreview();
    alert('Store info saved');
  });
  $clearStore.on('click', function(){ localStorage.removeItem(STORE_KEY); loadStore(); });

  $storeName.on('input', renderStorePreview);
  $currency.on('input', renderStorePreview);
  $storeAddress.on('input', renderStorePreview);
  $phone.on('input', renderStorePreview);
  $email.on('input', renderStorePreview);

  // initialize
  loadStore();

  // Admin PIN management
  const $currentPin = $('#current-pin');
  const $newPin = $('#new-pin');
  const $confirmPin = $('#confirm-pin');
  const $updatePin = $('#update-pin');
  const $lockAdmin = $('#lock-admin');

  $updatePin.on('click', async function(){
    const current = ($currentPin.val() || '').trim();
    const next = ($newPin.val() || '').trim();
    const confirm = ($confirmPin.val() || '').trim();

    if(!current || !next){
      alert('Please enter your current PIN and a new PIN.');
      return;
    }
    if(next !== confirm){
      alert('New PIN and confirmation do not match.');
      return;
    }

    try{
      await window.PosAuth.changePin(current, next);
      $currentPin.val('');
      $newPin.val('');
      $confirmPin.val('');
      alert('Admin PIN updated successfully.');
    }catch(err){
      alert(err && err.message ? err.message : 'Failed to update PIN');
    }
  });

  $lockAdmin.on('click', function(){
    if(window.PosAuth){
      window.PosAuth.lock();
    }
  });

  const $resetModal = $('#reset-modal');
  const $resetPinInput = $('#reset-confirm-pin');
  const $resetModalError = $('#reset-modal-error');
  const $resetConfirmBtn = $('#reset-confirm');

  function openResetModal(){
    $resetPinInput.val('');
    $resetModalError.text('');
    $resetModal.addClass('open');
    $resetPinInput.focus();
  }

  function closeResetModal(){
    $resetModal.removeClass('open');
    $resetPinInput.val('');
    $resetModalError.text('');
  }

  $('#reset-db').on('click', openResetModal);
  $('#reset-cancel').on('click', closeResetModal);
  $resetModal.on('click', function(e){
    if(e.target === this) closeResetModal();
  });

  async function executeReset(){
    const pin = ($resetPinInput.val() || '').trim();
    if(!pin){
      $resetModalError.text('Please enter your Admin PIN to confirm.');
      $resetPinInput.focus();
      return;
    }

    $resetConfirmBtn.prop('disabled', true);
    $resetModalError.text('');
    try{
      const valid = await window.PosAuth.verifyPin(pin);
      if(!valid){
        $resetModalError.text('Incorrect Admin PIN.');
        $resetPinInput.val('').focus();
        return;
      }
      await window.PosDB.resetDatabase();
      closeResetModal();
      alert('Database cleared! It is now brand new.');
      window.location.href = 'billing.html';
    }catch(err){
      $resetModalError.text(err && err.message ? err.message : 'Failed to reset database.');
    }finally{
      $resetConfirmBtn.prop('disabled', false);
    }
  }

  $resetConfirmBtn.on('click', executeReset);
  $resetPinInput.on('keydown', function(e){
    if(e.key === 'Enter'){
      e.preventDefault();
      executeReset();
    } else if(e.key === 'Escape'){
      closeResetModal();
    }
  });

  // PWA Install link in Settings
  const $installLink = $('#install-app-link');
  const $installStatus = $('#install-status-text');

  function refreshInstallUI(){
    if(!window.PosPWA) return;
    if(window.PosPWA.isInstalled()){
      $installStatus.text('POS App is already installed on this device.');
      $installLink.hide();
    } else if(window.PosPWA.canInstall()){
      $installStatus.text('Ready to install on this device for offline use.');
      $installLink.show();
    } else {
      $installStatus.text('On iPhone/iPad: tap Share → "Add to Home Screen". On Chrome/Edge: use the browser install icon.');
      $installLink.show();
    }
  }

  $installLink.on('click', async function(e){
    e.preventDefault();
    if(window.PosPWA && window.PosPWA.canInstall()){
      await window.PosPWA.promptInstall();
      refreshInstallUI();
    } else {
      alert('To install:\n• Chrome / Edge / Android: tap the browser menu or address-bar Install icon.\n• iPhone / iPad (Safari): tap Share → "Add to Home Screen".');
    }
  });

  window.addEventListener('pos-pwa-state-change', refreshInstallUI);
  refreshInstallUI();

});