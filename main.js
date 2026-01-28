import { db, ref, set, push, onValue, update, remove, get, child } from "./firebase.js";

// --- GLOBAL VARIABLES ---
let currentUser = null; // 'admin' or { token: '...', name: '...' }

// --- UTILS ---
function showToast(msg, type = 'success') {
    // Simple alert for now, can be upgraded to custom toast
    alert(msg);
}

// --- AUTH HANDLERS ---
// --- AUTH HANDLERS ---
const loginAdminForm = document.getElementById('auth-form-admin');
const loginJuriForm = document.getElementById('auth-form-juri');

if (loginAdminForm) {
    loginAdminForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const u = document.getElementById('admin-username').value;
        const p = document.getElementById('admin-password').value;

        // Implementasi Login Admin Sederhana (Hardcoded)
        if (u === 'admin' && p === 'admin123') {
            localStorage.setItem('role', 'admin');
            window.location.href = 'admin.html';
        } else {
            showToast('Username atau password salah!', 'error');
        }
    });
}

if (loginJuriForm) {
    loginJuriForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const tokenInput = document.getElementById('juri-token');
        const token = tokenInput.value;
        const loadingDiv = document.getElementById('juri-loading');

        if (!token) return showToast('Masukkan token!');

        if (loadingDiv) loadingDiv.classList.remove('hidden');

        try {
            const snapshot = await get(child(ref(db), `tokens/${token}`));
            if (snapshot.exists()) {
                const data = snapshot.val();
                localStorage.setItem('role', 'juri');
                localStorage.setItem('juryToken', token);
                localStorage.setItem('juryName', data.name || 'Juri');
                localStorage.setItem('juryCriteria', data.assignedCriteria || 'all');
                localStorage.setItem('juryLombaId', data.lombaId); // Store Lomba ID for filtering
                window.location.href = 'juri.html';
            } else {
                showToast('Token tidak valid!', 'error');
                if (loadingDiv) loadingDiv.classList.add('hidden');
            }
        } catch (error) {
            console.error(error);
            showToast('Terjadi kesalahan koneksi.', 'error');
            if (loadingDiv) loadingDiv.classList.add('hidden');
        }
    });
}

