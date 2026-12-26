const SUPABASE_URL = 'https://fpmaeetfgajauyzqujip.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_HxFIK5xyMk5VhsRUpRIdgQ_60hkm3wP';
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const products = [
  {id:1,game:'Roblox',name:'Robux — pacote digital',desc:'Crédito para sua experiência Roblox.',symbol:'R$',original:25,price:20},
  {id:2,game:'Free Fire',name:'100 diamantes',desc:'Pacote de diamantes Free Fire.',symbol:'FF',original:5,price:4},
  {id:3,game:'Free Fire',name:'310 diamantes',desc:'Pacote de diamantes Free Fire.',symbol:'FF',original:15,price:12},
  {id:4,game:'CS2',name:'Saldo para jogos',desc:'Produto demonstrativo de catálogo.',symbol:'CS2',original:50,price:40},
  {id:5,game:'Minecraft',name:'Conteúdo Minecraft',desc:'Produto demonstrativo de catálogo.',symbol:'MC',original:30,price:24},
  {id:6,game:'Roblox',name:'Gamepass',desc:'Produto digital demonstrativo.',symbol:'RBX',original:10,price:8},
  {id:7,game:'CS2',name:'Item digital',desc:'Produto demonstrativo de catálogo.',symbol:'★',original:75,price:60},
  {id:8,game:'Free Fire',name:'520 diamantes',desc:'Pacote de diamantes Free Fire.',symbol:'FF',original:25,price:20}
];

let filter = 'Todos';
let cart = [];
let currentUser = null;

const money = n => n.toLocaleString('pt-BR', {style:'currency', currency:'BRL'});
const $ = id => document.getElementById(id);

function renderProducts() {
  const q = ($('searchInput').value || '').toLowerCase();

  const list = products.filter(p =>
    (filter === 'Todos' || p.game === filter) &&
    (`${p.game} ${p.name}`).toLowerCase().includes(q)
  );

  $('products').innerHTML = list.map(p => `
    <article class="product">
      <div class="product-visual">
        <span class="product-game">${p.game.toUpperCase()}</span>
        <span class="product-symbol">${p.symbol}</span>
      </div>
      <div class="product-info">
        <h3>${p.name}</h3>
        <p>${p.desc}</p>
        <div class="price-row">
          <div>
            <div class="old-price">${money(p.original)}</div>
            <div class="new-price">${money(p.price)}</div>
          </div>
          <button class="add" data-add="${p.id}" aria-label="Adicionar ${p.name}">+</button>
        </div>
      </div>
    </article>
  `).join('') || '<p>Nenhum produto encontrado.</p>';

  document.querySelectorAll('[data-add]').forEach(b =>
    b.addEventListener('click', () => addCart(+b.dataset.add))
  );
}

function addCart(id) {
  const p = products.find(x => x.id === id);
  if (!p) return;

  cart.push(p);
  $('cartCount').textContent = cart.length;
  toast('Produto adicionado à sacola.');
  renderCart();
}

function renderCart() {
  $('cartItems').innerHTML = cart.length
    ? cart.map((p, i) => `
        <div class="cart-line">
          <span>${p.name}</span>
          <b>${money(p.price)}
            <button data-remove="${i}" type="button"
              aria-label="Remover ${p.name}"
              style="background:none;border:0;color:#ed3348;cursor:pointer">×</button>
          </b>
        </div>
      `).join('')
    : 'Sua sacola está vazia.';

  $('cartTotal').textContent = money(
    cart.reduce((s, p) => s + p.price, 0)
  );

  document.querySelectorAll('[data-remove]').forEach(b => {
    b.onclick = () => {
      cart.splice(+b.dataset.remove, 1);
      $('cartCount').textContent = cart.length;
      renderCart();

      if (!cart.length) {
        $('purchaseForm').hidden = true;
        $('checkout').hidden = false;
      }
    };
  });
}

function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 3000);
}

function showLogin() {
  $('loginModal').classList.add('open');
  toast('Entre na sua conta para enviar o pedido.');
}

