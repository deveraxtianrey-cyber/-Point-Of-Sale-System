// dashboard.js - fetch sales report and wire UI
$(function(){
  function fmt(n){ return parseFloat(n||0).toFixed(2); }

  function getCurrency(){
    try{
      var s = JSON.parse(localStorage.getItem('store_info')||'{}');
      return s.currency || '$';
    }catch(e){ return '$'; }
  }

  function getStoreInfo(){
    try{
      return JSON.parse(localStorage.getItem('store_info')||'{}');
    }catch(e){ return {}; }
  }

  function renderStoreInfo(){
    var s = getStoreInfo();
    var name = s.name || 'Store Name';
    var address = s.address || '';
    var phone = s.phone || '';
    var email = s.email || '';
    var meta = [];
    if(address) meta.push(address);
    if(phone) meta.push('Phone: ' + phone);
    if(email) meta.push('Email: ' + email);
    $('#store-name').text(name);
    $('#store-meta').text(meta.join(' · '));
  }

  async function loadReport(start, end){
    $('#report-table tbody').empty();
    $('#tot-sub,#tot-dis,#tot-tot,#tot-paid,#tot-bal').text('0.00');
    try{
      var resp = await window.PosDB.getSalesReport(start, end);
      if(!resp || !resp.sales) return;
      var totals = {subtotal:0,discount:0,total:0,paid:0,balance:0};
      resp.sales.forEach(function(s){
        var tr = $('<tr>');
        tr.append($('<td>').text(s.id));
        tr.append($('<td>').text(s.created_at));
        tr.append($('<td>').text(fmt(s.subtotal)));
        tr.append($('<td>').text(fmt(s.discount)));
        tr.append($('<td>').text(fmt(s.total)));
        tr.append($('<td>').text(fmt(s.paid)));
        tr.append($('<td>').text(fmt(s.balance)));
        $('#report-table tbody').append(tr);

        totals.subtotal += parseFloat(s.subtotal||0);
        totals.discount += parseFloat(s.discount||0);
        totals.total += parseFloat(s.total||0);
        totals.paid += parseFloat(s.paid||0);
        totals.balance += parseFloat(s.balance||0);
      });
      var cur = getCurrency();
      $('#tot-sub').text(cur + ' ' + fmt(totals.subtotal));
      $('#tot-dis').text(cur + ' ' + fmt(totals.discount));
      $('#tot-tot').text(cur + ' ' + fmt(totals.total));
      $('#tot-paid').text(cur + ' ' + fmt(totals.paid));
      $('#tot-bal').text(cur + ' ' + fmt(totals.balance));
    }catch(err){
      console.error('Failed to load report:', err);
    }
  }

  function renderTodaySummary(sales, totalItems){
    var count = sales.length || 0;
    var total = 0;
    sales.forEach(function(s){ total += parseFloat(s.total||0); });
    var avg = count ? (total / count) : 0;
    var cur = getCurrency();
    $('#today-count').text(count);
    $('#today-total').text(cur + ' ' + fmt(total));
    $('#today-avg').text(cur + ' ' + fmt(avg));
    $('#today-items').text(totalItems ? totalItems : 0);
  }

  async function loadTodaySummary(){
    var today = window.PosDB.getLocalDateString();
    try{
      var resp = await window.PosDB.getSalesReport(today, today);
      renderTodaySummary(resp.sales || [], resp.total_items || 0);
    }catch(err){
      console.error('Failed to load today summary:', err);
    }
  }

  $('#filter').on('click', function(){
    var start = $('#start-date').val();
    var end = $('#end-date').val();
    loadReport(start,end);
    // also refresh today's top summary
    loadTodaySummary();
  });

  $('#export').on('click', async function(){
    var start = $('#start-date').val();
    var end = $('#end-date').val();
    try{
      await window.PosDB.exportSalesCsv(start, end);
    }catch(err){
      alert('Export failed: ' + (err && err.message ? err.message : 'Unknown error'));
    }
  });

  $('#day-end').on('click', function(){
    window.open('day_end.html', '_blank');
  });

  // load today's by default
  var today = window.PosDB.getLocalDateString();
  $('#start-date').val(today);
  $('#end-date').val(today);
  loadReport(today,today);
  loadTodaySummary();
  renderStoreInfo();

  // refresh store info when the page loads (settings changes will be visible on reload)
});