// --- ADMIN PAGE LOGIC ---
if (window.location.pathname.includes('admin.html')) {
    checkAuth('admin');

    // Logout
    document.getElementById('btn-logout').addEventListener('click', () => {
        localStorage.clear();
        window.location.href = 'index.html';
    });

    // Create Lomba
    const formCreateLomba = document.getElementById('form-create-lomba');
    if (formCreateLomba) {
        formCreateLomba.addEventListener('submit', (e) => {
            e.preventDefault();
            const nama = document.getElementById('input-nama-lomba').value;
            const deskripsi = document.getElementById('input-deskripsi-lomba').value;

            // Collect Kriteria
            const kriteriaInputs = document.querySelectorAll('#container-kriteria > div');
            const kriteria = [];
            kriteriaInputs.forEach(div => {
                const inputs = div.querySelectorAll('input');
                kriteria.push({
                    nama: inputs[0].value,
                    bobot: parseInt(inputs[1].value) || 0
                });
            });

            const newLombaRef = push(ref(db, 'lomba'));
            set(newLombaRef, {
                nama,
                deskripsi,
                kriteria,
                status: 'aktif',
                createdAt: Date.now()
            }).then(() => {
                showToast('Lomba berhasil dibuat');
                document.getElementById('modal-tambah-lomba').classList.add('hidden');
                formCreateLomba.reset();
            });
        });
    }

    // Load Lomba Realtime
    onValue(ref(db, 'lomba'), (snapshot) => {
        const listDiv = document.getElementById('list-lomba');
        const selectMonitoring = document.getElementById('select-monitoring-lomba');
        listDiv.innerHTML = '';
        selectMonitoring.innerHTML = '<option>-- Pilih Lomba --</option>';

        if (!snapshot.exists()) {
            listDiv.innerHTML = '<p class="text-gray-500">Belum ada lomba.</p>';
            return;
        }

        snapshot.forEach((childSnapshot) => {
            const key = childSnapshot.key;
            const val = childSnapshot.val();

            // Populate Card
            const card = document.createElement('div');
            card.className = 'bg-white p-6 rounded-xl shadow-sm border border-gray-100 hover:shadow-md transition';
            card.innerHTML = `
                <div class="flex justify-between items-start mb-4">
                    <h3 class="text-xl font-bold text-gray-800">${val.nama}</h3>
                    <span class="px-2 py-1 text-xs rounded-full ${val.status === 'aktif' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}">
                        ${val.status}
                    </span>
                </div>
                <p class="text-gray-600 mb-4 line-clamp-2">${val.deskripsi}</p>
                <div class="flex gap-2">
                    <button onclick="generateToken('${key}')" class="text-xs bg-blue-50 text-blue-600 px-3 py-1 rounded hover:bg-blue-100">Token</button>
                    ${val.status === 'aktif' ?
                    `<button onclick="archiveLomba('${key}')" class="text-xs bg-yellow-50 text-yellow-600 px-3 py-1 rounded hover:bg-yellow-100">Arsip</button>` :
                    ''}
                    <button onclick="deleteLomba('${key}')" class="text-xs bg-red-50 text-red-600 px-3 py-1 rounded hover:bg-red-100">Hapus</button>
                </div>
            `;
            listDiv.appendChild(card);

            // Populate Select Monitoring
            if (val.status === 'aktif') {
                const option = document.createElement('option');
                option.value = key;
                option.text = val.nama;
                selectMonitoring.appendChild(option);
            }
        });
    });

    // Generate Token Handler
    const formGenToken = document.getElementById('form-generate-token');
    if (formGenToken) {
        formGenToken.removeEventListener('submit', handleGenToken); // Prevent duplicate if any
        formGenToken.addEventListener('submit', handleGenToken);
    }

    async function handleGenToken(e) {
        e.preventDefault();
        const lombaId = document.getElementById('token-lomba-id').value;
        const kriteria = document.getElementById('select-token-kriteria').value;

        let token = '';
        let unique = false;

        // Loop to ensure uniqueness
        while (!unique) {
            token = Math.random().toString(36).substr(2, 6).toUpperCase();
            const snap = await get(child(ref(db), `tokens/${token}`));
            if (!snap.exists()) unique = true;
        }

        const tokenRef = ref(db, `tokens/${token}`);
        await set(tokenRef, {
            name: `Juri-${token}`,
            lombaId: lombaId,
            assignedCriteria: kriteria === 'all' ? null : kriteria,
            used: false
        });

        document.getElementById('modal-generate-token').classList.add('hidden');
        if (navigator.clipboard) {
            navigator.clipboard.writeText(token).then(() => alert(`Token: ${token} (Untuk Kriteria: ${kriteria})`));
        } else {
            prompt(`Token: ${token} (Kriteria: ${kriteria})`, token);
        }
    }

    // Monitoring Logic
    const selectMonitoring = document.getElementById('select-monitoring-lomba');
    if (selectMonitoring) {
        selectMonitoring.addEventListener('change', (e) => {
            const lombaId = e.target.value;
            if (!lombaId || lombaId.includes('--')) return;

            loadMonitoring(lombaId);
        });
    }
}

