const products=[
 {id:1,game:'Roblox',name:'Robux — pacote digital',desc:'Crédito para sua experiência Roblox.',symbol:'R$',original:25,price:20},
 {id:2,game:'Free Fire',name:'100 diamantes',desc:'Pacote de diamantes Free Fire.',symbol:'FF',original:5,price:4},
 {id:3,game:'Free Fire',name:'310 diamantes',desc:'Pacote de diamantes Free Fire.',symbol:'FF',original:15,price:12},
 {id:4,game:'CS2',name:'Saldo para jogos',desc:'Produto demonstrativo de catálogo.',symbol:'CS2',original:50,price:40},
 {id:5,game:'Minecraft',name:'Conteúdo Minecraft',desc:'Produto demonstrativo de catálogo.',symbol:'MC',original:30,price:24},
 {id:6,game:'Roblox',name:'Gamepass',desc:'Produto digital demonstrativo.',symbol:'RBX',original:10,price:8},
 {id:7,game:'CS2',name:'Item digital',desc:'Produto demonstrativo de catálogo.',symbol:'★',original:75,price:60},
 {id:8,game:'Free Fire',name:'520 diamantes',desc:'Pacote de diamantes Free Fire.',symbol:'FF',original:25,price:20}
];
let filter='Todos',cart=[];
const money=n=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
function renderProducts(){const q=(document.getElementById('searchInput').value||'').toLowerCase();const list=products.filter(p=>(filter==='Todos'||p.game===filter)&&(`${p.game} ${p.name}`).toLowerCase().includes(q));document.getElementById('products').innerHTML=list.map(p=>`<article class="product"><div class="product-visual"><span class="product-game">${p.game.toUpperCase()}</span><span class="product-symbol">${p.symbol}</span></div><div class="product-info"><h3>${p.name}</h3><p>${p.desc}</p><div class="price-row"><div><div class="old-price">${money(p.original)}</div><div class="new-price">${money(p.price)}</div></div><button class="add" data-add="${p.id}" aria-label="Adicionar ${p.name}">+</button></div></div></article>`).join('')||'<p>Nenhum produto encontrado.</p>';document.querySelectorAll('[data-add]').forEach(b=>b.addEventListener('click',()=>addCart(+b.dataset.add)));}
function addCart(id){const p=products.find(x=>x.id===id);cart.push(p);document.getElementById('cartCount').textContent=cart.length;toast('Produto adicionado à sacola.');renderCart()}
function renderCart(){document.getElementById('cartItems').innerHTML=cart.length?cart.map((p,i)=>`<div class="cart-line"><span>${p.name}</span><b>${money(p.price)} <button data-remove="${i}" style="background:none;border:0;color:#ed3348;cursor:pointer">×</button></b></div>`).join(''):'Sua sacola está vazia.';document.getElementById('cartTotal').textContent=money(cart.reduce((s,p)=>s+p.price,0));document.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{cart.splice(+b.dataset.remove,1);document.getElementById('cartCount').textContent=cart.length;renderCart()})}
function toast(msg){const t=document.getElementById('toast');t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2600)}
document.getElementById('filters').addEventListener('click',e=>{const b=e.target.closest('[data-filter]');if(!b)return;filter=b.dataset.filter;document.querySelectorAll('.filter').forEach(x=>x.classList.toggle('active',x===b));renderProducts()});document.getElementById('searchInput').addEventListener('input',renderProducts);
document.getElementById('cartOpen').onclick=()=>document.getElementById('cartOverlay').classList.add('open');document.getElementById('loginOpen').onclick=()=>document.getElementById('loginModal').classList.add('open');document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>document.getElementById(b.dataset.close).classList.remove('open'));
document.getElementById('menuToggle').onclick=()=>document.querySelector('nav').classList.toggle('open');document.getElementById('searchToggle').onclick=()=>{document.getElementById('searchBox').scrollIntoView({behavior:'smooth'});document.getElementById('searchInput').focus()};
document.getElementById('checkout').onclick=()=>toast('Checkout será ativado após integração com gateway de pagamento.');

const SUPABASE_URL = 'https://fpmaeetfgajauyzqujip.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_HxFIK5xyMk5VhsRUpRIdgQ_60hkm3wP';
const supabaseClient = window.supabase?.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const authMessage = document.getElementById('authMessage');
const emailLoginForm = document.getElementById('emailLoginForm');
const verifyCodeForm = document.getElementById('verifyCodeForm');
const authEmail = document.getElementById('authEmail');
const authCode = document.getElementById('authCode');
const sendCodeBtn = document.getElementById('sendCodeBtn');
const discordLogin = document.getElementById('discordLogin');
const signOutBtn = document.getElementById('signOutBtn');
let pendingEmail = '';

