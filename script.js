$(function(){
  async function loadCategoryOptions(){
    try{
      var cats = await window.PosDB.getCategories();
      var $list = $('#category-list');
      $list.empty();
      cats.forEach(function(cat){
        $list.append($('<option>').attr('value', cat));
      });
    }catch(err){
      console.warn('Failed to load categories:', err);
    }
  }

  loadCategoryOptions();

  $('#stockForm').on('submit', async function(e){
    e.preventDefault();
    var category = $('#category').val();
    var name = $('#name').val();
    var price = $('#price').val();
    var fileInput = $('#image')[0];
    var imageFile = fileInput && fileInput.files ? fileInput.files[0] : null;

    try {
      var resp = await window.PosDB.addStockItem({
        category: category,
        name: name,
        price: price,
        imageFile: imageFile
      });
      if(resp && resp.status === 'success'){
        alert('Item saved successfully');
        $('#stockForm')[0].reset();
        loadCategoryOptions();
      } else {
        alert('Error: ' + ((resp && resp.message) || 'Unknown error'));
      }
    } catch(err) {
      alert(err && err.message ? err.message : 'Failed to save item');
    }
  });
});