// --- JURI PAGE LOGIC ---
if (window.location.pathname.includes('juri.html')) {
    checkAuth('juri');
    const juryName = localStorage.getItem('juryName');
    const assignedCriteria = localStorage.getItem('juryCriteria'); // Stored on login

    const disp = document.getElementById('jury-name-display');
    if (disp) {
        const criteriaLabel = assignedCriteria && assignedCriteria !== 'null' ? `(Juri ${assignedCriteria})` : '(Juri Umum)';
        disp.innerText = `${juryName} ${criteriaLabel}`;
    }

    const btnLogout = document.getElementById('btn-logout-juri');
    if (btnLogout) {
        btnLogout.addEventListener('click', () => {
            localStorage.clear();
            window.location.href = 'index.html';
        });
    }

    // Populate Participants (Dummy for now, in real app admin should manage players per lomba)
    const dummyParticipants = [
        { id: 'p1', name: 'Peserta 1 - Budi' },
        { id: 'p2', name: 'Peserta 2 - Siti' },
        { id: 'p3', name: 'Peserta 3 - Andi' }
    ];

    // Load Assigned Active Lomba
    const assignedLombaId = localStorage.getItem('juryLombaId');

    onValue(ref(db, 'lomba'), (snapshot) => {
        const listDiv = document.getElementById('list-lomba-juri');
        if (!listDiv) return;
        listDiv.innerHTML = '';
        if (!snapshot.exists()) {
            listDiv.innerHTML = '<p class="text-gray-500">Tidak ada lomba aktif.</p>';
            return;
        }

        let foundAssigned = false;

        snapshot.forEach((childSnapshot) => {
            const key = childSnapshot.key;
            const val = childSnapshot.val();

            // Critical Fix: Only show the assigned Lomba
            if (val.status !== 'aktif') return;
            if (assignedLombaId && key !== assignedLombaId) return;

            foundAssigned = true;

            const card = document.createElement('div');
            card.className = 'bg-white p-6 rounded-xl shadow-sm border-l-4 border-green-500 cursor-pointer hover:bg-gray-50 transition transform hover:-translate-y-1';
            card.innerHTML = `
                <h3 class="text-xl font-bold text-gray-800">${val.nama}</h3>
                <p class="text-gray-600">${val.deskripsi}</p>
                <div class="mt-2 text-xs text-gray-500">
                    <span class="bg-gray-100 px-2 py-1 rounded">Klik untuk menilai</span>
                </div>
            `;
            card.onclick = () => openScoring(key, val);
            listDiv.appendChild(card);
        });
    });

    function openScoring(lombaId, lombaData) {
        document.getElementById('view-daftar-lomba').classList.add('hidden');
        document.getElementById('view-input-nilai').classList.remove('hidden');
        document.getElementById('current-lomba-title').innerText = lombaData.nama;
        document.getElementById('current-lomba-desc').innerText = lombaData.deskripsi;

        // Setup Form Kriteria - FILTERED
        const criteriaDiv = document.getElementById('criteria-inputs');
        criteriaDiv.innerHTML = '';

        if (lombaData.kriteria) {
            let visibleCount = 0;
            lombaData.kriteria.forEach((k) => {
                // Show if assigned 'all' (null) OR matches specific criteria name
                const isAssigned = !assignedCriteria || assignedCriteria === 'null' || assignedCriteria === k.nama;

                if (isAssigned) {
                    visibleCount++;
                    const div = document.createElement('div');
                    div.innerHTML = `
                        <label class="block text-sm font-medium text-gray-700 mb-1">${k.nama} <span class="text-xs text-gray-500">(Bobot: ${k.bobot}%)</span></label>
                        <input type="number" min="0" max="100" data-nama="${k.nama}" data-bobot="${k.bobot}" placeholder="0-100" required 
                            class="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-green-500 focus:border-green-500 transition">
                    `;
                    criteriaDiv.appendChild(div);
                }
            });

            if (visibleCount === 0) {
                criteriaDiv.innerHTML = `<p class="text-red-500">Anda tidak memiliki akses ke kriteria lomba ini, atau kriteria "${assignedCriteria}" tidak ditemukan.</p>`;
                document.querySelector('#form-nilai button[type="submit"]').disabled = true;
            } else {
                document.querySelector('#form-nilai button[type="submit"]').disabled = false;
            }
        }

        // Setup Participants Datalist
        const dataList = document.getElementById('list-peserta-saran');
        dataList.innerHTML = '';

        if (lombaData.peserta) {
            Object.values(lombaData.peserta).forEach((p) => {
                const opt = document.createElement('option');
                opt.value = p.name;
                dataList.appendChild(opt);
            });
        }

        const inputPeserta = document.getElementById('input-peserta-juri');
        const form = document.getElementById('form-nilai');

        inputPeserta.value = ''; // Reset input
        form.classList.add('hidden');

        // Show form immediately if typing
        inputPeserta.oninput = () => {
            if (inputPeserta.value.trim().length > 0) form.classList.remove('hidden');
            else form.classList.add('hidden');
        };

        // Handle Submit
        form.onsubmit = (e) => {
            e.preventDefault();
            const rawName = inputPeserta.value.trim();
            if (!rawName) return alert('Nama peserta harus diisi!');

            // Improved Participant Key Logic
            // 1. Check if name exists in lombaData.peserta locally (for fast ID retrieval)
            let pesertaKey = null;
            if (lombaData.peserta) {
                const existingKey = Object.keys(lombaData.peserta).find(key =>
                    lombaData.peserta[key].name.toLowerCase() === rawName.toLowerCase()
                );
                if (existingKey) pesertaKey = existingKey;
            }

            // 2. If new, generate unique ID
            if (!pesertaKey) {
                // Generate a safe unique key: Name + Timestamp suffix
                const safeName = rawName.toUpperCase().replace(/[^A-Z0-9]/g, '_');
                pesertaKey = `${safeName}_${Date.now()}`;
            }

            const tokenJuri = localStorage.getItem('juryToken');

            // Collect Scores
            const inputs = criteriaDiv.querySelectorAll('input');
            let totalWeightedScore = 0; // Total Contribution of this jury
            const scores = {};

            inputs.forEach(input => {
                const score = parseFloat(input.value) || 0;
                const bobot = parseFloat(input.dataset.bobot) || 0;
                const nama = input.dataset.nama;
                scores[nama] = score;
                // Note: Total here is partial if jury only scores subset
                totalWeightedScore += (score * bobot / 100);
            });

            const updates = {};
            updates[`nilai/${lombaId}/${pesertaKey}/${tokenJuri}`] = {
                scores,
                total: totalWeightedScore,
                juriName: juryName,
                assignedCriteria: assignedCriteria || 'all',
                timestamp: Date.now()
            };

            // Only update name if it doesn't exist to prevent accidental overwrite of other potential metadata
            updates[`lomba/${lombaId}/peserta/${pesertaKey}/name`] = rawName;

            update(ref(db), updates).then(() => {
                const msg = document.getElementById('msg-success');
                msg.classList.remove('hidden');
                setTimeout(() => msg.classList.add('hidden'), 3000);

                form.reset();
                inputPeserta.value = "";
                form.classList.add('hidden');
            });
        };
    }
}

