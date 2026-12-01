// ==========================================
// 1. LOGIN
// ==========================================
document.addEventListener("DOMContentLoaded", () => {
  const formLogin = document.getElementById("formLogin");
  if (formLogin) {
    formLogin.addEventListener("submit", async (e) => {
      e.preventDefault();

      const email = document.getElementById("email").value;
      const password = document.getElementById("password").value;

      try {
        const res = await fetch("../../app/controllers/login.php", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password })
        });

        const data = await res.json();

        if (data.success) {
          localStorage.setItem("email", data.email);
          localStorage.setItem("nombre", data.nombre);
          localStorage.setItem("rol", data.rol);

          alert("Inicio de sesión exitoso 🚀");
          window.location.href = "dashboard.html";
        } else {
          alert(data.error || "Credenciales incorrectas ❌");
        }
      } catch (err) {
        console.error("Error en login:", err);
        alert("No se pudo conectar con el servidor");
      }
    });
  }
});


// ==========================================
// 2. ALERTAS DE STOCK (Inventario)
// ==========================================
const inventarioPage = document.getElementById('tablaInventario') || document.getElementById('tabla-inventario');
if (inventarioPage) {
  const aplicarAlertaStock = () => {
    document.querySelectorAll("#tablaInventario tbody tr").forEach((fila) => {
      const stockTd = fila.children[3];
      if (stockTd) {
        const stock = parseInt(stockTd.textContent);
        stockTd.classList.remove("stock-bajo", "stock-alto", "stock-normal");
        if (!isNaN(stock)) {
          if (stock < 50) {
            stockTd.classList.add("stock-bajo");
          } else if (stock > 4000) {
            stockTd.classList.add("stock-alto");
          } else {
            stockTd.classList.add("stock-normal");
          }
        }
      }
    });
  };
  aplicarAlertaStock();
}