function setAuthMessage(message, isError=false) {
  authMessage.textContent = message;
  authMessage.style.color = isError ? '#ff8793' : '';
}
function setSignedIn(user) {
  const loginButton = document.getElementById('loginOpen');
  if (user) {
    loginButton.textContent = 'Minha conta';
    signOutBtn.hidden = false;
    setAuthMessage(`Conectado como ${user.email || user.user_metadata?.full_name || 'usuário Discord'}.`);
  } else {
    loginButton.textContent = 'Entrar';
    signOutBtn.hidden = true;
    setAuthMessage('Entre com seu email ou conecte sua conta Discord.');
  }
}
if (!supabaseClient) {
  setAuthMessage('Não foi possível carregar o serviço de autenticação. Atualize a página.', true);
  emailLoginForm.querySelector('button').disabled = true;
  discordLogin.disabled = true;
} else {
  emailLoginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const email = authEmail.value.trim();
    if (!email) return;
    sendCodeBtn.disabled = true;
    sendCodeBtn.textContent = 'ENVIANDO...';
    const { error } = await supabaseClient.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: true, emailRedirectTo: 'https://ketiwex.github.io/fluoStxre/' }
    });
    sendCodeBtn.disabled = false;
    sendCodeBtn.textContent = 'ENVIAR CÓDIGO DE 6 DÍGITOS';
    if (error) {
      setAuthMessage(`Não foi possível enviar o código: ${error.message}`, true);
      return;
    }
    pendingEmail = email;
    emailLoginForm.hidden = true;
    verifyCodeForm.hidden = false;
    setAuthMessage(`Enviamos um código de 6 dígitos para ${email}. Confira também o spam.`);
    authCode.focus();
  });

  verifyCodeForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const token = authCode.value.trim();
    if (!/^\d{6}$/.test(token)) {
      setAuthMessage('Digite o código de 6 dígitos.', true);
      return;
    }
    const { data, error } = await supabaseClient.auth.verifyOtp({
      email: pendingEmail,
      token,
      type: 'email'
    });
    if (error) {
      setAuthMessage(`Código inválido ou expirado: ${error.message}`, true);
      return;
    }
    setSignedIn(data.user);
    verifyCodeForm.hidden = true;
    emailLoginForm.hidden = false;
    authCode.value = '';
    toast('Login realizado com sucesso.');
  });

  document.getElementById('backToEmail').addEventListener('click', () => {
    verifyCodeForm.hidden = true;
    emailLoginForm.hidden = false;
    authCode.value = '';
    setAuthMessage('Confira o email ou informe outro endereço.');
  });

  discordLogin.addEventListener('click', async () => {
    discordLogin.disabled = true;
    const { error } = await supabaseClient.auth.signInWithOAuth({
      provider: 'discord',
      options: { redirectTo: 'https://ketiwex.github.io/fluoStxre/' }
    });
    if (error) {
      setAuthMessage(`Não foi possível iniciar o Discord: ${error.message}`, true);
      discordLogin.disabled = false;
    }
  });

  signOutBtn.addEventListener('click', async () => {
    const { error } = await supabaseClient.auth.signOut();
    if (error) {
      setAuthMessage(`Não foi possível sair: ${error.message}`, true);
      return;
    }
    setSignedIn(null);
    toast('Você saiu da sua conta.');
  });

  supabaseClient.auth.getSession().then(({ data }) => setSignedIn(data.session?.user || null));
  supabaseClient.auth.onAuthStateChange((_event, session) => setSignedIn(session?.user || null));
}
document.querySelectorAll('[data-guide]').forEach(b=>b.onclick=()=>{const el=document.getElementById('guide-'+b.dataset.guide);el.classList.toggle('open');b.textContent=el.classList.contains('open')?'FECHAR TUTORIAL ↑':'VER TUTORIAL ↗'});
document.getElementById('ticket').addEventListener('submit',e=>{e.preventDefault();const id='FLUO-'+Math.random().toString(36).slice(2,8).toUpperCase();document.getElementById('ticketResult').textContent=`Prévia criada: ${id}. Para abrir um ticket real, conecte o backend.`;e.target.reset()});renderProducts();
