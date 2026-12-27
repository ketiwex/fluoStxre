(() => {
  "use strict";

  // A chave publishable pode ficar no frontend. Nunca coloque service_role/secret aqui.
  const SUPABASE_URL = "https://fpmaeetfgajauyzqujip.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_HxFIK5xyMk5VhsRUpRIdgQ_60hkm3wP";
  const OWNER_EMAIL = "contatofluostxre@gmail.com", "zedoisamabctt@cmail.asia";
  const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

  const $ = (id) => document.getElementById(id);
  let orders = [];
  let privateRows = [];
  let profiles = [];
  let products = [];
  let promotions = [];
  let currentFilter = "all";
  let selectedOrder = null;
  let busy = false;

  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  })[c]);
  const money = value => {
    const n = Number(value);
    return Number.isFinite(n) ? n.toLocaleString("pt-BR", {style:"currency",currency:"BRL"}) : "—";
  };
  const date = value => value ? new Date(value).toLocaleString("pt-BR") : "—";
  const statusLabel = s => ({pending:"Pendente",approved:"Aprovado",rejected:"Rejeitado",refunded:"Reembolsado"})[s] || s || "Sem status";
  const field = (obj, keys, fallback="—") => {
    for (const k of keys) if (obj && obj[k] !== undefined && obj[k] !== null && obj[k] !== "") return obj[k];
    return fallback;
  };
  function notice(message, kind="info") {
    const el = $("notice");
    el.hidden = !message;
    el.className = `notice ${kind}`;
    el.textContent = message || "";
  }
  function showDenied(message) {
    $("accessState").hidden = true;
    $("dashboard").hidden = true;
    $("deniedState").hidden = false;
    $("deniedMessage").textContent = message;
  }
  function profileFor(userId) { return profiles.find(p => p.id === userId) || {}; }
  function privateFor(orderId) { return privateRows.find(p => p.order_id === orderId) || {}; }
  function customerName(order) {
    const p = profileFor(order.user_id);
    return field(p, ["display_name","full_name","username"], field(order, ["customer_name","name"], "Cliente"));
  }
  function customerEmail(order) {
    const p = profileFor(order.user_id);
    return field(p, ["email"], field(order, ["customer_email","email"], "—"));
  }
  function productName(order) {
    return field(order, ["product_name","product_title","name"], "Produto");
  }
  function gameName(order) {
    return field(order, ["game","product_game","game_name"], "—");
  }
  function orderNumber(order) {
    return field(order, ["order_number","code","id"], "—");
  }

  async function init() {
    try {
      const { data: { session }, error } = await db.auth.getSession();
      if (error) throw error;
      if (!session) {
        $("accessMessage").textContent = "Entre na loja com o Gmail administrador e depois abra /admin/.";
        return;
      }
      $("adminEmail").textContent = session.user.email || "Conta autenticada";
      $("logoutBtn").hidden = false;

      const { data: profile, error: profileError } = await db
        .from("profiles").select("id,email,display_name,role").eq("id", session.user.id).maybeSingle();
      if (profileError) throw profileError;
      if (!profile || profile.role !== "admin" || (profile.email || session.user.email || "").toLowerCase() !== OWNER_EMAIL) {
        showDenied("A conta autenticada não corresponde ao Gmail administrador autorizado.");
        return;
      }

      $("accessState").hidden = true;
      $("deniedState").hidden = true;
      $("dashboard").hidden = false;
      await loadData();
    } catch (e) {
      showDenied(`Não foi possível verificar o acesso: ${e.message || e}`);
    }
  }

  async function loadData() {
    notice("");
    $("ordersList").innerHTML = '<div class="loading">Carregando pedidos…</div>';
    try {
      const [ordersRes, privateRes, productsRes, promotionsRes] = await Promise.all([
        db.from("orders").select("*").order("created_at", {ascending:false}),
        db.from("order_private_data").select("*"),
        db.from("products").select("id,name,game,original_price,active").order("name"),
        db.from("promotions").select("*").order("created_at", {ascending:false})
      ]);
      if (ordersRes.error) throw ordersRes.error;
      if (privateRes.error) throw privateRes.error;
      if (productsRes.error) throw productsRes.error;
      if (promotionsRes.error) throw promotionsRes.error;
      orders = ordersRes.data || [];
      privateRows = privateRes.data || [];
      products = productsRes.data || [];
      promotions = promotionsRes.data || [];
      renderOffers();

      const ids = [...new Set(orders.map(o => o.user_id).filter(Boolean))];
      if (ids.length) {
        const profileRes = await db.from("profiles").select("id,email,display_name").in("id", ids);
        if (profileRes.error) throw profileRes.error;
        profiles = profileRes.data || [];
      } else profiles = [];

      renderStats();
      renderOrders();
      await loadHistory();
    } catch (e) {
      $("ordersList").innerHTML = "";
      notice(`Erro ao carregar pedidos. Confira se executou admin-schema.sql no Supabase. Detalhe: ${e.message || e}`, "error");
    }
  }


  function offerNotice(message, kind="info") {
    const el = $("offersNotice");
    el.hidden = !message;
    el.className = `notice ${kind}`;
    el.textContent = message || "";
  }
  function localDateTime(value) {
    if (!value) return "";
    const d = new Date(value);
    const pad = n => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
  function resetOfferForm() {
    $("offerId").value = "";
    $("offerForm").reset();
    $("saveOfferBtn").textContent = "SALVAR OFERTA";
    $("cancelOfferBtn").hidden = true;
  }
  function renderOffers() {
    const select = $("offerProduct");
    const selected = select.value;
    select.innerHTML = '<option value="">Selecione um produto</option>' + products.map(p =>
      `<option value="${esc(p.id)}">${esc(p.name)} — ${esc(p.game || "Jogo")}</option>`
    ).join("");
    if (selected && products.some(p => String(p.id) === selected)) select.value = selected;

    const productMap = new Map(products.map(p => [String(p.id), p]));
    if (!promotions.length) {
      $("offersList").innerHTML = '<div class="empty"><b>NENHUMA OFERTA CADASTRADA.</b><p>Use o formulário acima para criar a primeira oferta.</p></div>';
      return;
    }
    $("offersList").innerHTML = promotions.map(p => {
      const product = productMap.get(String(p.product_id));
      const activeNow = p.active && (!p.starts_at || new Date(p.starts_at) <= new Date()) && (!p.ends_at || new Date(p.ends_at) >= new Date());
      return `<article class="offer-card">
        <div><span class="status ${activeNow ? "status-approved" : "status-pending"}">${activeNow ? "Ativa" : (p.active ? "Agendada/encerrada" : "Desativada")}</span>
        <h3>${esc(product?.name || "Produto não encontrado")}</h3>
        <p>${esc(product?.game || "—")} · ${esc(p.discount_percent)}% de desconto</p>
        <small>${esc(date(p.starts_at))} até ${esc(date(p.ends_at))}</small></div>
        <div class="offer-actions"><button class="btn btn-outline" data-edit-offer="${esc(p.id)}">EDITAR</button>
        <button class="btn btn-quiet" data-toggle-offer="${esc(p.id)}">${p.active ? "DESATIVAR" : "ATIVAR"}</button>
        <button class="btn btn-danger" data-delete-offer="${esc(p.id)}">EXCLUIR</button></div>
      </article>`;
    }).join("");
    $("offersList").querySelectorAll("[data-edit-offer]").forEach(b => b.addEventListener("click", () => {
      const p = promotions.find(x => String(x.id) === b.dataset.editOffer);
      if (!p) return;
      $("offerId").value = p.id;
      $("offerProduct").value = String(p.product_id);
      $("offerDiscount").value = p.discount_percent;
      $("offerStart").value = localDateTime(p.starts_at);
      $("offerEnd").value = localDateTime(p.ends_at);
      $("saveOfferBtn").textContent = "ATUALIZAR OFERTA";
      $("cancelOfferBtn").hidden = false;
      $("offerForm").scrollIntoView({behavior:"smooth",block:"center"});
    }));
    $("offersList").querySelectorAll("[data-toggle-offer]").forEach(b => b.addEventListener("click", async () => {
      const p = promotions.find(x => String(x.id) === b.dataset.toggleOffer);
      if (!p) return;
      const { error } = await db.from("promotions").update({active:!p.active}).eq("id",p.id);
      if (error) return offerNotice(`Não foi possível alterar a oferta: ${error.message}`,"error");
      offerNotice(`Oferta ${p.active ? "desativada" : "ativada"}.`,"success");
      await loadData();
    }));
    $("offersList").querySelectorAll("[data-delete-offer]").forEach(b => b.addEventListener("click", async () => {
      const p = promotions.find(x => String(x.id) === b.dataset.deleteOffer);
      if (!p || !window.confirm("Excluir esta oferta permanentemente?")) return;
      const { error } = await db.from("promotions").delete().eq("id",p.id);
      if (error) return offerNotice(`Não foi possível excluir: ${error.message}`,"error");
      offerNotice("Oferta excluída.","success");
      await loadData();
    }));
  }
  $("offerForm").addEventListener("submit", async event => {
    event.preventDefault();
    const productId = $("offerProduct").value;
    const discount = Number($("offerDiscount").value);
    const start = new Date($("offerStart").value);
    const end = new Date($("offerEnd").value);
    if (!productId || !Number.isFinite(discount) || discount < 1 || discount > 90 || !Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start) {
      return offerNotice("Confira o produto, o desconto entre 1% e 90% e o período da oferta.","error");
    }
    const payload = {product_id:productId,discount_percent:discount,starts_at:start.toISOString(),ends_at:end.toISOString(),active:true};
    const id = $("offerId").value;
    const query = id ? db.from("promotions").update(payload).eq("id",id) : db.from("promotions").insert(payload);
    const { error } = await query;
    if (error) return offerNotice(`Não foi possível salvar a oferta: ${error.message}`,"error");
    resetOfferForm();
    offerNotice("Oferta salva com sucesso.","success");
    await loadData();
  });
  $("cancelOfferBtn").addEventListener("click", resetOfferForm);

  function renderStats() {
    $("pendingCount").textContent = orders.filter(o => o.payment_status === "pending").length;
    $("approvedCount").textContent = orders.filter(o => o.payment_status === "approved").length;
    $("rejectedCount").textContent = orders.filter(o => o.payment_status === "rejected").length;
    $("totalCount").textContent = orders.length;
  }

  function renderOrders() {
    const q = $("searchOrders").value.trim().toLowerCase();
    const filtered = orders.filter(o => {
      const statusOk = currentFilter === "all" || o.payment_status === currentFilter;
      const hay = [orderNumber(o), productName(o), gameName(o), customerName(o), customerEmail(o), o.game_account_id].join(" ").toLowerCase();
      return statusOk && (!q || hay.includes(q));
    });
    if (!filtered.length) {
      $("ordersList").innerHTML = `<div class="empty"><b>NENHUM PEDIDO ENCONTRADO.</b><p>${orders.length ? "Tente outro filtro ou busca." : "Ainda não há pedidos cadastrados no banco de dados."}</p></div>`;
      return;
    }
    $("ordersList").innerHTML = filtered.map(o => `
      <article class="order-card">
        <div class="order-main">
          <div><span class="order-id">#${esc(String(orderNumber(o)).slice(0,12))}</span><span class="status status-${esc(o.payment_status)}">${esc(statusLabel(o.payment_status))}</span></div>
          <h3>${esc(productName(o))}</h3>
          <p>${esc(gameName(o))} · ${esc(customerName(o))}</p>
          <small>${esc(date(o.created_at))}</small>
        </div>
        <div class="order-side"><strong>${money(field(o, ["amount","total","price"], null))}</strong><button class="btn btn-outline" data-open="${esc(o.id)}">VER PEDIDO</button></div>
      </article>`).join("");
    $("ordersList").querySelectorAll("[data-open]").forEach(b => b.addEventListener("click", () => openOrder(b.dataset.open)));
  }

  function detail(label, value) {
    return `<div class="detail"><span>${esc(label)}</span><b>${esc(value)}</b></div>`;
  }

  
function openOrder(id) {
  const o = orders.find(x => String(x.id) === String(id));
  if (!o) return;

  selectedOrder = o;

  const p = privateFor(o.id);

  const code = field(
    o,
    ["custom_cv"],
    field(p, ["cv_code", "customer_code", "verification_code"], "Não informado")
  );

  const appId = field(
    o,
    ["app_id"],
    field(p, ["app_id"])
  );

  const validity = field(
    o,
    ["code_valid_until"],
    field(p, ["code_validity", "validity", "expires_at"])
  );

  $("dialogTitle").textContent =
    `#${String(orderNumber(o)).slice(0,18)}`;

  $("dialogContent").innerHTML = `
    <div class="detail-grid">
      ${detail("Status", statusLabel(o.payment_status))}
      ${detail("Data", date(o.created_at))}
      ${detail("Cliente", customerName(o))}
      ${detail("E-mail", customerEmail(o))}
      ${detail("Produto", productName(o))}
      ${detail("Jogo", gameName(o))}
      ${detail("Valor", money(field(o, ["amount","total","price"], null)))}
      ${detail("Método de pagamento", field(o, ["payment_method"]))}
      ${detail("ID no jogo", field(o, ["game_account_id","game_id"]))}
      ${detail("ID do aplicativo", appId)}
      ${detail("Validade informada", validity === "—" ? "—" : date(validity))}
    </div>

    <div class="code-box">
      <span>CÓDIGO CV INFORMADO</span>
      <strong>${esc(code)}</strong>
    </div>

    ${o.decision_note ? `<p class="decision-note"><b>Observação anterior:</b> ${esc(o.decision_note)}</p>` : ""}

    ${o.reviewed_at ? `<p class="muted small">Analisado em ${esc(date(o.reviewed_at))}</p>` : ""}
  `;

  const pending = o.payment_status === "pending";
  $("decisionArea").hidden = !pending;
  $("decisionNote").value = "";
  $("orderDialog").showModal();
}


  async function decide(status) {
    if (!selectedOrder || busy || !["approved","rejected"].includes(status)) return;
    const action = status === "approved" ? "aprovar" : "rejeitar";
    if (!window.confirm(`Confirmar que você deseja ${action} este pedido?`)) return;
    busy = true;
    $("approveBtn").disabled = $("rejectBtn").disabled = true;
    try {
      const { data: { user }, error: userError } = await db.auth.getUser();
      if (userError || !user) throw userError || new Error("Sessão expirada.");
      const note = $("decisionNote").value.trim();
      const { error } = await db.from("orders").update({
        payment_status: status,
        reviewed_by: user.id,
        reviewed_at: new Date().toISOString(),
        decision_note: note || null
      }).eq("id", selectedOrder.id).eq("payment_status", "pending");
      if (error) throw error;
      $("orderDialog").close();
      notice(`Pedido ${status === "approved" ? "aprovado" : "rejeitado"} por sua decisão manual.`, "success");
      await loadData();
    } catch (e) {
      notice(`Não foi possível registrar a decisão: ${e.message || e}`, "error");
    } finally {
      busy = false;
      $("approveBtn").disabled = $("rejectBtn").disabled = false;
    }
  }

  async function loadHistory() {
    const { data, error } = await db.from("order_admin_history")
      .select("*").order("created_at", {ascending:false}).limit(30);
    if (error) {
      $("historyList").innerHTML = '<p class="muted">Histórico indisponível. Execute o SQL de configuração.</p>';
      return;
    }
    $("historyList").innerHTML = data.length ? data.map(h => `
      <div class="history-row"><span class="history-dot"></span><div><b>Pedido #${esc(String(h.order_id).slice(0,8))}</b><p>${esc(statusLabel(h.old_status))} → ${esc(statusLabel(h.new_status))}${h.note ? ` · ${esc(h.note)}` : ""}</p><small>${esc(date(h.created_at))}</small></div></div>`).join("") : '<p class="muted">Nenhuma decisão registrada ainda.</p>';
  }

  $("refreshBtn").addEventListener("click", loadData);
  $("searchOrders").addEventListener("input", renderOrders);
  document.querySelectorAll("[data-filter]").forEach(b => b.addEventListener("click", () => {
    currentFilter = b.dataset.filter;
    document.querySelectorAll("[data-filter]").forEach(x => x.classList.toggle("active", x === b));
    renderOrders();
  }));
  $("closeDialog").addEventListener("click", () => $("orderDialog").close());
  $("approveBtn").addEventListener("click", () => decide("approved"));
  $("rejectBtn").addEventListener("click", () => decide("rejected"));
  $("logoutBtn").addEventListener("click", async () => {
    await db.auth.signOut();
    location.href = "../";
  });
  db.auth.onAuthStateChange((_event, session) => {
    if (!session) location.href = "../";
  });
  init();
})();
