/* ==========================================================================
   INFRA+ - JAVASCRIPT PRINCIPAL (COMPLETO)
   ========================================================================== */

// --- VARIÁVEIS GLOBAIS E ESTADO ---
let currentUserType = 'Cidadão'; // 'Cidadão' ou 'Prefeitura'
let map = null;
let heatMapInstance = null;
let categoryChartInstance = null;
let userMarker = null;
let activeAdminFilter = 'aberto'; // 'aberto' ou 'concluidas'

// Dados iniciais de simulação (salvos e recuperados do localStorage)
const initialOccurrences = [
  {
    id: 1,
    category: "Buraco",
    risk: "Alto",
    description: "Buraco grande na via principal oferecendo risco de acidentes.",
    lat: -16.6869,
    lng: -49.2648,
    status: "Aberto",
    photoBefore: "https://images.unsplash.com/photo-1515162816999-a0c47dc192f7?w=500&auto=format&fit=crop&q=60",
    photoAfter: null,
    likes: 5,
    likedByMe: false,
    comments: ["A prefeitura precisa arrumar rápido!", "Quase furei o pneu ontem."]
  },
  {
    id: 2,
    category: "Iluminação",
    risk: "Médio",
    description: "Poste com lâmpada queimada deixando a rua escura.",
    lat: -16.6890,
    lng: -49.2610,
    status: "Concluída",
    photoBefore: "https://images.unsplash.com/photo-1509114397022-ed747cca3f65?w=500&auto=format&fit=crop&q=60",
    photoAfter: "https://images.unsplash.com/photo-1513002749550-c59d786b8e6c?w=500&auto=format&fit=crop&q=60",
    likes: 12,
    likedByMe: true,
    comments: ["Trocaram a lâmpada hoje cedo, ficou ótimo!"]
  }
];

// Carrega os dados salvos ou inicializa o padrão
let occurrences = JSON.parse(localStorage.getItem('infra_occurrences')) || initialOccurrences;

function saveOccurrences() {
  localStorage.setItem('infra_occurrences', JSON.stringify(occurrences));
}

// --- INICIALIZAÇÃO DO APP ---
document.addEventListener('DOMContentLoaded', () => {
  // Inicialização no carregamento da página se necessário
});

// --- AUTENTICAÇÃO E TROCA DE TELA ---
function login(userType) {
  currentUserType = userType;
  document.getElementById('auth-screen').classList.remove('active');
  document.getElementById('app-screen').classList.add('active');

  const citizenNav = document.getElementById('citizen-nav');
  const adminNav = document.getElementById('admin-nav');

  if (userType === 'Cidadão') {
    citizenNav.style.display = 'flex';
    adminNav.style.display = 'none';
    switchTab('tab-map', 'Infra+ Mapa');
    initMap();
  } else {
    citizenNav.style.display = 'none';
    adminNav.style.display = 'flex';
    switchTab('tab-admin-overview', 'Visão Geral');
    initAdminOverview();
  }
}

function logout() {
  document.getElementById('app-screen').classList.remove('active');
  document.getElementById('auth-screen').classList.add('active');
  
  if (map) {
    map.remove();
    map = null;
  }
}

// --- NAVEGAÇÃO DE ABAS ---
function switchTab(tabId, headerTitle, event) {
  // Oculta todas as abas
  document.querySelectorAll('.tab-content').forEach(tab => tab.classList.remove('active'));
  
  // Mostra a aba selecionada
  const targetTab = document.getElementById(tabId);
  if (targetTab) targetTab.classList.add('active');

  // Atualiza título do cabeçalho
  document.getElementById('header-title').innerText = headerTitle;

  // Atualiza botões ativos na navegação
  if (event) {
    const navButtons = event.currentTarget.parentElement.querySelectorAll('.nav-btn');
    navButtons.forEach(btn => btn.classList.remove('active'));
    event.currentTarget.classList.add('active');
  }

  // Ações específicas ao abrir cada aba
  if (tabId === 'tab-map') {
    setTimeout(() => {
      if (map) map.invalidateSize();
      else initMap();
    }, 200);
  } else if (tabId === 'tab-feed') {
    renderFeed();
  } else if (tabId === 'tab-profile') {
    updateProfileCounters();
  } else if (tabId === 'tab-admin-overview') {
    initAdminOverview();
  } else if (tabId === 'tab-admin-issues') {
    renderAdminIssues();
  }
}

