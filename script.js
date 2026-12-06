
// =========================================================================
// KONFIGURASI SUPABASE
// =========================================================================
const SUPABASE_URL = 'https://mhclxbnhzcwmzsnjhdqd.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_TRONZWUqufhYcVhzmXpIIg_ZITRNXSK';

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let currentRating = 0;
let reviewsData = [];
let activeFilter = 'all';

const morrisseyQuotes = {
    1: "“Heaven knows I'm miserable now.”",
    2: "“I was looking for a store, and then I found a store...”",
    3: "“Neither tragic, nor wildly brilliant.”",
    4: "“There is a light that never goes out.”",
    5: "“Simply charming. Worth every solitary second.”"
};

const filterNames = {
    all: 'Semua',
    '5': '5★ Charming',
    '4': '4★ Pleasant',
    low: '1–3★ Miserable'
};

// Kontrol Bottom Sheet iOS
const openSheetBtn = document.getElementById('openSheetBtn');
const closeSheetBtn = document.getElementById('closeSheetBtn');
const sheetBackdrop = document.getElementById('sheetBackdrop');
const reviewSheet = document.getElementById('reviewSheet');

openSheetBtn.addEventListener('click', () => {
    sheetBackdrop.classList.add('open');
    reviewSheet.classList.add('open');
});

function closeModal() {
    sheetBackdrop.classList.remove('open');
    reviewSheet.classList.remove('open');
}

closeSheetBtn.addEventListener('click', closeModal);
sheetBackdrop.addEventListener('click', closeModal);

// Interaksi Bintang Rating
const starTiles = document.querySelectorAll('.star-tile');
const lyricHint = document.getElementById('lyricHint');

starTiles.forEach(btn => {
    btn.addEventListener('click', function() {
        currentRating = Number(this.getAttribute('data-rating'));
        starTiles.forEach(tile => {
            const val = Number(tile.getAttribute('data-rating'));
            tile.classList.toggle('selected', val <= currentRating);
        });
        lyricHint.style.color = "";
        lyricHint.textContent = morrisseyQuotes[currentRating];
    });
});

// Interaksi Ikon Launcher (Filter)
const launcherItems = document.querySelectorAll('.launcher-item');
const activeFilterLabel = document.getElementById('activeFilterLabel');

launcherItems.forEach(btn => {
    btn.addEventListener('click', function() {
        launcherItems.forEach(el => el.classList.remove('active'));
        this.classList.add('active');
        activeFilter = this.getAttribute('data-filter');
        activeFilterLabel.textContent = filterNames[activeFilter];
        renderList();
    });
});

// Ambil Data dari Supabase
async function fetchReviews() {
    const syncDot = document.getElementById('syncDot');
    const syncText = document.getElementById('syncText');

    const { data, error } = await supabaseClient
        .from('reviews')
        .select('*')
        .order('created_at', { ascending: false });

    if (error) {
        syncDot.classList.add('offline');
        syncText.textContent = 'Error';
        document.getElementById('reviewList').innerHTML =
            `<div class="empty-state">Gagal memuat data: ${error.message}<br><small>URL: ${SUPABASE_URL}</small></div>`;
        return;
    }

    syncDot.classList.remove('offline');
    syncText.textContent = 'Live';
    reviewsData = data || [];
    updateSummary();
    renderList();
}

// Kirim Ulasan Baru ke Supabase
const reviewForm = document.getElementById('reviewForm');
const submitBtn = document.getElementById('submitBtn');

reviewForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    if (currentRating === 0) {
        lyricHint.textContent = "Pilih 1 sampai 5 bintang terlebih dahulu.";
        lyricHint.style.color = "#FF3B30";
        return;
    }

    const author = document.getElementById('authorInput').value.trim() || 'Anonymous';
    const comment = document.getElementById('commentInput').value.trim();

    submitBtn.disabled = true;
    submitBtn.textContent = 'Menyimpan...';

    const { data, error } = await supabaseClient
        .from('reviews')
        .insert([{ author_name: author, rating: currentRating, comment: comment }])
        .select();

    submitBtn.disabled = false;
    submitBtn.textContent = 'Publikasikan';

    if (error) {
        alert('Gagal mengirim: ' + error.message);
        return;
    }

    if (data && data.length > 0 && !reviewsData.some(r => r.id === data[0].id)) {
        reviewsData.unshift(data[0]);
    }

    reviewForm.reset();
    currentRating = 0;
    starTiles.forEach(tile => tile.classList.remove('selected'));
    lyricHint.textContent = "Ketuk bintang untuk memberi nilai";
    updateSummary();
    renderList();
    closeModal();
});

// Realtime Sync untuk POV Pengguna Lain
supabaseClient
    .channel('public:reviews')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'reviews' }, payload => {
        const incoming = payload.new;
        if (!reviewsData.some(r => r.id === incoming.id)) {
            reviewsData.unshift(incoming);
            updateSummary();
            renderList();
        }
    })
    .subscribe();

function updateSummary() {
    const count = reviewsData.length;
    document.getElementById('totalReviews').textContent = `${count} ulasan`;

    if (count === 0) {
        document.getElementById('avgRating').textContent = '0.0';
        return;
    }

    const avg = reviewsData.reduce((acc, item) => acc + item.rating, 0) / count;
    document.getElementById('avgRating').textContent = avg.toFixed(1);
}

function escapeText(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

function renderList() {
    const container = document.getElementById('reviewList');
    let list = reviewsData;

    if (activeFilter === '5') {
        list = reviewsData.filter(r => r.rating === 5);
    } else if (activeFilter === '4') {
        list = reviewsData.filter(r => r.rating === 4);
    } else if (activeFilter === 'low') {
        list = reviewsData.filter(r => r.rating <= 3);
    }

    if (list.length === 0) {
        container.innerHTML = `<div class="empty-state">Belum ada ulasan di kategori ini.</div>`;
        return;
    }

    container.innerHTML = list.map(item => {
        const stars = '★'.repeat(item.rating) + '☆'.repeat(5 - item.rating);
        const initial = escapeText(item.author_name).charAt(0).toUpperCase() || 'W';
        const dateText = new Date(item.created_at).toLocaleDateString('id-ID', {
            day: 'numeric', month: 'short'
        });

        return `
            <div class="review-cell">
                <div class="cell-row">
                    <div class="avatar-circle">${initial}</div>
                    <div class="cell-body">
                        <div class="cell-meta">
                            <span class="cell-author">${escapeText(item.author_name)}</span>
                            <span class="cell-date">${dateText}</span>
                        </div>
                        <div class="cell-stars">${stars}</div>
                        <p class="comment-copy">${escapeText(item.comment)}</p>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

fetchReviews();              
