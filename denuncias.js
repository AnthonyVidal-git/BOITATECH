'use strict';

const formState = {
  tipo:      null,
  tipoLabel: '',
  estado:    '',
  municipio: '',
  referencia: '',
  lat:       '',
  lon:       '',
  data:      '',
  descricao: '',
  urgencia:  'media',
  anonimo:   true,
};

let currentStep    = 1;
let totalDenuncias = 0;

const TIPO_LABELS = {
  desmatamento: '🌳 Desmatamento Ilegal',
  queimada:     '🔥 Queimada Criminosa',
  caca:         '🐾 Caça / Tráfico de Animais',
  garimpo:      '⛏️ Garimpo Ilegal',
  poluicao:     '☣️ Poluição / Descarte',
  outro:        '⚠️ Outro Crime Ambiental',
};

const URGENCIA_LABELS = {
  baixa:   '🟢 Baixa',
  media:   '🟡 Média',
  alta:    '🔴 Alta',
  critica: '⚠️ Crítica',
};

function gerarProtocolo() {
  const ano       = new Date().getFullYear();
  const aleatorio = Math.random().toString(36).toUpperCase().slice(2, 8);
  return `BT${String(totalDenuncias + 1).padStart(2, '0')}-${ano}-${aleatorio}`;
}

function formatarData(iso) {
  if (!iso) return 'Não informada';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function goToStep(step) {
  const currentPanel = document.getElementById(`formStep${currentStep}`);
  if (currentPanel) currentPanel.classList.remove('active');

  if (step > currentStep) {
    document.querySelector(`.form-step[data-step="${currentStep}"]`)?.classList.add('done');
    document.querySelector(`.form-step[data-step="${currentStep}"]`)?.classList.remove('active');
  }

  currentStep = step;

  const nextPanel = document.getElementById(`formStep${currentStep}`);
  if (nextPanel) nextPanel.classList.add('active');

  updateStepIndicator();

  document.querySelector('.denuncias-form-wrap')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function updateStepIndicator() {
  document.querySelectorAll('.form-step').forEach(stepEl => {
    const num = parseInt(stepEl.dataset.step, 10);
    stepEl.classList.remove('active', 'done');
    if (num === currentStep) stepEl.classList.add('active');
    if (num < currentStep)   stepEl.classList.add('done');
  });

  document.querySelectorAll('.form-step-divider').forEach((div, i) => {
    div.classList.toggle('done', i < currentStep - 1);
  });
}

function validateStep1() {
  const selected = document.querySelector('input[name="tipoDenuncia"]:checked');
  return !!selected;
}

function validateStep2() {
  const estado    = document.getElementById('dEstado')?.value.trim();
  const municipio = document.getElementById('dMunicipio')?.value.trim();
  return !!(estado && municipio);
}

function validateStep3() {
  const data      = document.getElementById('dData')?.value.trim();
  const descricao = document.getElementById('dDescricao')?.value.trim();
  return !!(data && descricao && descricao.length >= 30);
}

function collectStep1() {
  const radio = document.querySelector('input[name="tipoDenuncia"]:checked');
  if (radio) {
    formState.tipo      = radio.value;
    formState.tipoLabel = TIPO_LABELS[radio.value] || radio.value;
  }
}

function collectStep2() {
  formState.estado     = document.getElementById('dEstado')?.value     || '';
  formState.municipio  = document.getElementById('dMunicipio')?.value  || '';
  formState.referencia = document.getElementById('dReferencia')?.value || '';
  formState.lat        = document.getElementById('dLat')?.value        || '';
  formState.lon        = document.getElementById('dLon')?.value        || '';
}

function collectStep3() {
  formState.data      = document.getElementById('dData')?.value      || '';
  formState.descricao = document.getElementById('dDescricao')?.value || '';
  formState.anonimo   = document.getElementById('dAnonimo')?.checked ?? true;

  const urgenciaAtiva = document.querySelector('.urgencia-btn.active');
  if (urgenciaAtiva) formState.urgencia = urgenciaAtiva.dataset.nivel;
}

function buildReviewBox() {
  const box = document.getElementById('reviewBox');
  if (!box) return;

  const localLabel = formState.municipio
    ? `${formState.municipio}, ${formState.estado}`
    : formState.estado || 'Não informado';

  const latLon = (formState.lat && formState.lon)
    ? `${formState.lat}, ${formState.lon}`
    : 'Não informado';

  box.innerHTML = `
    <div class="review-row">
      <span class="review-key">Tipo:</span>
      <span class="review-val"><strong>${formState.tipoLabel || '—'}</strong></span>
    </div>
    <div class="review-row">
      <span class="review-key">Local:</span>
      <span class="review-val">${localLabel}${formState.referencia ? ' — ' + formState.referencia : ''}</span>
    </div>
    <div class="review-row">
      <span class="review-key">Coordenadas:</span>
      <span class="review-val">${latLon}</span>
    </div>
    <div class="review-row">
      <span class="review-key">Data:</span>
      <span class="review-val">${formatarData(formState.data)}</span>
    </div>
    <div class="review-row">
      <span class="review-key">Urgência:</span>
      <span class="review-val">${URGENCIA_LABELS[formState.urgencia] || formState.urgencia}</span>
    </div>
    <div class="review-row">
      <span class="review-key">Descrição:</span>
      <span class="review-val">${formState.descricao || '—'}</span>
    </div>
    <div class="review-row">
      <span class="review-key">Anonimato:</span>
      <span class="review-val">${formState.anonimo ? '✅ Sim' : '❌ Não'}</span>
    </div>
  `;
}

async function enviarDenuncia() {
  const btnEnviar = document.getElementById('btnEnviar');
  if (!btnEnviar) return;

  const confirma = document.getElementById('dConfirma')?.checked;
  if (!confirma) {
    if (typeof showToast === 'function') {
      showToast('Confirme as informações antes de enviar.', '⚠️', 3000);
    }
    return;
  }

  btnEnviar.classList.add('loading');
  btnEnviar.disabled = true;

  try {
    await new Promise(resolve => setTimeout(resolve, 1600));

    const protocolo = gerarProtocolo();

    totalDenuncias += 1;
    atualizarContadorDenuncias();

    mostrarSucesso(protocolo);

    if (typeof soundSend === 'function') soundSend();
    if (typeof showToast === 'function') {
      showToast(`Denúncia enviada! Protocolo: ${protocolo}`, '🚨', 5000);
    }

    console.info(`[BoitaTech Denúncias] Protocolo: ${protocolo}`, formState);

  } catch (err) {
    console.error('[BoitaTech Denúncias] Erro ao enviar:', err);
    if (typeof soundError === 'function') soundError();
    if (typeof showToast === 'function') {
      showToast('Erro ao enviar. Tente novamente.', '⚠️', 4000);
    }
    btnEnviar.classList.remove('loading');
    btnEnviar.disabled = false;
  }
}

function mostrarSucesso(protocolo) {
  document.querySelector('.form-steps').style.display    = 'none';
  document.getElementById(`formStep${currentStep}`)?.classList.remove('active');

  const protocolEl = document.getElementById('successProtocol');
  if (protocolEl) protocolEl.textContent = protocolo;

  const successEl = document.getElementById('formSuccess');
  if (successEl) successEl.classList.add('show');
}

function novaDenuncia() {
  formState.tipo = null; formState.tipoLabel = '';
  formState.estado = ''; formState.municipio = '';
  formState.referencia = ''; formState.lat = ''; formState.lon = '';
  formState.data = ''; formState.descricao = '';
  formState.urgencia = 'media'; formState.anonimo = true;
  currentStep = 1;

  document.querySelectorAll('input[name="tipoDenuncia"]').forEach(r => r.checked = false);
  document.querySelectorAll('.tipo-option').forEach(o => o.classList.remove('selected'));
  document.getElementById('dEstado').value     = '';
  document.getElementById('dMunicipio').value  = '';
  document.getElementById('dReferencia').value = '';
  document.getElementById('dLat').value        = '';
  document.getElementById('dLon').value        = '';
  document.getElementById('dData').value       = '';
  document.getElementById('dDescricao').value  = '';
  document.getElementById('dConfirma').checked = false;
  document.getElementById('dAnonimo').checked  = true;
  document.getElementById('charCount').textContent = '0';

  document.querySelectorAll('.urgencia-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.nivel === 'media');
  });

  const btnEnviar = document.getElementById('btnEnviar');
  if (btnEnviar) { btnEnviar.disabled = true; btnEnviar.classList.remove('loading'); }

  document.querySelector('.form-steps').style.display = '';
  const successEl = document.getElementById('formSuccess');
  if (successEl) successEl.classList.remove('show');

  goToStep(1);
  updateStepIndicator();

  document.getElementById('step1Next').disabled = true;
}

function atualizarContadorDenuncias() {
  const el = document.getElementById('totalDenuncias');
  if (!el) return;

  const start   = parseInt(el.textContent, 10) || 0;
  const end     = totalDenuncias;
  let current   = start;

  const timer = setInterval(() => {
    current = Math.min(current + 1, end);
    el.textContent = current;
    if (current >= end) clearInterval(timer);
  }, 80);
}

function initDenuncias() {
  const step1Next = document.getElementById('step1Next');

  document.querySelectorAll('input[name="tipoDenuncia"]').forEach(radio => {
    radio.addEventListener('change', () => {
      if (step1Next) step1Next.disabled = false;
      if (typeof soundSelect === 'function') soundSelect();
    });
  });

  if (step1Next) {
    step1Next.addEventListener('click', () => {
      if (!validateStep1()) return;
      collectStep1();
      if (typeof soundStepNext === 'function') soundStepNext();
      goToStep(2);
    });
  }

  const step2Next = document.getElementById('step2Next');
  const step2Back = document.getElementById('step2Back');

  if (step2Next) {
    step2Next.addEventListener('click', () => {
      if (!validateStep2()) {
        if (typeof showToast === 'function') showToast('Preencha estado e município.', '⚠️', 2500);
        return;
      }
      collectStep2();
      if (typeof soundStepNext === 'function') soundStepNext();
      goToStep(3);
    });
  }

  if (step2Back) {
    step2Back.addEventListener('click', () => {
      if (typeof soundStepBack === 'function') soundStepBack();
      goToStep(1);
    });
  }

  const step3Next = document.getElementById('step3Next');
  const step3Back = document.getElementById('step3Back');

  if (step3Next) {
    step3Next.addEventListener('click', () => {
      if (!validateStep3()) {
        if (typeof showToast === 'function') showToast('Preencha a data e descreva a ocorrência (mín. 30 caracteres).', '⚠️', 3000);
        return;
      }
      collectStep3();
      buildReviewBox();
      if (typeof soundStepNext === 'function') soundStepNext();
      goToStep(4);
    });
  }

  if (step3Back) {
    step3Back.addEventListener('click', () => {
      if (typeof soundStepBack === 'function') soundStepBack();
      goToStep(2);
    });
  }

  const step4Back = document.getElementById('step4Back');
  const btnEnviar = document.getElementById('btnEnviar');
  const dConfirma = document.getElementById('dConfirma');

  if (step4Back) {
    step4Back.addEventListener('click', () => {
      if (typeof soundStepBack === 'function') soundStepBack();
      goToStep(3);
    });
  }

  if (dConfirma && btnEnviar) {
    dConfirma.addEventListener('change', () => {
      btnEnviar.disabled = !dConfirma.checked;
      if (typeof soundSelect === 'function') soundSelect();
    });
  }

  if (btnEnviar) {
    btnEnviar.addEventListener('click', enviarDenuncia);
  }

  const btnNovaDenuncia = document.getElementById('btnNovaDenuncia');
  if (btnNovaDenuncia) {
    btnNovaDenuncia.addEventListener('click', () => {
      if (typeof soundClick === 'function') soundClick();
      novaDenuncia();
    });
  }

  const descricaoEl = document.getElementById('dDescricao');
  const charCountEl = document.getElementById('charCount');
  const MAX_CHARS   = 800;

  if (descricaoEl && charCountEl) {
    descricaoEl.setAttribute('maxlength', MAX_CHARS);
    descricaoEl.addEventListener('input', () => {
      const len = descricaoEl.value.length;
      charCountEl.textContent = len;

      charCountEl.style.color = len > MAX_CHARS * 0.9
        ? '#ef4444'
        : 'var(--gray-light)';
    });
  }

  document.querySelectorAll('.urgencia-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.urgencia-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      formState.urgencia = btn.dataset.nivel;
      if (typeof soundSelect === 'function') soundSelect();
    });
  });

  const dData = document.getElementById('dData');
  if (dData) {
    const hoje = new Date().toISOString().slice(0, 10);
    dData.value = hoje;
    dData.max   = hoje;
  }

  const totalEl = document.getElementById('totalDenuncias');
  if (totalEl) totalEl.textContent = '0';

  updateStepIndicator();

  console.info('[BoitaTech Denúncias] Módulo inicializado.');
}

document.addEventListener('DOMContentLoaded', initDenuncias);