// --- SISTEMA DE MAPA (LEAFLET) ---
function initMap() {
  if (map) return;

  // Ponto central padrão (Goiânia)
  const defaultLat = -16.6869;
  const defaultLng = -49.2648;

  map = L.map('map').setView([defaultLat, defaultLng], 14);

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors'
  }).addTo(map);

  // Tenta obter geolocalização do usuário
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        map.setView([lat, lng], 15);

        userMarker = L.circleMarker([lat, lng], {
          color: '#1976D2',
          fillColor: '#2196F3',
          fillOpacity: 0.8,
          radius: 8
        }).addTo(map).bindPopup("<b>Sua Localização Atual</b>");
      },
      () => { console.log("Permissão de localização negada ou indisponível."); },
      { enableHighAccuracy: true }
    );
  }

  renderMapMarkers();
}

// Botão de Recentralizar Geolocalização (Canto Esquerdo)
function recenterMap() {
  if (typeof map === 'undefined' || !map) return;

  if (!navigator.geolocation) {
    alert("Seu navegador não suporta geolocalização.");
    return;
  }

  const btn = document.querySelector('.btn-recenter');
  if (btn) btn.style.opacity = "0.7";

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;

      map.setView([lat, lng], 16);

      if (userMarker) {
        userMarker.setLatLng([lat, lng]);
      } else {
        userMarker = L.circleMarker([lat, lng], {
          color: '#1976D2',
          fillColor: '#2196F3',
          fillOpacity: 0.8,
          radius: 8
        }).addTo(map).bindPopup("<b>Sua Localização Atual</b>");
      }

      if (btn) btn.style.opacity = "1";
    },
    (error) => {
      if (btn) btn.style.opacity = "1";
      alert("Não foi possível obter sua localização atual. Verifique se o GPS está ativo.");
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
  );
}

function renderMapMarkers() {
  if (!map) return;

  // Remove marcadores antigos de ocorrências (preservando o do usuário)
  map.eachLayer((layer) => {
    if (layer instanceof L.Marker) {
      map.removeLayer(layer);
    }
  });

  occurrences.forEach(item => {
    const isCompleted = item.status === "Concluída";
    const iconColor = isCompleted ? "green" : "red";

    const customIcon = L.divIcon({
      className: 'custom-pin',
      html: `<div style="background-color: ${iconColor}; width: 14px; height: 14px; border-radius: 50%; border: 2px solid white; box-shadow: 0 0 4px rgba(0,0,0,0.4);"></div>`
    });

    const marker = L.marker([item.lat, item.lng], { icon: customIcon }).addTo(map);

    const popupContent = `
      <div style="font-size: 13px;">
        <b style="color: #0D47A1;">${item.category}</b> [${item.risk}]<br>
        <p style="margin: 4px 0;">${item.description}</p>
        <small>Status: <b>${item.status}</b></small>
      </div>
    `;
    marker.bindPopup(popupContent);
  });
}

// --- MODAL DE NOVA OCORRÊNCIA ---
function openModal() {
  document.getElementById('modal-occurrence').style.display = 'flex';
}

function closeModal() {
  document.getElementById('modal-occurrence').style.display = 'none';
  document.getElementById('form-occurrence').reset();
}

document.getElementById('form-occurrence').addEventListener('submit', function(e) {
  e.preventDefault();

  const category = document.getElementById('category').value;
  const risk = document.getElementById('risk').value;
  const description = document.getElementById('description').value;
  const photoInput = document.getElementById('photo');

  // Pega a posição do centro do mapa se não houver GPS ativo
  const center = map ? map.getCenter() : { lat: -16.6869, lng: -49.2648 };

  const handleCreate = (photoUrl) => {
    const newOccurrence = {
      id: Date.now(),
      category: category,
      risk: risk,
      description: description,
      lat: center.lat + (Math.random() - 0.5) * 0.005, // Variação mínima para não sobrepor
      lng: center.lng + (Math.random() - 0.5) * 0.005,
      status: "Aberto",
      photoBefore: photoUrl || "https://images.unsplash.com/photo-1515162816999-a0c47dc192f7?w=500&auto=format&fit=crop&q=60",
      photoAfter: null,
      likes: 0,
      likedByMe: false,
      comments: []
    };

    occurrences.unshift(newOccurrence);
    saveOccurrences();
    renderMapMarkers();
    closeModal();
    alert("Ocorrência registrada com sucesso!");
  };

  if (photoInput.files && photoInput.files[0]) {
    const reader = new FileReader();
    reader.onload = function(e) {
      handleCreate(e.target.result);
    };
    reader.readAsDataURL(photoInput.files[0]);
  } else {
    handleCreate(null);
  }
});