// ==========================================
// 3. DASHBOARD
// ==========================================
async function cargarDashboard() {
  try {
    const res = await fetch("../../app/controllers/dashboard_datos.php");
    const txt = await res.text();

    if (!res.ok) {
      throw new Error(`HTTP ${res.status} - ${txt}`);
    }

    const data = JSON.parse(txt);
    if (!data.ok) {
      throw new Error(data.msg || "Error en dashboard");
    }

    if (data.resumen) {
      const tp = document.getElementById("totalProductos");
      if (tp) tp.textContent = data.resumen.total_productos;

      const ts = document.getElementById("totalStock");
      if (ts) ts.textContent = data.resumen.total_stock;

      const mh = document.getElementById("movimientosHoy");
      if (mh) mh.textContent = data.resumen.movimientos_hoy;
    }

    const tbody = document.getElementById("tbodyHistorialCompras");
    if (tbody && Array.isArray(data.historial_compras)) {
      tbody.innerHTML = "";
      data.historial_compras.forEach(row => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td>${row.producto}</td>
          <td>${row.unidades}</td>
          <td>${row.fecha}</td>
          <td>$${row.valor_total}</td>
        `;
        tbody.appendChild(tr);
      });
    }

    const canvas = document.getElementById("graficoProductos");
    if (canvas && typeof Chart !== "undefined") {
      const ctx = canvas.getContext("2d");
      const top = Array.isArray(data.top_productos) ? data.top_productos : [];
      const labels = top.map(r => r.producto);
      const valores = top.map(r => r.total_vendido);

      new Chart(ctx, {
        type: "bar",
        data: {
          labels: labels,
          datasets: [{
            label: "# de unidades vendidas",
            data: valores
          }]
        },
        options: {
          responsive: true,
          scales: {
            y: { beginAtZero: true }
          }
        }
      });
    }
  } catch (e) {
    console.error("Error cargando dashboard:", e);
  }
}


// ==========================================
// 4. PEDIDOS
// ==========================================
const detallesPedidos = {
  '#001': {
    cliente: 'Juan Pérez',
    productos: ['Taladro inalámbrico - 2 unidades', 'Cinta métrica - 1 unidad'],
    total: '$120.000'
  },
  '#002': {
    cliente: 'Ana Gómez',
    productos: ['Martillo de carpintero - 1 unidad', 'Tornillos - 3 unidades'],
    total: '$180.000'
  }
};

const tablaPedidos = document.getElementById('tabla-pedidos');
const modalDetalles = document.getElementById('modalDetalles');
if (tablaPedidos && modalDetalles) {
  tablaPedidos.querySelectorAll('button[data-bs-toggle="modal"]').forEach(btn => {
    btn.addEventListener('click', function() {
      const fila = btn.closest('tr');
      const idPedido = fila.children[0].textContent.trim();
      const info = detallesPedidos[idPedido];
      if (info) {
        modalDetalles.querySelector('.modal-body').innerHTML = `
          <p><strong>ID Pedido:</strong> ${idPedido}</p>
          <p><strong>Cliente:</strong> ${info.cliente}</p>
          <p><strong>Productos:</strong></p>
          <ul>${info.productos.map(p => `<li>${p}</li>`).join('')}</ul>
          <p><strong>Total:</strong> ${info.total}</p>
        `;
      }
    });
  });
}

const inputFiltroPedidos = document.getElementById("filtroPedidos");
if (inputFiltroPedidos && tablaPedidos) {
  inputFiltroPedidos.addEventListener("input", function () {
    const valor = this.value.toLowerCase();
    tablaPedidos.querySelectorAll("tr").forEach(fila => {
      const texto = fila.textContent.toLowerCase();
      fila.style.display = texto.includes(valor) ? "" : "none";
    });
  });
}


// ==========================================
// 5. USUARIOS
// ==========================================
async function cargarUsuarios() {
  try {
    let res = await fetch("../../app/controllers/usuarios_listar.php");
    let usuarios = await res.json();

    let tbody = document.getElementById("tablaUsuarios");
    if (!tbody) return;

    tbody.innerHTML = "";
    usuarios.forEach(u => {
      tbody.innerHTML += `
        <tr>
          <td>${u.id}</td>
          <td>${u.nombre}</td>
          <td>${u.email}</td>
          <td>${u.rol}</td>
        </tr>
      `;
    });
  } catch (err) {
    console.error("Error cargando usuarios:", err);
  }
}


// ==========================================
// 6. INVENTARIO (CRUD PHP y MySQL, Carrito)
// ==========================================
;(function(){
  const tabla = document.getElementById('tablaInventario');
  const form  = document.getElementById('form-producto');
  if (!tabla || !form) return; // Solo corre en inventario.html

  let dtInv = null;

  function reinitDataTable(){
    if (typeof $ === 'undefined' || !$('#tabla-inventario').length) return;
    if ($.fn.DataTable.isDataTable('#tabla-inventario')) {
      $('#tabla-inventario').DataTable().clear().destroy();
    }
    dtInv = $('#tabla-inventario').DataTable({
      paging: true,
      pageLength: 10,
      info: false,
      searching: true,
      ordering: true
    });
  }

  const API = {
    listar      : '../../app/controllers/productos_listar.php',
    crear       : '../../app/controllers/productos_crear.php',
    actualizar  : '../../app/controllers/productos_actualizar.php',
    eliminar    : '../../app/controllers/productos_eliminar.php'
  };

  const moneda = v => '$' + Number(v||0).toLocaleString('es-CO');

  function pintar(rows){
    tabla.innerHTML = '';
    rows.forEach(p=>{
      tabla.innerHTML += `
        <tr data-id="${p.id}">
          <td>${p.producto}</td>
          <td>${p.descripcion ?? ''}</td>
          <td>${p.categoria ?? ''}</td>
          <td>${p.stock}</td>
          <td>${p.codigo ?? ''}</td>
          <td>${moneda(p.precio_compra)}</td>
          <td>${moneda(p.precio_venta)}</td>
          <td>${p.imagen ? `<img src="../../public/Recursos/${p.imagen}" style="max-width:50px">` : ''}</td>
          <td>
            <button class="btn btn-sm btn-warning me-1 btn-editar">Editar</button>
            <button class="btn btn-sm btn-danger btn-eliminar">Eliminar</button>
          </td>
          <td>
            <input type="number" id="cant-${p.id}" value="1" min="1" style="width:60px;">
            <button class="btn btn-success btn-sm" 
              onclick="agregarAlCarrito(${p.id}, decodeURIComponent('${encodeURIComponent(p.producto)}'))">
              Añadir
            </button>
          </td>
        </tr>`;
    });
    reinitDataTable();
  }

  async function cargar() {
    try {
      const r = await fetch(API.listar);
      const txt = await r.text();
      const data = JSON.parse(txt);

      let rows = Array.isArray(data) ? data : (data.data || data.rows || data.inventario || Object.values(data).find(Array.isArray));
      if (!Array.isArray(rows)) throw new Error('Respuesta inválida del servidor');
      
      pintar(rows);
      await cargarUltima();
    } catch (e) {
      console.error('Error cargando inventario:', e.message);
    }
  }

  async function cargarUltima(){
    try {
      const r = await fetch('../../app/controllers/inventario_ultima.php?ts=' + Date.now());
      const data = await r.json();
      const span = document.getElementById('ultima-actualizacion');
      if(span && data.ultima){
        span.textContent = new Date(data.ultima).toLocaleString('es-CO');
      }
    } catch (e) {
      console.error('Error en ultima actualización');
    }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const idField = form.querySelector('#id');
    const id = idField ? idField.value : '';
    const url = id ? API.actualizar : API.crear;

    try {
      const r = await fetch(url, { method: 'POST', body: fd });
      const txt = await r.text();
      let data = null;
      try { data = JSON.parse(txt); } catch (e) {}

      if (r.ok && (txt.trim() === 'OK' || (data && data.ok))) {
        form.reset();
        if (idField) idField.value = '';
        await cargar();
        await cargarUltima();
        alert('Guardado con éxito');
      } else {
        alert((data && data.msg) || ('Error del servidor (' + r.status + ')'));
      }
    } catch (err) {
      alert('Error de conexión al guardar');
    }
  });

  document.addEventListener('click', async (e)=>{
    const row = e.target.closest('tr[data-id]');
    if(!row) return;
    const id = row.getAttribute('data-id');

    if(e.target.classList.contains('btn-editar')){
      const c = row.children;
      const setVal = (sel, val) => { const el = form.querySelector(sel); if(el) el.value = val; };
      
      setVal('#id', id);
      setVal('#producto', c[0].textContent.trim());
      setVal('#descripcion', c[1].textContent.trim());
      setVal('#categoria', c[2].textContent.trim());
      setVal('#stock', c[3].textContent.trim());
      setVal('#codigo', c[4].textContent.trim());
      setVal('#precio_compra', c[5].textContent.replace(/[^\d]/g,''));
      setVal('#precio_venta', c[6].textContent.replace(/[^\d]/g,''));
      
      const img = row.querySelector('img');
      setVal('#imagen', img ? img.src.split('/').pop() : '');
      window.scrollTo({ top: form.offsetTop-20, behavior:'smooth' });
    }

    if(e.target.classList.contains('btn-eliminar')){
      if(!confirm('¿Eliminar producto?')) return;
      const fd = new FormData(); fd.append('id', id);
      const r = await fetch(API.eliminar, { method:'POST', body: fd });
      if(r.ok){ await cargar(); await cargarUltima(); alert('Eliminado'); }
      else { alert(await r.text()); }
    }
  });

  const filtroCategoria = document.getElementById('categoriaFiltro');
  if (filtroCategoria) {
    filtroCategoria.addEventListener('change', () => {
      if (!dtInv) return;
      const val = filtroCategoria.value;
      if (val === 'todos') {
        dtInv.column(2).search('').draw();
      } else {
        const esc = val.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        dtInv.column(2).search('^' + esc + '$', true, false).draw();
      }
    });
  }

  const buscador = document.getElementById('buscador');
  if (buscador) {
    buscador.addEventListener('input', () => {
      if (!dtInv) return;
      dtInv.search(buscador.value).draw();
    });
  }

  cargar();
})();


// ================== CARRITO ==================
let carrito = [];

window.agregarAlCarrito = function(id, nombre) {
  id = parseInt(id, 10);
  let input = document.getElementById("cant-" + id);
  let cantidad = parseInt(input.value, 10) || 1;

  let item = carrito.find(i => i.producto_id === id);
  if (item) {
    item.cantidad += cantidad;
  } else {
    carrito.push({ producto_id: id, nombre: nombre, cantidad: cantidad });
  }

  renderCarrito();
  input.value = 1;
};

function renderCarrito() {
  let tbody = document.getElementById("carrito-body");
  if (!tbody) return;
  tbody.innerHTML = "";
  carrito.forEach((item, idx) => {
    tbody.innerHTML += `
      <tr>
        <td>${item.nombre}</td>
        <td>${item.cantidad}</td>
        <td><button class="btn btn-danger btn-sm" onclick="eliminarDelCarrito(${idx})">Quitar</button></td>
      </tr>`;
  });
}

window.eliminarDelCarrito = function(idx) {
  carrito.splice(idx, 1);
  renderCarrito();
};

async function confirmarCompra() {
  if (carrito.length === 0) {
    alert("El carrito está vacío");
    return;
  }

  try {
    const res = await fetch("../../app/controllers/solicitudes_crear.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: carrito })
    });

    const txt = await res.text();
    if (!res.ok) throw new Error(`HTTP ${res.status} - ${txt}`);

    let json = JSON.parse(txt);
    if (json.ok) {
      alert(json.msg || "Solicitud creada con éxito");
      carrito = [];
      renderCarrito();
    } else {
      throw new Error(json.msg || "Error al crear solicitud");
    }
  } catch (err) {
    console.error("Error al confirmar compra:", err);
    alert("Error al enviar la solicitud: " + err.message);
  }
}

document.addEventListener("DOMContentLoaded", function() {
  let btnConfirmar = document.getElementById("btn-confirmar-compra");
  if (btnConfirmar) {
    btnConfirmar.addEventListener("click", confirmarCompra);
  }
});


// ==========================================
// 7. COMPRAS.HTML
// ==========================================
async function cargarCompras() {
  try {
    let res = await fetch("../../app/controllers/solicitudes_listar.php");
    let solicitudes = await res.json();

    let tbody = document.getElementById("tablaCompras");
    if (!tbody) return;

    tbody.innerHTML = "";
    solicitudes.forEach(s => {
      tbody.innerHTML += `
        <tr>
          <td>${s.id}</td>
          <td>${s.solicitante || "N/A"}</td>
          <td>${s.motivo || ""}</td>
          <td>${s.fecha}</td>
          <td>${s.items} productos / ${s.total_unidades} unidades</td>
          <td>${s.estado}</td>
          <td>
            <button class="btn btn-info btn-sm" onclick="verDetalle(${s.id})">Ver detalle</button>
            <button class="btn btn-success btn-sm aprobar-btn admin-only" data-id="${s.id}">Aprobar</button>
            <button class="btn btn-danger btn-sm denegar-btn admin-only" data-id="${s.id}">Denegar</button>
          </td>
        </tr>`;
    });
  } catch (err) {
    console.error("Error cargando compras:", err);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  if (document.getElementById("tablaCompras")) {
    cargarCompras();
  }
});

window.verDetalle = async function(id) {
  let res = await fetch("../../app/controllers/solicitudes_detalle.php?id=" + id);
  let items = await res.json();

  let tbody = document.getElementById("detalleSolicitud");
  if (!tbody) return;
  tbody.innerHTML = "";

  items.forEach(it => {
    tbody.innerHTML += `
      <tr>
        <td>${it.producto}</td>
        <td>${it.cantidad}</td>
      </tr>`;
  });

  let modalEl = document.getElementById("detalleModal");
  if (modalEl) {
    let modal = new bootstrap.Modal(modalEl);
    modal.show();
  }
};

document.addEventListener("click", async e => {
  if (e.target.classList.contains("aprobar-btn") || e.target.classList.contains("denegar-btn")) {
    const id = e.target.dataset.id;
    const accion = e.target.classList.contains("aprobar-btn") ? "aprobar" : "rechazar";

    try {
      let res = await fetch("../../app/controllers/solicitudes_cambiar_estado.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, accion })
      });
      let data = await res.json();

      if (data.ok) {
        alert(data.msg);
        cargarCompras();
      } else {
        alert("Error: " + (data.msg || data.error));
      }
    } catch (err) {
      console.error("Error al cambiar estado:", err);
    }
  }
});