/* =========================================================
   Café Páramo — interacción del sitio
   1. Menú móvil
   2. Estado "abierto / cerrado" según la hora de Bogotá
   3. Formulario de reserva: horas según el día y validación
   4. Página de confirmación: lee los datos de la URL
   5. Botones para copiar teléfono y correo
   ========================================================= */

// Horario del local (hora de Bogotá). 0 = domingo ... 6 = sábado
const HORARIO = {
  semana: { abre: 7, cierra: 19 },   // lunes a viernes
  finde:  { abre: 8, cierra: 20 }    // sábado y domingo
};

function horarioDelDia(diaSemana) {
  return (diaSemana === 0 || diaSemana === 6) ? HORARIO.finde : HORARIO.semana;
}

/* ---------- 1. Menú móvil ---------- */
const toggle = document.querySelector('.nav-toggle');
const nav = document.getElementById('nav');
if (toggle && nav) {
  toggle.addEventListener('click', () => {
    const abierto = toggle.getAttribute('aria-expanded') === 'true';
    toggle.setAttribute('aria-expanded', String(!abierto));
    nav.classList.toggle('open', !abierto);
  });
}

/* ---------- 2. Estado abierto / cerrado ---------- */
function horaBogota() {
  // Se calcula la hora de Bogotá aunque el visitante esté en otro país
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Bogota', weekday: 'short', hour: 'numeric', minute: 'numeric', hour12: false
  }).formatToParts(new Date());
  const dias = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const get = (t) => partes.find(p => p.type === t).value;
  return { dia: dias[get('weekday')], hora: Number(get('hour')) % 24, minuto: Number(get('minute')) };
}

document.querySelectorAll('[data-status]').forEach(el => {
  const { dia, hora, minuto } = horaBogota();
  const h = horarioDelDia(dia);
  const ahora = hora + minuto / 60;
  if (ahora >= h.abre && ahora < h.cierra) {
    el.classList.add('open');
    el.textContent = `Abierto ahora · cierra a las ${h.cierra}:00`;
  } else {
    const manana = horarioDelDia((dia + (ahora >= h.cierra ? 1 : 0)) % 7);
    el.textContent = `Cerrado · abrimos a las ${manana.abre}:00`;
  }
});

/* ---------- 3. Formulario de reserva ---------- */
const form = document.getElementById('form-reserva');
if (form) {
  const fecha = form.fecha;
  const hora = form.hora;

  // Fecha mínima: hoy. Fecha máxima: 60 días.
  const hoy = new Date();
  const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  fecha.min = iso(hoy);
  const max = new Date(); max.setDate(max.getDate() + 60);
  fecha.max = iso(max);

  // Llena las horas disponibles según el día elegido.
  // La última reserva es una hora antes del cierre.
  function llenarHoras() {
    const anterior = hora.value;
    hora.innerHTML = '';
    if (!fecha.value) {
      hora.innerHTML = '<option value="">Elige primero la fecha</option>';
      hora.disabled = true;
      return;
    }
    const [a, m, d] = fecha.value.split('-').map(Number);
    const dia = new Date(a, m - 1, d).getDay();
    const h = horarioDelDia(dia);
    for (let t = h.abre; t <= h.cierra - 1; t += 0.5) {
      const valor = `${String(Math.floor(t)).padStart(2, '0')}:${t % 1 ? '30' : '00'}`;
      hora.add(new Option(valor, valor));
    }
    hora.disabled = false;
    if ([...hora.options].some(o => o.value === anterior)) hora.value = anterior;
  }
  fecha.addEventListener('change', llenarHoras);
  llenarHoras();

  // Validación propia con mensajes en español
  const reglas = {
    nombre: (v) => v.trim().length >= 3 || 'Escribe tu nombre (mínimo 3 letras).',
    correo: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) || 'Revisa el correo, por ejemplo: ana@correo.com',
    fecha:  (v) => (v && v >= fecha.min && v <= fecha.max) || 'Elige una fecha entre hoy y los próximos 60 días.',
    hora:   (v) => !!v || 'Elige una hora.',
    personas: (v) => !!v || 'Indica cuántas personas vienen.'
  };

  function validarCampo(nombre) {
    const campo = form[nombre];
    const caja = campo.closest('.field');
    const resultado = reglas[nombre](campo.value);
    const ok = resultado === true;
    caja.classList.toggle('invalid', !ok);
    caja.querySelector('.error').textContent = ok ? '' : resultado;
    return ok;
  }

  Object.keys(reglas).forEach(n => {
    form[n].addEventListener('blur', () => validarCampo(n));
    form[n].addEventListener('change', () => {
      if (form[n].closest('.field').classList.contains('invalid')) validarCampo(n);
    });
  });

  form.addEventListener('submit', (e) => {
    const resultados = Object.keys(reglas).map(validarCampo);
    if (resultados.includes(false)) {
      e.preventDefault();
      form.querySelector('.field.invalid input, .field.invalid select')?.focus();
      return;
    }
    // Código de reserva corto para mostrar en la confirmación
    form.codigo.value = 'CP-' + Math.random().toString(36).slice(2, 7).toUpperCase();
    // El formulario usa method="get": los datos viajan en la URL a confirmacion.html
  });
}

/* ---------- 4. Página de confirmación ---------- */
const resumen = document.getElementById('resumen');
if (resumen) {
  const p = new URLSearchParams(location.search);
  const poner = (id, valor) => { document.getElementById(id).textContent = valor; };

  if (p.get('nombre')) {
    poner('r-nombre', p.get('nombre'));
    const [a, m, d] = (p.get('fecha') || '').split('-').map(Number);
    const f = new Date(a, m - 1, d);
    poner('r-fecha', isNaN(f) ? '—' : f.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' }));
    poner('r-hora', p.get('hora') || '—');
    const n = p.get('personas');
    poner('r-personas', n ? `${n} ${n === '1' ? 'persona' : 'personas'}` : '—');
    poner('r-codigo', p.get('codigo') || '—');
    poner('r-correo', p.get('correo') || 'tu correo');
    const nota = p.get('comentarios');
    if (nota) {
      document.getElementById('fila-comentarios').hidden = false;
      poner('r-comentarios', nota);
    }
  } else {
    // Si alguien llega sin pasar por el formulario
    document.getElementById('con-datos').hidden = true;
    document.getElementById('sin-datos').hidden = false;
  }
}

/* ---------- 5. Copiar teléfono y correo ---------- */
document.querySelectorAll('[data-copy]').forEach(btn => {
  btn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(btn.dataset.copy);
      const original = btn.textContent;
      btn.textContent = '¡Copiado!';
      setTimeout(() => { btn.textContent = original; }, 1500);
    } catch {
      btn.textContent = 'Selecciona y copia';
    }
  });
});

/* ---------- Año del pie ---------- */
document.querySelectorAll('[data-year]').forEach(el => { el.textContent = new Date().getFullYear(); });