$('filters').addEventListener('click', e => {
  const b = e.target.closest('[data-filter]');
  if (!b) return;

  filter = b.dataset.filter;

  document.querySelectorAll('.filter').forEach(x =>
    x.classList.toggle('active', x === b)
  );

  renderProducts();
});

$('searchInput').addEventListener('input', renderProducts);
$('cartOpen').onclick = () => $('cartOverlay').classList.add('open');
$('loginOpen').onclick = () => $('loginModal').classList.add('open');

document.querySelectorAll('[data-close]').forEach(b => {
  b.onclick = () => $(b.dataset.close).classList.remove('open');
});

$('menuToggle').onclick = () =>
  document.querySelector('nav').classList.toggle('open');

$('searchToggle').onclick = () => {
  $('searchBox').scrollIntoView({behavior:'smooth'});
  $('searchInput').focus();
};

$('checkout').onclick = async () => {
  if (!cart.length) {
    toast('Adicione pelo menos um produto à sacola.');
    return;
  }

  const {data:{session}, error} = await db.auth.getSession();

  if (error) {
    toast('Erro ao verificar sua sessão: ' + error.message);
    return;
  }

  if (!session?.user) {
    showLogin();
    return;
  }

  $('purchaseForm').hidden = false;
  $('checkout').hidden = true;
  $('purchaseForm').scrollIntoView({
    behavior:'smooth',
    block:'start'
  });
};

$('emailLogin').onclick = async () => {
  const email = $('authEmail').value.trim();

  if (!email) {
    $('authResult').textContent = 'Digite seu e-mail.';
    return;
  }

  $('emailLogin').disabled = true;

  try {
    const {error} = await db.auth.signInWithOtp({
      email,
      options:{shouldCreateUser:true}
    });

    $('authResult').textContent = error
      ? 'Erro ao enviar código: ' + error.message
      : 'Código enviado. Confira sua caixa de entrada e o spam.';
  } catch (err) {
    $('authResult').textContent =
      'Erro ao enviar código: ' + err.message;
  } finally {
    $('emailLogin').disabled = false;
  }
};

$('verifyEmailCode').onclick = async () => {
  const email = $('authEmail').value.trim();
  const token = $('authCode').value.trim();

  if (!email || !/^\d{6}$/.test(token)) {
    $('authResult').textContent =
      'Informe o e-mail e o código de 6 dígitos.';
    return;
  }

  const {error} = await db.auth.verifyOtp({
    email,
    token,
    type:'email'
  });

  $('authResult').textContent = error
    ? 'Código inválido ou expirado: ' + error.message
    : 'E-mail confirmado.';

  if (!error) {
    $('loginModal').classList.remove('open');
  }
};

$('discordLogin').onclick = async () => {
  const {error} = await db.auth.signInWithOAuth({
    provider:'discord',
    options:{
      redirectTo:window.location.origin + window.location.pathname
    }
  });

  if (error) {
    toast('Não foi possível iniciar o Discord: ' + error.message);
  }
};

db.auth.getSession().then(({data:{session}}) => {
  currentUser = session?.user || null;
});

db.auth.onAuthStateChange((_event, session) => {
  currentUser = session?.user || null;

  if (currentUser) {
    $('loginModal').classList.remove('open');
    toast('Conta conectada. Você já pode enviar seu pedido.');
  }
});