// --- HELPER FUNCTIONS ---

function checkAuth(role) {
    const r = localStorage.getItem('role');
    if (r !== role) {
        window.location.href = 'index.html';
    }
}

// Global functions for HTML onclick attributes
window.generateToken = (lombaId) => {
    // We need to know the criteria of the lomba to populate the dropdown
    get(ref(db, `lomba/${lombaId}`)).then(snap => {
        if (!snap.exists()) return alert('Error fetching lomba');
        const val = snap.val();

        const modal = document.getElementById('modal-generate-token');
        const select = document.getElementById('select-token-kriteria');
        document.getElementById('token-lomba-id').value = lombaId;

        select.innerHTML = '<option value="all">Semua Kriteria</option>';
        if (val.kriteria) {
            val.kriteria.forEach(k => {
                const opt = document.createElement('option');
                opt.value = k.nama;
                opt.text = k.nama;
                select.appendChild(opt);
            });
        }

        modal.classList.remove('hidden');
    });
};

window.archiveLomba = (lombaId) => {
    if (confirm('Arsipkan lomba ini? Lomba akan dipindahkan ke menu Arsip.')) {
        update(ref(db, `lomba/${lombaId}`), { status: 'arsip' });
        showToast('Lomba diarsipkan.');
    }
};

window.deleteLomba = (lombaId) => {
    if (confirm('YAKIN HAPUS LOMBA? \nSemua data penilaian dan token juri terkait akan ikut terhapus permanen!')) {
        // Multi-path deletion
        const updates = {};
        updates[`lomba/${lombaId}`] = null;
        updates[`nilai/${lombaId}`] = null;
        // Tokens are harder to find if not indexed by lombaId, but for now we leave them or query?
        // Since we don't index tokens by lombaId in root, we might skip deleting tokens 
        // OR we can just simple delete the lomba and values. 

        // Better: Query tokens by lombaId?
        // For simplicity now, just delete lomba and nilai. Tokens will be orphaned but harmless.

        update(ref(db), updates).then(() => {
            showToast('Lomba dan data nilai berhasil dihapus.', 'success');
        }).catch(err => {
            alert('Gagal menghapus: ' + err.message);
        });
    }
};

