// billing.js — Step 1 & 2: load/render categories and items
$(function(){
  const $categories = $('#categories-list');
  const $itemsGrid = $('#items-grid');
  const $billItems = $('#bill-items');
  const $subtotal = $('#subtotal');
  // discount is now a percentage controlled by buttons
  const $discountPctDisplay = $('#discount-pct');
  const $discountInc = $('#discount-increase');
  const $discountDec = $('#discount-decrease');
  let discountPct = 0; // integer percentage (0..100)
  const $total = $('#total');
  const $cash = $('#cash');
  const $balance = $('#balance');

  // bill state
  let bill = [];
  // order type: 'dine-in' or 'takeout'
  let orderType = 'dine-in';

  function currency(v){ return Number(v).toFixed(2); }

  function findLine(itemId){ return bill.find(b => b.id == itemId); }

  function addItemToBill(item){
    let line = findLine(item.id);
    if(line){
      line.qty += 1;
      line.total = line.qty * line.price;
    } else {
      bill.push({ id: item.id, name: item.name, price: Number(item.price), qty: 1, total: Number(item.price), image: item.image_path || '' });
    }
    renderBill();
  }

  function renderBill(){
    $billItems.empty();
    if(bill.length === 0){
      $billItems.html('<div class="muted">No items added</div>');
    }
    let sub = 0;
    bill.forEach(line => {
      sub += line.total;
      const $ln = $('<div/>').addClass('bill-line').attr('data-id', line.id);
      // left: thumbnail + meta
      const $thumb = line.image ? $('<img/>').attr('src', line.image).attr('alt', line.name).addClass('bill-thumb') : null;
      const $meta = $('<div/>').addClass('meta').append($('<div/>').addClass('name').text(line.name)).append($('<div/>').addClass('price').text(currency(line.price)));
      const $left = $('<div/>').addClass('bill-left').append($thumb).append($meta);
      const $qty = $('<div/>').addClass('qty');
        const dec = $('<button type="button"/>').text('-').on('click', function(){ changeQty(line.id, -1); });
        const inc = $('<button type="button"/>').text('+').on('click', function(){ changeQty(line.id, 1); });
      $qty.append(dec).append($('<span/>').text(line.qty)).append(inc);
      const $right = $('<div/>').addClass('bill-right').append($qty).append($('<div/>').addClass('line-total').text(currency(line.total)));
      $ln.append($left).append($right);
      $billItems.append($ln);
    });
    $subtotal.text(currency(sub));
    recalcTotals();
  }

  function changeQty(id, delta){
    const ln = bill.find(b => b.id == id);
    if(!ln) return;
    ln.qty += delta;
    if(ln.qty <= 0){ bill = bill.filter(b=>b.id!=id); } else { ln.total = ln.qty * ln.price; }
    renderBill();
  }

  function recalcTotals(){
    const sub = bill.reduce((s,l)=>s + (l.total||0),0);
    const discAmount = Math.round((sub * (discountPct/100)) * 100) / 100; // two decimals
    const tot = Math.max(0, sub - discAmount);
    $total.text(currency(tot));
    // show discount amount in pct display tooltip (optional)
    $discountPctDisplay.attr('title', 'Discount amount: ' + currency(discAmount));
    const cashVal = parseFloat($cash.val()) || 0;
    const bal = cashVal - tot;
    $balance.text(currency(bal));
    return { subtotal: sub, discountAmount: discAmount, total: tot };
  }

  // listen for itemSelected events triggered by item cards
  $(document).on('itemSelected', function(e, item){ addItemToBill(item); });

  // discount buttons
  function setDiscountPct(pct){
    discountPct = Math.max(0, Math.min(100, Math.round(pct)));
    $discountPctDisplay.text(discountPct + '%');
    recalcTotals();
  }
  $discountInc.on('click', function(){ setDiscountPct(discountPct + 5); });
  $discountDec.on('click', function(){ setDiscountPct(discountPct - 5); });

  // order type button handlers
  $(document).on('click', '.order-type-btn', function(){
    $('.order-type-btn').removeClass('active');
    $(this).addClass('active');
    orderType = $(this).attr('data-type') || 'dine-in';
  });

  // Order number generator (temporary, per-page, non-persistent)
  const usedOrderNumbers = new Set();
  function generateOrderNumber(){
    // reset if full
    if(usedOrderNumbers.size >= 999){ usedOrderNumbers.clear(); }
    // try random attempts up to 20 times, then linear scan
    for(let i=0;i<20;i++){
      const n = Math.floor(Math.random()*999) + 1; // 1..999
      if(!usedOrderNumbers.has(n)){
        usedOrderNumbers.add(n);
        return n;
      }
    }
    // fallback linear find
    for(let n=1;n<=999;n++){
      if(!usedOrderNumbers.has(n)){
        usedOrderNumbers.add(n);
        return n;
      }
    }
    // if somehow none, reset and return 1
    usedOrderNumbers.clear(); usedOrderNumbers.add(1); return 1;
  }

  // current order number for this bill
  let currentOrderNumber = generateOrderNumber();
  $('#order-no').text('#' + currentOrderNumber);

  // keypad handlers — build a raw input and display auto-formatted to 2 decimals
  let cashRaw = '';// string of digits and optional '.' entered by keypad
  function updateCashDisplay(){
    if(cashRaw === '' || cashRaw === '.' ){
      $cash.val('0.00');
      recalcTotals();
      return;
    }
    // normalize: allow one dot
    let cleaned = cashRaw.replace(/[^0-9.]/g, '');
    const parts = cleaned.split('.');
    if(parts.length > 2){ // more than one dot, keep first
      cleaned = parts[0] + '.' + parts.slice(1).join('');
    }
    let num = parseFloat(cleaned);
    if (isNaN(num)) num = 0;
    $cash.val(num.toFixed(2));
    recalcTotals();
  }

  $(document).on('click', '.kp', function(){
    let key = $(this).text().trim();
    if($(this).hasClass('kp-back')){
      // remove last char
      cashRaw = cashRaw.slice(0, -1);
    } else if(key === '.'){
      // only allow one dot
      if (cashRaw.indexOf('.') === -1) {
        if(cashRaw === '') cashRaw = '0.'; else cashRaw += '.';
      }
    } else {
      // digit - ensure it's a single digit
      const digit = key.replace(/[^0-9]/g, '');
      if (digit === '') return;
      // if there's a dot, limit fractional part to 2 digits
      if (cashRaw.indexOf('.') !== -1) {
        const frac = cashRaw.split('.')[1] || '';
        if (frac.length >= 2) {
          // ignore extra fractional digits
        } else {
          cashRaw += digit;
        }
      } else {
        // no dot yet — append digit
        cashRaw += digit;
      }
    }
    updateCashDisplay();
  });

  $('#clear-bill').on('click', function(){ bill = []; cashRaw = ''; renderBill(); $cash.val('0.00'); setDiscountPct(0); recalcTotals(); document.querySelectorAll('.dragging').forEach(function(el){ el.classList.remove('dragging'); }); });

  // checkout: save bill to IndexedDB and open print window
  $('#checkout').on('click', async function(){
    if(bill.length === 0){ alert('No items in bill'); return; }
    const sub = parseFloat($subtotal.text()) || 0;
    // compute discount amount based on percentage
    const disc = Math.round((sub * (discountPct/100)) * 100) / 100;
    const tot = parseFloat($total.text()) || 0;
    const cashVal = parseFloat($cash.val()) || 0;
    const bal = parseFloat($balance.text()) || 0;

    // reserve the current order number to send, then immediately generate and display the next one
    const orderNumToSend = currentOrderNumber;
    currentOrderNumber = generateOrderNumber();
    $('#order-no').text('#' + currentOrderNumber);

    const payload = { subtotal: sub, discount: disc, total: tot, paid: cashVal, balance: bal, items: bill, order_type: orderType, order_number: orderNumToSend };

    try{
      const resp = await window.PosDB.createSale(payload);
      if(resp && resp.status === 'success'){
        // open client-side receipt page for reliable printing
        // try to include currency and shop info from store settings saved in localStorage (if present)
        var currency = '$', shopName = '', shopAddress = '', shopPhone = '';
        try{
          var s = JSON.parse(localStorage.getItem('store_info') || '{}');
          if(s){
            if(s.currency) currency = s.currency;
            if(s.name) shopName = s.name;
            if(s.address) shopAddress = s.address;
            if(s.phone) shopPhone = s.phone;
          }
        }catch(e){}
        const url = 'receipt.html?sale_id=' + encodeURIComponent(resp.sale_id)
          + '&currency=' + encodeURIComponent(currency)
          + '&shop_name=' + encodeURIComponent(shopName)
          + '&shop_address=' + encodeURIComponent(shopAddress)
          + '&shop_phone=' + encodeURIComponent(shopPhone)
        ;
        window.open(url, '_blank');

        // clear current bill
        bill = []; cashRaw = ''; renderBill(); $cash.val('0.00'); setDiscountPct(0); recalcTotals();
        // remove any lingering dragging classes so UI interactions (like focusing inputs) work
        document.querySelectorAll('.dragging').forEach(function(el){ el.classList.remove('dragging'); });
        // dispatch a synthetic mouseup/touchend to reset any internal isDown state in drag handlers
        try{ window.dispatchEvent(new MouseEvent('mouseup')); }catch(e){}
        try{ window.dispatchEvent(new Event('touchend')); }catch(e){}
        // reload to fully reset app state after checkout
        setTimeout(function(){ try{ location.reload(); }catch(e){} }, 450);
      } else {
        alert('Checkout failed: ' + ((resp && resp.message) || 'Unknown'));
      }
    }catch(err){
      alert('Checkout error: ' + (err && err.message ? err.message : 'Unknown error'));
    }
  });

  function buildReceiptHtml(saleId, payload, createdAt){
    let rows = '';
    payload.items.forEach(it => {
      rows += `<tr><td>${it.name}</td><td style="text-align:center">${it.qty}</td><td style="text-align:right">${Number(it.price).toFixed(2)}</td><td style="text-align:right">${Number(it.total).toFixed(2)}</td></tr>`;
    });
    return `<!doctype html><html><head><meta charset="utf-8"><title>Receipt</title><style>body{font-family:Arial;font-size:12px}table{width:100%;border-collapse:collapse}td,th{padding:6px}th{border-bottom:1px solid #ccc}</style></head><body><h3>Receipt #${saleId}</h3><div>${new Date(createdAt).toLocaleString()}</div><table><thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead><tbody>${rows}</tbody></table><hr><div>Subtotal: ${payload.subtotal.toFixed(2)}</div><div>Discount: ${payload.discount.toFixed(2)}</div><div><strong>Total: ${payload.total.toFixed(2)}</strong></div><div>Paid: ${payload.paid.toFixed(2)}</div><div>Balance: ${payload.balance.toFixed(2)}</div></body></html>`;
  }

  function showError($container, msg){
    $container.html('<div class="error">'+(msg||'Failed to load')+'</div>');
  }

  function renderCategories(list){
    const categories = Array.isArray(list) ? list : [];
    $categories.empty();

    const $allBtn = $('<button type="button"/>')
      .addClass('category-btn active')
      .text('All')
      .attr('data-category', '__ALL__');
    $allBtn.on('click', function(){
      $('.category-btn').removeClass('active');
      $(this).addClass('active');
      $(document).trigger('categorySelected', ['__ALL__']);
      fetchItemsForCategory('__ALL__');
    });
    $categories.append($allBtn);

    categories.forEach(cat => {
      const btn = $('<button type="button"/>')
        .addClass('category-btn')
        .text(cat)
        .attr('data-category', cat);
      btn.on('click', function(){
        $('.category-btn').removeClass('active');
        $(this).addClass('active');
        $(document).trigger('categorySelected', [cat]);
        fetchItemsForCategory(cat);
      });
      $categories.append(btn);
    });

    fetchItemsForCategory('__ALL__');
  }

  function renderItems(items){
    $itemsGrid.empty();
    if(!Array.isArray(items) || items.length === 0){
      $itemsGrid.html('<div class="muted">No items in this category</div>');
      return;
    }

    items.forEach(it => {
      const $card = $('<div/>').addClass('item-card').attr('data-id', it.id).attr('data-name', it.name).attr('data-price', it.price);

      if(it.image_path && it.image_path.trim() !== ''){
        const $img = $('<img/>').attr('src', it.image_path).attr('alt', it.name);
        // If image fails to load, hide it and show name large
        $img.on('error', function(){
          $(this).remove();
          $card.append($('<div/>').addClass('item-name-large').text(it.name));
        });
        $card.append($img);
        // Also include name small under image
        $card.append($('<div/>').addClass('item-name').text(it.name));
      } else {
        $card.append($('<div/>').addClass('item-name-large').text(it.name));
      }

      // price
      $card.append($('<div/>').addClass('item-price').text(Number(it.price).toFixed(2)));

      $card.on('click', function(){
        // trigger a global event for adding to bill
        $(document).trigger('itemSelected', [it]);
      });

      $itemsGrid.append($card);
    });
  }

  async function fetchItemsForCategory(category){
    $itemsGrid.html('<div class="muted">Loading items...</div>');
    try{
      const items = await window.PosDB.getItems({ category: category });
      renderItems(items.map(i => ({
        id: i.id,
        name: i.name,
        price: parseFloat(i.price),
        image_path: i.image_path && i.image_path !== '' ? i.image_path : null
      })));
    }catch(err){
      console.warn('getItems failed:', err);
      showError($itemsGrid, 'Failed to load items');
    }
  }

  // initial load of categories
  window.PosDB.getCategories()
    .then(function(categories){
      renderCategories(categories);
    })
    .catch(function(err){
      console.warn('getCategories failed:', err);
      const fallback = ['Beverages','Snacks','Stationery','Produce'];
      renderCategories(fallback);
    });

  // Search: filter by item name or category (debounced)
  const $search = $('#category-search');
  let searchTimer = null;
  async function performSearch(query){
    query = (query || '').trim();
    // If empty, show all categories and clear items grid
    if(query === ''){
      // show all category buttons
      $('.category-btn').show();
      // if a category is active, reload its items, otherwise clear grid
      const $active = $('.category-btn.active');
      if($active.length){
        fetchItemsForCategory($active.attr('data-category'));
      } else {
        $itemsGrid.html('<div class="muted">Search or select a category</div>');
      }
      return;
    }

    // highlight/hide categories that do not match the query (keep All visible)
    const q = query.toLowerCase();
    $('.category-btn').each(function(){
      const catKey = $(this).attr('data-category');
      const txt = ($(this).text()||'').toLowerCase();
      if(catKey === '__ALL__' || txt.indexOf(q) !== -1){ $(this).show(); } else { $(this).hide(); }
    });

    // perform IndexedDB search for items matching name OR category
    $itemsGrid.html('<div class="muted">Searching...</div>');
    try{
      const items = await window.PosDB.getItems({ search: query });
      renderItems(items.map(i => ({
        id: i.id,
        name: i.name,
        price: parseFloat(i.price),
        image_path: i.image_path && i.image_path !== '' ? i.image_path : null
      })));
    }catch(err){
      $itemsGrid.html('<div class="muted">Search failed</div>');
    }
  }

  $search.on('input', function(){
    const v = $(this).val() || '';
    clearTimeout(searchTimer);
    searchTimer = setTimeout(function(){ performSearch(v); }, 200);
  });

  // Enable drag-to-scroll for overflow containers (mouse and touch)
  function enableDragScroll(selector){
    const els = document.querySelectorAll(selector);
    els.forEach(el => {
      let isDown = false;
      let startX, startY, scrollLeft, scrollTop;
      el.addEventListener('mousedown', function(e){
        // don't start dragging when interacting with inputs, buttons, links, or contenteditable elements
        if(e.target.closest && e.target.closest('input, textarea, select, button, a, [contenteditable]')) return;
        isDown = true;
        el.classList.add('dragging');
        startX = e.pageX - el.offsetLeft;
        startY = e.pageY - el.offsetTop;
        scrollLeft = el.scrollLeft;
        scrollTop = el.scrollTop;
      });
      window.addEventListener('mouseup', function(){
        if(isDown){ isDown = false; el.classList.remove('dragging'); }
      });
      el.addEventListener('mousemove', function(e){
        if(!isDown) return;
        e.preventDefault();
        const x = e.pageX - el.offsetLeft;
        const y = e.pageY - el.offsetTop;
        const walkX = x - startX;
        const walkY = y - startY;
        el.scrollLeft = scrollLeft - walkX;
        el.scrollTop = scrollTop - walkY;
      });
      // touch
      el.addEventListener('touchstart', function(e){
        if(e.target.closest && e.target.closest('input, textarea, select, button, a, [contenteditable]')) return;
        isDown = true;
        el.classList.add('dragging');
        startX = e.touches[0].pageX - el.offsetLeft;
        startY = e.touches[0].pageY - el.offsetTop;
        scrollLeft = el.scrollLeft;
        scrollTop = el.scrollTop;
      }, {passive:false});
      el.addEventListener('touchmove', function(e){
        if(!isDown) return;
        const x = e.touches[0].pageX - el.offsetLeft;
        const y = e.touches[0].pageY - el.offsetTop;
        el.scrollLeft = scrollLeft - (x - startX);
        el.scrollTop = scrollTop - (y - startY);
        e.preventDefault();
      }, {passive:false});
      el.addEventListener('touchend', function(){ isDown = false; el.classList.remove('dragging'); });
    });
  }

  // initialize drag scrolling on the main overflow areas
  enableDragScroll('#categories-list');
  enableDragScroll('.section-items .items-grid');
  enableDragScroll('#bill-items');
  // also enable dragging on the bill top container so users can drag-scroll the bill area
  enableDragScroll('.bill-top');

});