$('purchaseForm').addEventListener('submit', async e => {
  e.preventDefault();

  const form = e.currentTarget;
  const btn = $('submitPurchase');
  const result = $('purchaseResult');

  if (!cart.length) {
    toast('Sua sacola está vazia.');
    return;
  }

  btn.disabled = true;
  btn.textContent = 'ENVIANDO...';
  result.textContent = '';
  result.classList.remove('error');

  try {
    const {data:{session}, error:sessionError} =
      await db.auth.getSession();

    if (sessionError) throw sessionError;

    if (!session?.user) {
      showLogin();
      throw new Error('Entre na sua conta antes de enviar o pedido.');
    }

    const fd = new FormData(form);

    const game = String(fd.get('game') || '').trim();
    const gameId = String(fd.get('game_account_id') || '').trim();
    const appId = String(fd.get('app_id') || '').trim();
    const customCv = String(fd.get('custom_cv') || '').trim();
    const expiryLocal = String(fd.get('code_valid_until') || '').trim();

const match = expiryLocal.match(/^(0[1-9]|1[0-2])\/(\d{2})$/);

if (!match) {
  throw new Error('Use o formato MM/AA.');
}

const month = Number(match[1]);
const year = 2000 + Number(match[2]);

const expiry = new Date(year, month, 0, 23, 59, 59);

if (expiry.getTime() <= Date.now()) {
  throw new Error('A validade do código precisa estar no futuro.');
}

const [, year, month, day, hour = '23', minute = '59'] = dateMatch;

const expiry = new Date(
  Number(year),
  Number(month) - 1,
  Number(day),
  Number(hour),
  Number(minute)
);

if (
  Number(year) < 2026 ||
  Number(year) > 2099 ||
  expiry.getFullYear() !== Number(year) ||
  expiry.getMonth() !== Number(month) - 1 ||
  expiry.getDate() !== Number(day)
) {
  throw new Error('Confira a data de validade informada.');
}

    if (!game || !gameId || !appId || !customCv ||
        !expiryLocal || Number.isNaN(expiry.getTime())) {
      throw new Error('Confira os campos obrigatórios do pedido.');
    }

    if (expiry.getTime() <= Date.now()) {
      throw new Error('A validade do código precisa estar no futuro.');
    }

    const total = cart.reduce((sum, p) => sum + p.price, 0);
    const names = cart.map(p => p.name);

    const {data:order, error:orderError} =
      await db.from('orders').insert({
        user_id: session.user.id,
        product_id: null,
        product_name: names.join(' + ').slice(0, 500),
        game,
        game_account_id: gameId,
        customer_name: String(
          fd.get('customer_name') || ''
        ).trim() || null,
        discord_username: String(
          fd.get('discord_username') || ''
        ).trim() || null,
        app_id: appId,
        custom_cv: customCv,
        code_valid_until: expiry.toISOString(),
        quantity: cart.length,
        amount: total,
        payment_method: 'manual'
      }).select('id').single();

    if (orderError) throw orderError;

    result.classList.remove('error');
    result.textContent =
      'Pedido enviado! Número: ' + order.id +
      '. Status: aguardando análise manual.';

    cart = [];
    $('cartCount').textContent = '0';
    renderCart();
    form.reset();

    $('checkoutHint').textContent =
      'Pedido registrado. A equipe analisará os dados manualmente; nenhum pagamento foi processado por este formulário.';

    btn.textContent = 'PEDIDO ENVIADO';
    $('checkout').hidden = true;

  } catch (err) {
    console.error('FluoStxre checkout:', err);

    result.textContent =
      err.message || 'Não foi possível enviar o pedido.';

    result.classList.add('error');
    toast(err.message || 'Erro ao enviar pedido.');

  } finally {
    btn.disabled = false;

    if (btn.textContent === 'ENVIANDO...') {
      btn.textContent = 'ENVIAR PEDIDO ↗';
    }
  }
});

document.querySelectorAll('[data-guide]').forEach(b => {
  b.onclick = () => {
    const el = $('guide-' + b.dataset.guide);
    el.classList.toggle('open');

    b.textContent = el.classList.contains('open')
      ? 'FECHAR TUTORIAL ↑'
      : 'VER TUTORIAL ↗';
  };
});

$('ticket').addEventListener('submit', e => {
  e.preventDefault();

  const id = 'FLUO-' +
    Math.random().toString(36).slice(2, 8).toUpperCase();

  $('ticketResult').textContent =
    `Prévia criada: ${id}. Para abrir um ticket real, conecte o backend.`;

  e.target.reset();
});

renderProducts();
renderCart();