// --- FEED DA CIDADE ---
function renderFeed() {
  const container = document.getElementById('feed-list');
  if (!container) return;

  container.innerHTML = '';

  occurrences.forEach(item => {
    const isCompleted = item.status === "Concluída";

    let mediaHtml = '';
    if (isCompleted && item.photoBefore && item.photoAfter) {
      mediaHtml = `
        <div class="before-after-container">
          <div class="image-box">
            <img src="${item.photoBefore}" alt="Antes">
            <span class="image-label">ANTES</span>
          </div>
          <div class="image-box">
            <img src="${item.photoAfter}" alt="Depois">
            <span class="image-label">DEPOIS</span>
          </div>
        </div>
      `;
    } else if (item.photoBefore) {
      mediaHtml = `<img src="${item.photoBefore}" class="single-img" alt="Foto da ocorrência">`;
    }

    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="feed-header">
        <span class="feed-user">
          Cidadão Registrado
        </span>
        <span class="feed-status-badge ${isCompleted ? 'completed' : ''}">${item.status}</span>
      </div>
      <h4>${item.category} - Risk: ${item.risk}</h4>
      <p style="font-size: 13px; color: #444; margin: 6px 0;">${item.description}</p>
      
      ${mediaHtml}

      <div class="feed-actions">
        <button class="feed-action-btn" onclick="toggleLike(${item.id})">
          ${item.likedByMe ? '❤️' : '🤍'} ${item.likes} Curtidas
        </button>
        <button class="feed-action-btn" onclick="toggleComments(${item.id})">
          💬 ${item.comments.length} Comentários
        </button>
      </div>

      <div id="comments-${item.id}" class="comments-section">
        <div class="comment-list" id="comment-list-${item.id}">
          ${item.comments.map(c => `<div class="comment-item">${c}</div>`).join('')}
        </div>
        <div class="comment-input-box">
          <input type="text" id="input-comment-${item.id}" class="comment-input" placeholder="Escreva um comentário...">
          <button class="comment-send-btn" onclick="addComment(${item.id})">Enviar</button>
        </div>
      </div>
    `;

    container.appendChild(card);
  });
}

function toggleLike(id) {
  const item = occurrences.find(o => o.id === id);
  if (item) {
    if (item.likedByMe) {
      item.likes--;
      item.likedByMe = false;
    } else {
      item.likes++;
      item.likedByMe = true;
    }
    saveOccurrences();
    renderFeed();
  }
}

function toggleComments(id) {
  const el = document.getElementById(`comments-${id}`);
  if (el) el.classList.toggle('open');
}

function addComment(id) {
  const input = document.getElementById(`input-comment-${id}`);
  if (!input || !input.value.trim()) return;

  const item = occurrences.find(o => o.id === id);
  if (item) {
    item.comments.push(input.value.trim());
    saveOccurrences();
    renderFeed();
  }
}

// --- PERFIL DO CIDADÃO ---
function updateProfileCounters() {
  const userCountEl = document.getElementById('user-count');
  if (userCountEl) {
    userCountEl.innerText = occurrences.length;
  }
}

function sendSuggestion(event) {
  event.preventDefault();
  const textEl = document.getElementById('suggestion-text');
  if (textEl && textEl.value.trim()) {
    alert("Obrigado! Sua sugestão foi enviada diretamente para a Secretaria de Infraestrutura.");
    textEl.value = '';
  }
}

// --- PAINEL PREFEITURA: VISÃO GERAL ---
function initAdminOverview() {
  const pendingCount = occurrences.filter(o => o.status === 'Aberto').length;
  const completedCount = occurrences.filter(o => o.status === 'Concluída').length;

  document.getElementById('stat-pending').innerText = pendingCount;
  document.getElementById('stat-completed').innerText = completedCount;

  renderCategoryChart();
  renderHeatmap();
}

function renderCategoryChart() {
  const ctx = document.getElementById('categoryChart');
  if (!ctx) return;

  const categories = {};
  occurrences.forEach(o => {
    categories[o.category] = (categories[o.category] || 0) + 1;
  });

  if (categoryChartInstance) {
    categoryChartInstance.destroy();
  }

  categoryChartInstance = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: Object.keys(categories),
      datasets: [{
        data: Object.values(categories),
        backgroundColor: ['#1976D2', '#FF9800', '#4CAF50', '#E91E63', '#9C27B0', '#607D8B']
      }]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { position: 'bottom' }
      }
    }
  });
}

function renderHeatmap() {
  const heatmapContainer = document.getElementById('heatmap');
  if (!heatmapContainer) return;

  if (heatMapInstance) {
    heatMapInstance.remove();
    heatMapInstance = null;
  }

  const defaultLat = -16.6869;
  const defaultLng = -49.2648;

  heatMapInstance = L.map('heatmap').setView([defaultLat, defaultLng], 13);

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap'
  }).addTo(heatMapInstance);

  const heatData = occurrences.map(o => [o.lat, o.lng, 0.8]);

  if (typeof L.heatLayer === 'function') {
    L.heatLayer(heatData, { radius: 25, blur: 15, maxZoom: 17 }).addTo(heatMapInstance);
  }
}

// --- PAINEL PREFEITURA: GESTÃO DE OCORRÊNCIAS ---
function filterAdminTab(type, event) {
  activeAdminFilter = type;
  document.querySelectorAll('.admin-tab-btn').forEach(b => b.classList.remove('active'));
  if (event) event.currentTarget.classList.add('active');
  renderAdminIssues();
}

function renderAdminIssues() {
  const container = document.getElementById('admin-list');
  if (!container) return;

  container.innerHTML = '';

  const filtered = occurrences.filter(o => {
    if (activeAdminFilter === 'aberto') return o.status === 'Aberto';
    return o.status === 'Concluída';
  });

  if (filtered.length === 0) {
    container.innerHTML = `<p style="text-align:center; color:#888; margin-top:20px;">Nenhuma ocorrência nesta categoria.</p>`;
    return;
  }

  filtered.forEach(item => {
    const isCompleted = item.status === "Concluída";
    const card = document.createElement('div');
    card.className = `card ${isCompleted ? 'card-completed' : ''}`;

    card.innerHTML = `
      <div class="card-header">
        <h4>${item.category} [Risco: ${item.risk}]</h4>
        ${isCompleted ? '<span class="status-badge-completed">Concluída</span>' : ''}
      </div>
      <p style="font-size: 13px; color: #555; margin: 6px 0;">${item.description}</p>
      
      ${item.photoBefore ? `<img src="${item.photoBefore}" class="single-img" alt="Foto">` : ''}

      <div style="margin-top: 10px; padding-top: 8px; border-top: 1px solid #eee;">
        <label style="font-size: 12px; font-weight: bold;">Alterar Status:</label><br>
        <select class="select-status" onchange="updateOccurrenceStatus(${item.id}, this.value)">
          <option value="Aberto" ${item.status === 'Aberto' ? 'selected' : ''}>Aberto</option>
          <option value="Concluída" ${item.status === 'Concluída' ? 'selected' : ''}>Concluída</option>
        </select>
      </div>
    `;

    container.appendChild(card);
  });
}

function updateOccurrenceStatus(id, newStatus) {
  const item = occurrences.find(o => o.id === id);
  if (item) {
    item.status = newStatus;
    if (newStatus === "Concluída" && !item.photoAfter) {
      item.photoAfter = "https://images.unsplash.com/photo-1513002749550-c59d786b8e6c?w=500&auto=format&fit=crop&q=60";
    }
    saveOccurrences();
    renderAdminIssues();
    alert(`Status atualizado para "${newStatus}"!`);
  }
}
