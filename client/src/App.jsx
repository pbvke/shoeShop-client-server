import React, { useEffect, useState } from "react";
import * as api from "./services/api.js";
import { clearUser, loadUser, saveUser } from "./services/storage.js";

const fallbackImage = "/picture.png";
const money = (value) => `${Number(value || 0).toLocaleString("ru-RU")} ₽`;
const roleNames = { client: "Клиент", manager: "Менеджер", admin: "Администратор" };
const statusNames = { new: "Новый", completed: "Завершён", cancelled: "Отменён" };

function App() {
  const [user, setUser] = useState(loadUser);
  const [screen, setScreen] = useState("catalog");
  const [prevScreen, setPrevScreen] = useState("catalog");
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [orders, setOrders] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [login, setLogin] = useState("");
  const [loginError, setLoginError] = useState("");
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("all");
  const [sortBy, setSortBy] = useState("price_asc");
  const [quantity, setQuantity] = useState("1");
  const [fieldError, setFieldError] = useState("");
  const [catalogError, setCatalogError] = useState("");
  const [ordersError, setOrdersError] = useState("");
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [busyOrderId, setBusyOrderId] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [notice, setNotice] = useState(null);

  const isStaff = user?.role === "manager" || user?.role === "admin";
  const isAdmin = user?.role === "admin";

  useEffect(() => {
    let active = true;
    api.getCategories()
      .then((items) => { if (active) setCategories(items); })
      .catch((error) => { if (active) setCatalogError(error.message); })
      .finally(() => { if (active) setCategoriesLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setCatalogLoading(true);
      setCatalogError("");
      try {
        const items = await api.getProducts({ search, categoryId: user ? categoryId : "all", sort: user ? sortBy : "" });
        if (active) setProducts(items);
      } catch (error) {
        if (active) setCatalogError(error.message);
      } finally {
        if (active) setCatalogLoading(false);
      }
    }, 200);
    return () => { active = false; clearTimeout(timer); };
  }, [search, categoryId, sortBy, user?.id, refreshKey]);

  useEffect(() => {
    if (screen !== "orders" || !user) return undefined;
    let active = true;
    setOrdersLoading(true);
    setOrdersError("");
    api.getOrders(user.id)
      .then((items) => { if (active) setOrders(items); })
      .catch((error) => { if (active) setOrdersError(error.message); })
      .finally(() => { if (active) setOrdersLoading(false); });
    return () => { active = false; };
  }, [screen, user?.id]);

  useEffect(() => {
    const titles = { catalog: "Каталог обуви", login: "Авторизация", detail: "Карточка товара", orders: "Заказы" };
    document.title = `Шаг вперёд — ${titles[screen]}`;
  }, [screen]);

  function navigate(next) {
    setPrevScreen(screen);
    setScreen(next);
  }

  function goBack() {
    setScreen(prevScreen === screen ? "catalog" : prevScreen);
  }

  function showNotice(type, title, message) {
    setNotice({ type, title, message });
  }

  async function openProduct(productId) {
    setSelectedProduct(null);
    setFieldError("");
    setQuantity("1");
    navigate("detail");
    setDetailLoading(true);
    try {
      setSelectedProduct(await api.getProduct(productId));
    } catch (error) {
      setFieldError(error.message);
    } finally {
      setDetailLoading(false);
    }
  }

  async function loginUser(event) {
    event.preventDefault();
    setLoginError("");
    setLoginLoading(true);
    try {
      const result = await api.login(login.trim());
      const currentUser = { id: result.id, login: result.login, fullName: result.fullName, role: result.role };
      saveUser(currentUser);
      setUser(currentUser);
      setLogin("");
      setScreen("catalog");
      showNotice("info", "Вход выполнен", `Добро пожаловать, ${currentUser.fullName}.`);
    } catch (error) {
      setLoginError(error.message);
    } finally {
      setLoginLoading(false);
    }
  }

  function logout() {
    clearUser();
    setUser(null);
    setSearch("");
    setCategoryId("all");
    setSortBy("price_asc");
    setOrders([]);
    setScreen("catalog");
  }

  async function submitOrder(event) {
    event.preventDefault();
    setFieldError("");
    const count = Number(quantity);
    if (!Number.isInteger(count) || count < 1 || count > Number(selectedProduct?.stock)) {
      setFieldError(`Введите целое число от 1 до ${selectedProduct?.stock ?? 0}.`);
      return;
    }
    setSubmitting(true);
    try {
      const order = await api.createOrder(user.id, selectedProduct.id, count);
      const refreshedProduct = await api.getProduct(selectedProduct.id);
      setSelectedProduct(refreshedProduct);
      setQuantity("1");
      setRefreshKey((value) => value + 1);
      showNotice("info", "Заказ оформлен", `Заказ №${order.id} сохранён.`);
    } catch (error) {
      setFieldError(error.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function updateOrder(order, status) {
    setBusyOrderId(order.id);
    setOrdersError("");
    try {
      const updated = await api.updateOrder(user.id, order.id, status);
      setOrders((items) => items.map((item) => item.id === updated.id ? updated : item));
      if (status === "cancelled") setRefreshKey((value) => value + 1);
    } catch (error) {
      setOrdersError(error.message);
    } finally {
      setBusyOrderId(null);
    }
  }

  async function deleteOrder(order) {
    setBusyOrderId(order.id);
    setOrdersError("");
    try {
      await api.deleteOrder(user.id, order.id);
      setOrders((items) => items.filter((item) => item.id !== order.id));
      setRefreshKey((value) => value + 1);
    } catch (error) {
      setOrdersError(error.message);
    } finally {
      setBusyOrderId(null);
    }
  }

  const stockLabel = (stock) => Number(stock) > 5 ? "много" : "мало";
  const productCategory = (product) => product.category?.name || product.Category?.name || "Без категории";

  return (
    <div>
      <header className="app-header">
        <button className="brand" onClick={() => setScreen("catalog")}>
          <img src="/logo.png" alt="" />
          <span><strong className="brand-title">Шаг вперёд</strong><small className="brand-subtitle">Система оформления заказов</small></span>
        </button>
        <div className="header-actions">
          {user && <button className="btn" onClick={() => navigate("orders")}>Заказы</button>}
          {user ? <><div className="user-badge"><strong className="user-fio">{user.fullName}</strong><small className="user-role">{roleNames[user.role] || user.role}</small></div><button className="btn" onClick={logout}>Выйти</button></> : <button className="btn btn-primary" onClick={() => navigate("login")}>Войти</button>}
        </div>
      </header>

      <main className="container">
        {notice && <div className={`notice notice-${notice.type}`}><div><strong>{notice.title}: </strong>{notice.message}</div><button className="btn" onClick={() => setNotice(null)}>Закрыть</button></div>}

        {screen === "login" && <section className="panel login-box">
          <div className="page-bar"><h1>Авторизация</h1><button className="btn" onClick={goBack}>← Назад</button></div>
          <form onSubmit={loginUser}>
            <label htmlFor="login"><strong>Логин пользователя</strong></label>
            <input id="login" className="input" autoFocus value={login} onChange={(event) => { setLogin(event.target.value); setLoginError(""); }} placeholder="client1, manager1 или admin1" />
            <p className="field-hint">Пароль не требуется.</p>
            {loginError && <div className="field-error">{loginError}</div>}
            <button className="btn btn-primary full-width" disabled={loginLoading}>{loginLoading ? "Загрузка..." : "Войти"}</button>
          </form>
        </section>}

        {screen === "catalog" && <>
          <div className="page-bar"><h1>Каталог обуви</h1></div>
          {user && <div className="filters-bar">
            <input className="input" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Поиск по названию и описанию..." />
            <select className="select" value={categoryId} onChange={(event) => setCategoryId(event.target.value)}><option value="all">Все категории</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select>
            <select className="select" value={sortBy} onChange={(event) => setSortBy(event.target.value)}><option value="price_asc">Цена: по возрастанию</option><option value="price_desc">Цена: по убыванию</option></select>
          </div>}
          {catalogLoading && <p>Загрузка...</p>}
          {catalogError && <div className="field-error">{catalogError}</div>}
          {!catalogLoading && !catalogError && <div className="catalog-list">
            {products.map((product) => {
              const lowStock = Number(product.stock) <= 3;
              const title = product.manufacturerName ? `${product.manufacturerName} | ${product.name}` : product.name;
              return <button key={product.id} className={`product-card ${lowStock ? "low-stock" : ""}`} onClick={() => openProduct(product.id)}>
                <img className="product-thumb" src={product.image || fallbackImage} alt={product.name} onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = fallbackImage; }} />
                <span><strong className="product-title">{title}</strong><span className="product-meta"><span>Категория: {productCategory(product)}</span><span className={lowStock ? "stock-low" : ""}>Количество: {stockLabel(product.stock)} (всего {product.stock})</span><span>{product.composition || product.description}</span></span></span>
                <span className="product-price-col">{Number(product.discountPercent) > 0 && <><span className="price-old">{money(product.price)}</span><span className="discount-badge">Скидка −{product.discountPercent}%</span></>}<strong className="price-current">{money(product.finalPrice)}</strong></span>
              </button>;
            })}
            {!products.length && <div className="panel">Ничего не найдено.</div>}
          </div>}
        </>}

        {screen === "detail" && <section className="panel">
          <div className="page-bar"><h1>Карточка товара</h1><button className="btn" onClick={goBack}>← Назад</button></div>
          {detailLoading && <p>Загрузка...</p>}
          {!detailLoading && !selectedProduct && fieldError && <div className="field-error">{fieldError}</div>}
          {!detailLoading && selectedProduct && <div className="detail-grid">
            <img className="detail-image" src={selectedProduct.image || fallbackImage} alt={selectedProduct.name} onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = fallbackImage; }} />
            <div><h2>{selectedProduct.name}</h2><p>{selectedProduct.description}</p><p><strong>Производитель:</strong> {selectedProduct.manufacturerName || selectedProduct.name}</p><p><strong>Состав:</strong> {selectedProduct.composition || selectedProduct.description}</p><p><strong>Категория:</strong> {productCategory(selectedProduct)}</p><p><strong>Остаток:</strong> {stockLabel(selectedProduct.stock)} (всего {selectedProduct.stock})</p><p><strong>Цена:</strong> {Number(selectedProduct.discountPercent) > 0 && <span className="price-old">{money(selectedProduct.price)} </span>}{money(selectedProduct.finalPrice)}{Number(selectedProduct.discountPercent) > 0 && ` (−${selectedProduct.discountPercent}%)`}</p>
              {user && <form onSubmit={submitOrder}>
                <label htmlFor="quantity"><strong>Количество</strong></label><input id="quantity" className="input quantity-input" type="number" min="1" max={selectedProduct.stock} step="1" value={quantity} onChange={(event) => { setQuantity(event.target.value); setFieldError(""); }} />
                {fieldError && <div className="field-error">{fieldError}</div>}
                <button className="btn btn-primary detail-submit" disabled={submitting || Number(selectedProduct.stock) < 1}>{submitting ? "Загрузка..." : "Оформить заказ"}</button>
              </form>}
            </div>
          </div>}
        </section>}

        {screen === "orders" && user && <section className="panel">
          <div className="page-bar"><h1>Заказы ({roleNames[user.role] || user.role})</h1><button className="btn" onClick={goBack}>← Назад</button></div>
          {ordersLoading && <p>Загрузка...</p>}
          {ordersError && <div className="field-error">{ordersError}</div>}
          {!ordersLoading && !ordersError && orders.length === 0 && <p>Заказов пока нет.</p>}
          {!ordersLoading && orders.map((order) => <article className="order-card" key={order.id}>
            <div className="order-heading"><div><strong>Заказ №{order.id}</strong><span>Дата: {new Date(order.createdAt).toLocaleString("ru-RU")}</span><span>Клиент: {order.user?.fullName || "—"}</span></div><div className="order-actions">
              <span className={`order-status status-${order.status}`}>{statusNames[order.status] || order.status}</span>
              {order.status !== "cancelled" && <button className="btn" disabled={busyOrderId === order.id} onClick={() => updateOrder(order, "cancelled")}>Отменить</button>}
              {isStaff && order.status === "new" && <button className="btn" disabled={busyOrderId === order.id} onClick={() => updateOrder(order, "completed")}>Завершить</button>}
              {isAdmin && <button className="btn btn-danger" disabled={busyOrderId === order.id} onClick={() => deleteOrder(order)}>Удалить</button>}
            </div></div>
            <div className="order-details"><span>Товар: {order.product?.name || "—"}</span><span>Количество: {order.quantity}</span><strong>Итого: {money(order.totalPrice)}</strong></div>
          </article>)}
        </section>}
      </main>
    </div>
  );
}

export default App;