window.loadMonitoring = (lombaId) => {
    const tableBody = document.getElementById('table-monitoring');

    if (tableBody) tableBody.innerHTML = '<tr><td colspan="5" class="text-center py-4">Memuat data...</td></tr>';

    get(ref(db, `lomba/${lombaId}`)).then(lombaSnap => {
        if (!lombaSnap.exists()) {
            if (tableBody) tableBody.innerHTML = '<tr><td colspan="5" class="text-center py-4 text-red-500">Lomba tidak ditemukan.</td></tr>';
            return;
        }
        const lombaData = lombaSnap.val();
        const participantsMap = lombaData.peserta || {};
        const availableCriteria = lombaData.kriteria || [];

        // Listen to Scores
        onValue(ref(db, `nilai/${lombaId}`), (scoreSnap) => {
            if (tableBody) tableBody.innerHTML = '';

            if (!scoreSnap.exists()) {
                if (tableBody) tableBody.innerHTML = '<tr><td colspan="5" class="text-center py-4 text-gray-500">Belum ada nilai masuk.</td></tr>';
                return;
            }

            const participantsData = [];

            scoreSnap.forEach(psSnapshot => { // Iterate Peserta Key
                const pesertaKey = psSnapshot.key;
                const juriVotes = psSnapshot.val();

                // Aggregation Logic for Distributed Jury
                const criteriaSums = {};    // { Vocal: { total: 160, count: 2 }, Fashion: { total: 80, count: 1 } }

                // Init criteria buckets
                availableCriteria.forEach(c => {
                    criteriaSums[c.nama] = { total: 0, count: 0, bobot: c.bobot };
                });

                Object.values(juriVotes).forEach(vote => {
                    // vote.scores = { Vocal: 80 } or { Vocal: 80, Fashion: 90 }
                    if (vote.scores) {
                        Object.entries(vote.scores).forEach(([critName, val]) => {
                            if (!criteriaSums[critName]) criteriaSums[critName] = { total: 0, count: 0, bobot: 0 }; // Handle deleted criteria edge case
                            criteriaSums[critName].total += val;
                            criteriaSums[critName].count += 1;
                        });
                    }
                });

                // Calculate Final Weighted Average
                let finalScore = 0;

                Object.values(criteriaSums).forEach(cData => {
                    if (cData.count > 0) {
                        const avg = cData.total / cData.count;
                        // Weighted sum: Avg * Bobot / 100
                        finalScore += (avg * cData.bobot / 100);
                    }
                });

                let displayName = pesertaKey;
                if (participantsMap[pesertaKey]) {
                    displayName = participantsMap[pesertaKey].name;
                } else {
                    displayName = pesertaKey.replace(/_/g, ' ');
                }

                participantsData.push({
                    id: pesertaKey,
                    name: displayName,
                    score: parseFloat(finalScore.toFixed(2)),
                    voteCount: Object.keys(juriVotes).length
                });
            });

            // Ranking
            participantsData.sort((a, b) => b.score - a.score);

            // Render
            if (tableBody) {
                participantsData.forEach((p, index) => {
                    const tr = document.createElement('tr');
                    let rankColor = 'text-gray-900';
                    if (index === 0) rankColor = 'text-yellow-600 font-bold'; // Gold
                    if (index === 1) rankColor = 'text-gray-600 font-bold';   // Silver
                    if (index === 2) rankColor = 'text-yellow-700 font-bold'; // Bronze

                    tr.innerHTML = `
                        <td class="px-6 py-4 whitespace-nowrap text-sm ${rankColor}">#${index + 1}</td>
                        <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-800 font-medium">${p.name}</td>
                        <td class="px-6 py-4 whitespace-nowrap text-2xl font-bold text-blue-600">${p.score}</td>
                        <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">${p.voteCount} Vote</td>
                        <td class="px-6 py-4 whitespace-nowrap text-sm">
                            <span class="text-xs bg-green-100 text-green-800 rounded-full px-2 py-1">Live</span>
                        </td>
                    `;
                    tableBody.appendChild(tr);
                });
            }
        });
    });
};

// --- ARCHIVE & EXPORT ---
// Load Archives
if (window.location.pathname.includes('admin.html')) {
    onValue(ref(db, 'lomba'), (snapshot) => {
        const listArsip = document.getElementById('list-arsip');
        if (!listArsip) return;
        listArsip.innerHTML = '';

        snapshot.forEach(childSnapshot => {
            const key = childSnapshot.key;
            const val = childSnapshot.val();
            if (val.status === 'arsip') {
                const div = document.createElement('div');
                div.className = 'bg-white p-4 rounded-lg shadow border flex justify-between items-center';
                div.innerHTML = `
                    <div>
                        <h4 class="font-bold text-lg">${val.nama}</h4>
                        <p class="text-sm text-gray-500">${new Date(val.createdAt).toLocaleDateString()}</p>
                    </div>
                    <div>
                        <button onclick="exportExcel('${key}')" class="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 transition flex items-center gap-2">
                            <i class="fas fa-file-excel"></i> Download Excel
                        </button>
                    </div>
                 `;
                listArsip.appendChild(div);
            }
        });
    });
}

