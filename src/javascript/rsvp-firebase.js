// ============================================================
// RSVP COM FIREBASE — Thalita & Renato · 18.10.2026
// Cerimônia: sem limite | Recepção: máximo 100 pessoas
// ============================================================

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import {
  getDatabase,
  ref,
  push,
  get,
  set,
  runTransaction
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyDKhnkyPOHPbPIiw6yNbXMjSLD9yXT80No",
  authDomain: "inductive-way-241910.firebaseapp.com",
  databaseURL: "https://inductive-way-241910.firebaseio.com",
  projectId: "inductive-way-241910",
  storageBucket: "inductive-way-241910.firebasestorage.app",
  messagingSenderId: "555182270304",
  appId: "1:555182270304:web:2dcd8b42c4214b8ec22005"
};

const app = initializeApp(firebaseConfig);
const db  = getDatabase(app);

const LIMITE_RECEPCAO = 100;
const vagasRef = ref(db, 'recepcao/vagas_ocupadas');

// ── ATUALIZA CONTADOR DE VAGAS EM TEMPO REAL ─────────────────
import { onValue } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js";

onValue(vagasRef, (snapshot) => {
  const ocupadas    = snapshot.val() || 0;
  const disponiveis = LIMITE_RECEPCAO - ocupadas;
  const contadorEl  = document.getElementById('vagas-disponiveis');
  const checkSim    = document.getElementById('recepcao-sim');

  if (!contadorEl) return;

  if (disponiveis <= 0) {
    contadorEl.textContent = 'Esgotado';
    contadorEl.style.color = '#C0392B';
    if (checkSim) checkSim.disabled = true;
  } else {
    contadorEl.textContent = disponiveis + ' vagas disponíveis';
    contadorEl.style.color = 'var(--g1)';
  }
});

// ── ENVIAR RSVP ──────────────────────────────────────────────
window.doRSVP = async function () {
  const nome        = document.getElementById('gN').value.trim();
  const idade       = document.getElementById('gI').value.trim();
  const confirma    = document.getElementById('gA').value;
  const recepcaoSim = document.getElementById('recepcao-sim');
  const vaiRecepcao = recepcaoSim && recepcaoSim.checked;

  if (!nome) {
    alert('Por favor, preencha seu nome.');
    return;
  }
  if (!idade || isNaN(idade) || parseInt(idade) < 0 || parseInt(idade) > 120) {
    alert('Por favor, preencha uma idade válida.');
    return;
  }
  if (!confirma) {
    alert('Por favor, informe sua confirmação.');
    return;
  }

  // ── Não vai comparecer ──
  if (confirma === 'nao') {
    await salvarRSVP({ nome, idade: parseInt(idade), vaiCerimonia: false, vaiRecepcao: false });
    mostrarSucesso('nao');
    return;
  }

  // ── Vai à recepção — reserva vaga com transaction ──
  if (vaiRecepcao) {
    try {
      const result = await runTransaction(vagasRef, (atual) => {
        const ocupadas = atual || 0;
        if (ocupadas >= LIMITE_RECEPCAO) return; // aborta — sem vagas
        return ocupadas + 1;
      });

      if (!result.committed) {
        alert('Desculpe, as vagas para a recepção estão esgotadas.');
        return;
      }

      await salvarRSVP({ nome, idade: parseInt(idade), vaiCerimonia: true, vaiRecepcao: true });
      mostrarSucesso('recepcao');

    } catch (e) {
      console.error(e);
      alert('Ocorreu um erro. Tente novamente.');
    }

  // ── Vai só à cerimônia ──
  } else {
    await salvarRSVP({ nome, idade: parseInt(idade), vaiCerimonia: true, vaiRecepcao: false });
    mostrarSucesso('cerimonia');
  }
};

// ── SALVAR NO BANCO ──────────────────────────────────────────
// push() cria um nó filho com ID único — NUNCA sobrescreve
async function salvarRSVP({ nome, idade, vaiCerimonia, vaiRecepcao }) {
  const data     = new Date().toLocaleString('pt-BR');
  const registro = { nome, idade, vaiCerimonia, vaiRecepcao, data };

  // /rsvp/<id_unico> — lista geral com todos
  const novoRef = await push(ref(db, 'rsvp'), registro);
  console.log('Salvo em rsvp com ID:', novoRef.key);

  // /cerimonia/<id_unico>
  if (vaiCerimonia) {
    await push(ref(db, 'cerimonia'), { nome, idade, data });
  }

  // /recepcao/lista/<id_unico>
  if (vaiRecepcao) {
    await push(ref(db, 'recepcao/lista'), { nome, idade, data });
  }
}

// ── MENSAGEM DE SUCESSO ──────────────────────────────────────
function mostrarSucesso(tipo) {
  const form = document.getElementById('rsvpForm');
  const ok   = document.getElementById('rsvpOk');
  if (form) form.style.display = 'none';
  if (ok)   ok.style.display   = 'block';

  const msgs = {
    nao:       'Sentiremos sua falta, mas agradecemos por avisar! 💛',
    cerimonia: 'Confirmado na cerimônia! Mal podemos esperar para celebrar com você! 🌿',
    recepcao:  'Confirmado na cerimônia e na recepção! Até lá! 🎉'
  };

  const p = ok ? ok.querySelector('p') : null;
  if (p) p.textContent = msgs[tipo] || '';
}