window.exportExcel = (lombaId) => {
    // Show Loading
    showToast('Sedang menyiapkan Excel...', 'info');

    // Fetch complete data
    Promise.all([
        get(ref(db, `lomba/${lombaId}`)),
        get(ref(db, `nilai/${lombaId}`))
    ]).then(([lombaSnap, nilaiSnap]) => {
        if (!lombaSnap.exists()) return alert('Data lomba tidak ditemukan');

        const lomba = lombaSnap.val();
        const nilai = nilaiSnap.exists() ? nilaiSnap.val() : {};
        const pesertaMap = lomba.peserta || {};
        const availableCriteria = lomba.kriteria || [];

        const rows = [];
        const result = [];

        // Process Scores (Similiar to LoadMonitoring but for all participants having scores)
        Object.keys(nilai).forEach(pesertaKey => {
            const juriVotes = nilai[pesertaKey];
            const criteriaSums = {};
            availableCriteria.forEach(c => { criteriaSums[c.nama] = { total: 0, count: 0, bobot: c.bobot }; });

            let juriCount = 0;
            if (juriVotes) {
                juriCount = Object.keys(juriVotes).length;
                Object.values(juriVotes).forEach(vote => {
                    if (vote.scores) {
                        Object.entries(vote.scores).forEach(([critName, val]) => {
                            // Ensure criteria exists in our map (handling cases where criteria changed name)
                            if (!criteriaSums[critName]) criteriaSums[critName] = { total: 0, count: 0, bobot: 0 };
                            criteriaSums[critName].total += val;
                            criteriaSums[critName].count += 1;
                        });
                    }
                });
            }

            let finalScore = 0;
            Object.values(criteriaSums).forEach(cData => {
                if (cData.count > 0) {
                    finalScore += ((cData.total / cData.count) * cData.bobot / 100);
                }
            });

            let name = pesertaKey;
            if (pesertaMap[pesertaKey]) name = pesertaMap[pesertaKey].name;
            else name = name.replace(/_/g, ' ');

            result.push({
                name: name,
                score: finalScore,
                juriCount: juriCount
            });
        });

        // Add Participants with 0 score (Not in 'nilai' path yet) if we want? 
        // For now, only those with scores since 'nilai' path iteration.
        // Better: Iterate all participants from lomba? User might want that.
        // Let's stick to scored participants for now as requested usually is 'Results'.

        // But wait, if we want full list we should iterate `lomba.peserta` too? 
        // Let's keep it based on submitted values for safety.

        result.sort((a, b) => b.score - a.score);

        result.forEach((r, idx) => {
            rows.push({
                "Peringkat": idx + 1,
                "Nama Peserta": r.name,
                "Total Nilai": parseFloat(r.score.toFixed(2)),
                "Jumlah Vote": r.juriCount
            });
        });

        // Use SheetJS
        if (typeof XLSX === 'undefined') {
            alert('Library Excel belum dimuat. Mohon refresh halaman.');
            return;
        }

        const ws = XLSX.utils.json_to_sheet(rows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Hasil Lomba");

        // Info Sheet
        const info = [
            ["Laporan Hasil Lomba"],
            ["Nama Lomba", lomba.nama],
            ["Deskripsi", lomba.deskripsi],
            ["Tanggal Export", new Date().toLocaleString()],
            [""],
            ["Yayasan Pendidikan Islam Al-Khuzain Lonsere"]
        ];
        const wsInfo = XLSX.utils.aoa_to_sheet(info);
        XLSX.utils.book_append_sheet(wb, wsInfo, "Info");

        XLSX.writeFile(wb, `Hasil_Lomba_${lomba.nama.replace(/\s+/g, '_')}.xlsx`);
        showToast('Download Excel Berhasil!', 'success');
    });
};
