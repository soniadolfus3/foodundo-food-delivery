import { useEffect, useMemo, useRef, useState } from "react";
import { onAuthStateChanged, signInWithPopup, signOut } from "firebase/auth";
import {
  addDoc,
  collection,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
} from "firebase/firestore";
import {
  discoveryItems,
  locationOptions,
  orderStages,
  quickFilters,
  restaurants,
} from "./data/restaurants";
import { auth, db, googleProvider, hasFirebaseConfig } from "./lib/firebase";
import { beginCheckout, isStripeConfigured } from "./lib/stripe";

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

const fallbackUser = {
  uid: "guest-demo",
  displayName: "Guest User",
  email: "guest@quickbite.demo",
};

const navActions = [
  { id: "corporate", label: "Corporate" },
  { id: "search", label: "Search" },
  { id: "offers", label: "Offers" },
  { id: "help", label: "Help" },
];

function App() {
  const [activePage, setActivePage] = useState("home");
  const [selectedRestaurantId, setSelectedRestaurantId] = useState(restaurants[0].id);
  const [activeFilter, setActiveFilter] = useState("Fast delivery");
  const [restaurantSearch, setRestaurantSearch] = useState("");
  const [dishSearch, setDishSearch] = useState("");
  const [locationIndex, setLocationIndex] = useState(0);
  const [cart, setCart] = useState([]);
  const [user, setUser] = useState(hasFirebaseConfig ? null : fallbackUser);
  const [orders, setOrders] = useState([]);
  const [checkoutState, setCheckoutState] = useState({ loading: false, error: "" });
  const [cartNotice, setCartNotice] = useState("");
  const [topBanner, setTopBanner] = useState("");
  const [previewItem, setPreviewItem] = useState(null);

  const searchInputRef = useRef(null);
  const offersRef = useRef(null);
  const restaurantsRef = useRef(null);
  const menuRef = useRef(null);
  const helpRef = useRef(null);

  const activeLocation = locationOptions[locationIndex];

  const visibleRestaurants = useMemo(() => {
    const queryText = restaurantSearch.trim().toLowerCase();

    return restaurants.filter((restaurant) => {
      const matchesFilter =
        !activeFilter ||
        restaurant.tags.includes(activeFilter) ||
        restaurant.category.toLowerCase() === activeFilter.toLowerCase();

      const matchesSearch =
        !queryText ||
        restaurant.name.toLowerCase().includes(queryText) ||
        restaurant.category.toLowerCase().includes(queryText) ||
        restaurant.description.toLowerCase().includes(queryText) ||
        restaurant.menu.some(
          (item) =>
            item.name.toLowerCase().includes(queryText) ||
            item.description.toLowerCase().includes(queryText),
        );

      return matchesFilter && matchesSearch;
    });
  }, [activeFilter, restaurantSearch]);

  useEffect(() => {
    if (!visibleRestaurants.length) {
      return;
    }

    const exists = visibleRestaurants.some((restaurant) => restaurant.id === selectedRestaurantId);

    if (!exists) {
      setSelectedRestaurantId(visibleRestaurants[0].id);
    }
  }, [selectedRestaurantId, visibleRestaurants]);

  const selectedRestaurant = useMemo(() => {
    return (
      visibleRestaurants.find((restaurant) => restaurant.id === selectedRestaurantId) ||
      restaurants.find((restaurant) => restaurant.id === selectedRestaurantId) ||
      restaurants[0]
    );
  }, [selectedRestaurantId, visibleRestaurants]);

  const visibleMenu = useMemo(() => {
    const queryText = dishSearch.trim().toLowerCase();

    return selectedRestaurant.menu.filter((item) => {
      if (!queryText) {
        return true;
      }

      return (
        item.name.toLowerCase().includes(queryText) ||
        item.description.toLowerCase().includes(queryText) ||
        item.badge.toLowerCase().includes(queryText) ||
        item.type.toLowerCase().includes(queryText)
      );
    });
  }, [dishSearch, selectedRestaurant.menu]);

  const cartCount = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.quantity, 0);
  }, [cart]);

  const cartQuantities = useMemo(() => {
    return cart.reduce((map, item) => {
      map[item.id] = item.quantity;
      return map;
    }, {});
  }, [cart]);

  const cartRestaurantName = cart[0]?.restaurantName || "";

  const totals = useMemo(() => {
    const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const deliveryFee = cart.length ? selectedRestaurant.fee : 0;
    const serviceFee = subtotal * 0.08;
    const total = subtotal + deliveryFee + serviceFee;

    return { subtotal, deliveryFee, serviceFee, total };
  }, [cart, selectedRestaurant.fee]);

  useEffect(() => {
    if (!hasFirebaseConfig || !auth) {
      return undefined;
    }

    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
    });

    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!user) {
      setOrders([]);
      return undefined;
    }

    if (!hasFirebaseConfig || !db || user.uid === fallbackUser.uid) {
      return undefined;
    }

    const ordersQuery = query(
      collection(db, "orders"),
      where("userId", "==", user.uid),
      orderBy("createdAt", "desc"),
    );

    const unsubscribe = onSnapshot(ordersQuery, (snapshot) => {
      setOrders(
        snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })),
      );
    });

    return unsubscribe;
  }, [user]);

  useEffect(() => {
    if (user?.uid !== fallbackUser.uid) {
      return undefined;
    }

    if (!orders.length || orders[0].stage === orderStages.length - 1) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      setOrders((currentOrders) =>
        currentOrders.map((order, index) =>
          index === 0 && order.stage < orderStages.length - 1
            ? { ...order, stage: order.stage + 1 }
            : order,
        ),
      );
    }, 3500);

    return () => window.clearTimeout(timer);
  }, [orders, user]);

  const addToCart = (menuItem) => {
    setCart((currentCart) => {
      if (currentCart.length && currentCart[0].restaurantId !== selectedRestaurant.id) {
        setCartNotice(
          `Cart switched to ${selectedRestaurant.name} because each order stays with one restaurant.`,
        );

        return [
          {
            ...menuItem,
            restaurantId: selectedRestaurant.id,
            restaurantName: selectedRestaurant.name,
            quantity: 1,
          },
        ];
      }

      const existingItem = currentCart.find((item) => item.id === menuItem.id);

      if (existingItem) {
        setCartNotice("");
        return currentCart.map((item) =>
          item.id === menuItem.id ? { ...item, quantity: item.quantity + 1 } : item,
        );
      }

      setCartNotice("");
      return [
        ...currentCart,
        {
          ...menuItem,
          restaurantId: selectedRestaurant.id,
          restaurantName: selectedRestaurant.name,
          quantity: 1,
        },
      ];
    });
  };

  const updateQuantity = (itemId, delta) => {
    setCartNotice("");
    setCart((currentCart) =>
      currentCart
        .map((item) =>
          item.id === itemId ? { ...item, quantity: Math.max(item.quantity + delta, 0) } : item,
        )
        .filter((item) => item.quantity > 0),
    );
  };

  const handleSignIn = async () => {
    if (!hasFirebaseConfig || !auth) {
      setUser(fallbackUser);
      setTopBanner("Demo sign-in is active. Add Firebase credentials to enable live auth.");
      return;
    }

    try {
      await signInWithPopup(auth, googleProvider);
      setTopBanner("Signed in. Your live orders and checkout are ready.");
    } catch (error) {
      setCheckoutState((current) => ({
        ...current,
        error: error.message || "Could not sign in with Google.",
      }));
    }
  };

  const handleSignOut = async () => {
    if (!hasFirebaseConfig || !auth) {
      setUser(null);
      setOrders([]);
      setTopBanner("Signed out of demo mode.");
      return;
    }

    await signOut(auth);
  };

  const placeDemoOrder = async () => {
    const newOrder = {
      id: `demo-${Date.now()}`,
      restaurantName: selectedRestaurant.name,
      items: cart,
      total: totals.total,
      stage: 0,
      paymentMode: isStripeConfigured ? "stripe-ready" : "demo-mode",
      createdAt: new Date().toISOString(),
    };

    setOrders((currentOrders) => [newOrder, ...currentOrders]);
    setCart([]);
    setCheckoutState({ loading: false, error: "" });
    setTopBanner("Order placed. Track it live below.");
  };

  const handleCheckout = async () => {
    if (!cart.length) {
      return;
    }

    if (!user) {
      setCheckoutState({ loading: false, error: "Sign in before placing an order." });
      return;
    }

    setCheckoutState({ loading: true, error: "" });

    const orderPayload = {
      userId: user.uid,
      userName: user.displayName || "Guest",
      restaurantId: selectedRestaurant.id,
      restaurantName: selectedRestaurant.name,
      items: cart,
      subtotal: totals.subtotal,
      deliveryFee: totals.deliveryFee,
      serviceFee: totals.serviceFee,
      total: totals.total,
      stage: 0,
      status: "processing",
      paymentMode: isStripeConfigured ? "stripe" : "demo",
      createdAt: serverTimestamp(),
    };

    try {
      if (hasFirebaseConfig && db && user.uid !== fallbackUser.uid) {
        await addDoc(collection(db, "orders"), orderPayload);
      } else {
        await placeDemoOrder();
        return;
      }

      if (isStripeConfigured) {
        const checkoutResult = await beginCheckout({
          lineItems: cart.map((item) => ({
            name: item.name,
            amount: Math.round(item.price * 100),
            quantity: item.quantity,
          })),
          metadata: {
            restaurantName: selectedRestaurant.name,
            userId: user.uid,
          },
        });

        if (!checkoutResult.ok) {
          setCheckoutState({ loading: false, error: checkoutResult.message });
          return;
        }
      }

      setCart([]);
      setCheckoutState({ loading: false, error: "" });
      setTopBanner("Order created successfully.");
    } catch (error) {
      setCheckoutState({
        loading: false,
        error: error.message || "There was a problem placing your order.",
      });
    }
  };

  const handleNavAction = (actionId) => {
    if (actionId === "corporate") {
      setTopBanner("Corporate ordering is available for team lunches and office drops.");
      return;
    }

    if (actionId === "search") {
      searchInputRef.current?.focus();
      return;
    }

    if (actionId === "offers") {
      offersRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }

    if (actionId === "help") {
      helpRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleGetApp = () => {
    setTopBanner("Get the app on iOS and Android. Demo link sheet coming next.");
  };

  const handleLocationChange = () => {
    setLocationIndex((currentIndex) => (currentIndex + 1) % locationOptions.length);
    setTopBanner("Delivery area updated.");
  };

  const handleFilterClick = (filter) => {
    setActiveFilter(filter);
    restaurantsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleDiscoveryClick = (label) => {
    const matchedFilter = quickFilters.find((filter) =>
      filter.toLowerCase().includes(label.toLowerCase()),
    );

    if (matchedFilter) {
      setActiveFilter(matchedFilter);
    }

    setRestaurantSearch(label);
    restaurantsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const noRestaurantsFound = !visibleRestaurants.length;

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 md:px-6">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="flex items-center gap-3"
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-lg bg-brand-500 text-xl font-black text-white">
              F
            </div>
            <div className="text-left">
              <p className="text-2xl font-bold text-ink">Foodundo</p>
              <p className="text-sm text-slate-500">{activeLocation.label}</p>
            </div>
          </button>

          <nav className="hidden items-center gap-8 text-lg font-semibold text-ink lg:flex">
            <button
              type="button"
              onClick={() => setActivePage("home")}
              className={`transition ${activePage === "home" ? "text-brand-600" : "hover:text-brand-600"}`}
            >
              Restaurants
            </button>
            {navActions.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavAction(item.id)}
                className="transition hover:text-brand-600"
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setActivePage("cart")}
              className={`rounded-lg px-5 py-3 text-sm font-semibold transition ${
                activePage === "cart"
                  ? "bg-brand-500 text-white"
                  : "border border-slate-300 bg-white text-ink hover:border-brand-200 hover:text-brand-600"
              }`}
            >
              Cart {cartCount ? `(${cartCount})` : ""}
            </button>
            <button
              type="button"
              onClick={handleGetApp}
              className="rounded-lg border border-brand-500 px-5 py-3 text-sm font-semibold text-brand-600 transition hover:bg-brand-50"
            >
              Get the App
            </button>
            {user ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="rounded-lg bg-black px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-900"
              >
                {user.displayName || "Account"}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                className="rounded-lg bg-black px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-900"
              >
                Sign in
              </button>
            )}
          </div>
        </div>
      </header>

      {activePage === "home" ? (
        <>
      <section className="bg-brand-500">
        <div className="mx-auto flex w-full max-w-7xl flex-col items-center gap-8 px-4 py-12 text-white md:px-6 lg:py-16">
          <div className="max-w-3xl text-center">
            <h1 className="text-4xl font-bold sm:text-5xl">
              Order food from top restaurants near you.
            </h1>
            <p className="mt-4 text-base text-white/85 sm:text-lg">
              Fast delivery, real-time tracking, and restaurant picks that feel made for tonight.
            </p>
          </div>

          <div className="grid w-full max-w-5xl gap-4 lg:grid-cols-[0.85fr_1.15fr]">
            <button
              type="button"
              onClick={handleLocationChange}
              className="flex items-center gap-3 rounded-lg bg-white px-5 py-4 text-ink shadow-panel"
            >
              <span className="text-brand-500">O</span>
              <div className="min-w-0 flex-1 text-left">
                <p className="truncate text-base font-semibold">{activeLocation.label}</p>
                <p className="truncate text-sm text-slate-500">{activeLocation.detail}</p>
              </div>
            </button>
            <label className="flex items-center gap-3 rounded-lg bg-white px-5 py-4 text-slate-500 shadow-panel">
              <span className="text-slate-400">S</span>
              <input
                ref={searchInputRef}
                type="text"
                value={restaurantSearch}
                onChange={(event) => setRestaurantSearch(event.target.value)}
                placeholder="Search for restaurant, item or more"
                className="w-full border-0 bg-transparent text-base text-ink outline-none placeholder:text-slate-500"
              />
            </label>
          </div>
        </div>
      </section>

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6">
        {topBanner ? (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-brand-100 bg-brand-50 px-4 py-3 text-sm text-brand-700">
            <span>{topBanner}</span>
            <button type="button" onClick={() => setTopBanner("")} className="font-semibold">
              Close
            </button>
          </div>
        ) : null}

        <section ref={offersRef} className="rounded-lg bg-white px-5 py-5 shadow-panel">
          <div className="flex flex-wrap gap-3">
            {quickFilters.map((filter) => (
              <button
                key={filter}
                type="button"
                onClick={() => handleFilterClick(filter)}
                className={`rounded-full px-4 py-2.5 text-sm font-semibold transition ${
                  activeFilter === filter
                    ? "bg-brand-500 text-white"
                    : "border border-slate-200 bg-white text-slate-700 hover:border-brand-200 hover:text-brand-600"
                }`}
              >
                {filter}
              </button>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <SectionHeader
            title="What's on your mind?"
            subtitle="Tap a category to update restaurants and menu results."
          />
          <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {discoveryItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleDiscoveryClick(item.label)}
                className="rounded-lg bg-white p-4 text-center shadow-panel transition hover:-translate-y-0.5 hover:shadow-xl"
              >
                <img
                  src={item.image}
                  alt={item.label}
                  className="mx-auto mb-3 h-20 w-20 rounded-full object-cover"
                />
                <p className="text-sm font-semibold text-ink">{item.label}</p>
              </button>
            ))}
          </div>
        </section>

        <div className="grid gap-6">
          <main className="space-y-6">
            <section ref={restaurantsRef} className="space-y-4">
              <SectionHeader
                title="Top restaurant chains"
                subtitle={
                  noRestaurantsFound
                    ? "No restaurants match that search yet."
                    : "Pick a restaurant to browse dishes and start ordering."
                }
              />

              {noRestaurantsFound ? (
                <div className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-500">
                  Try another search or tap a different category above.
                </div>
              ) : (
                <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                  {visibleRestaurants.map((restaurant) => {
                    const isActive = restaurant.id === selectedRestaurant.id;

                    return (
                      <article
                        key={restaurant.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          setSelectedRestaurantId(restaurant.id);
                          menuRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                        }}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            setSelectedRestaurantId(restaurant.id);
                            menuRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                          }
                        }}
                        className={`flex h-full cursor-pointer flex-col overflow-hidden rounded-lg bg-white text-left ring-1 ring-slate-200 transition hover:-translate-y-0.5 hover:ring-brand-200 hover:shadow-panel focus:outline-none focus:ring-2 focus:ring-brand-500 ${
                          isActive ? "shadow-panel" : ""
                        }`}
                      >
                        <div className="relative h-48 shrink-0">
                          <img
                            src={restaurant.image}
                            alt={restaurant.name}
                            className="h-full w-full object-cover"
                          />
                          <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/80 to-transparent" />
                          <div className="absolute bottom-3 left-3 rounded-md bg-white/95 px-3 py-1 text-sm font-bold text-brand-600">
                            {restaurant.offer}
                          </div>
                        </div>
                        <div className="flex flex-1 flex-col justify-between gap-4 p-4">
                          <div className="min-h-[88px]">
                            <p className="text-sm leading-8 text-slate-500">
                              {restaurant.category} | {restaurant.description}
                            </p>
                          </div>
                          <div className="flex items-center justify-between gap-3 text-sm">
                            <span className="font-medium text-slate-500">
                              {currency.format(restaurant.fee)} delivery
                            </span>
                            <span className="whitespace-nowrap rounded-full bg-brand-50 px-4 py-2 font-semibold text-brand-600">
                              Browse menu
                            </span>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            <section ref={menuRef} className="space-y-4">
              <SectionHeader
                title={selectedRestaurant.name}
                subtitle={`${selectedRestaurant.category} | ${selectedRestaurant.eta} | ${currency.format(selectedRestaurant.fee)} delivery`}
              />

              <div className="rounded-lg bg-white p-5 shadow-panel">
                <div className="mb-5 grid gap-4 rounded-2xl bg-slate-50 p-4 md:grid-cols-[180px_1fr]">
                  <img
                    src={selectedRestaurant.image}
                    alt={selectedRestaurant.name}
                    className="h-40 w-full rounded-xl object-cover"
                  />
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-brand-500 px-3 py-1 text-xs font-semibold text-white">
                        {selectedRestaurant.offer}
                      </span>
                      <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-600 ring-1 ring-slate-200">
                        {selectedRestaurant.priceRange}
                      </span>
                    </div>
                    <p className="text-sm leading-6 text-slate-600">
                      {selectedRestaurant.description}
                    </p>
                    <div className="flex flex-wrap gap-2 text-xs text-slate-500">
                      {selectedRestaurant.tags.map((tag) => (
                        <Badge key={tag} text={tag} subtle />
                      ))}
                    </div>
                  </div>
                </div>

                <label className="mx-auto mb-5 flex max-w-2xl items-center gap-3 rounded-lg bg-slate-100 px-5 py-4">
                  <span className="text-slate-400">S</span>
                  <input
                    type="text"
                    value={dishSearch}
                    onChange={(event) => setDishSearch(event.target.value)}
                    placeholder="Search for dishes"
                    className="w-full border-0 bg-transparent text-base font-medium text-ink outline-none placeholder:text-slate-500"
                  />
                </label>
                <div className="mb-6 flex flex-wrap gap-3">
                  <Badge text="Veg" subtle />
                  <Badge text="Non-Veg" subtle />
                  <Badge text="Bestseller" subtle />
                </div>

                <div className="space-y-5">
                  {visibleMenu.length ? (
                    visibleMenu.map((menuItem) => (
                      <article
                        key={menuItem.id}
                        className="border-b border-slate-200 pb-5 last:border-b-0 last:pb-0"
                      >
                        <div className="grid gap-4 sm:grid-cols-[1fr_148px]">
                          <div className="max-w-xl space-y-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-semibold uppercase tracking-wide text-brand-600">
                                {menuItem.badge}
                              </span>
                              <span
                                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                                  menuItem.type === "Veg"
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-rose-50 text-rose-700"
                                }`}
                              >
                                {menuItem.type}
                              </span>
                              {cartQuantities[menuItem.id] ? (
                                <span className="rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-semibold text-brand-600">
                                  In cart: {cartQuantities[menuItem.id]}
                                </span>
                              ) : null}
                            </div>
                            <h3 className="text-2xl font-bold leading-tight text-ink">{menuItem.name}</h3>
                            <p className="text-lg font-semibold text-ink">
                              {currency.format(menuItem.price)}
                            </p>
                            <p className="text-sm leading-6 text-slate-500">{menuItem.description}</p>
                          </div>
                          <div className="flex flex-col items-end gap-3">
                            <button
                              type="button"
                              onClick={() => setPreviewItem(menuItem)}
                              className="self-end"
                            >
                              <img
                                src={menuItem.image}
                                alt={menuItem.name}
                                className="h-36 w-36 rounded-xl object-cover shadow-panel"
                              />
                            </button>
                            <button
                              type="button"
                              onClick={() => addToCart(menuItem)}
                              className="w-36 rounded-lg border border-slate-300 bg-white px-8 py-3 text-base font-bold text-success-600 shadow-sm transition hover:border-success-200 hover:bg-success-50"
                            >
                              {cartQuantities[menuItem.id] ? "ADD MORE" : "ADD"}
                            </button>
                          </div>
                        </div>
                      </article>
                    ))
                  ) : (
                    <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-5 text-sm text-slate-500">
                      No dishes match that search. Try another keyword.
                    </div>
                  )}
                </div>
              </div>
            </section>

            <section className="rounded-lg bg-white p-5 shadow-panel">
              <SectionHeader
                title="Live order tracking"
                subtitle="Watch your order move from kitchen to doorstep."
              />

              <div className="mt-4 grid gap-4">
                {orders.length ? (
                  orders.map((order) => <TrackedOrder key={order.id} order={order} />)
                ) : (
                  <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-5 text-sm text-slate-500">
                    No active orders yet. Place one from the cart to see updates here.
                  </div>
                )}
              </div>
            </section>
            {cartCount ? (
              <div className="sticky bottom-4 z-20 flex justify-end">
                <button
                  type="button"
                  onClick={() => setActivePage("cart")}
                  className="rounded-full bg-brand-500 px-6 py-4 text-sm font-semibold text-white shadow-panel transition hover:bg-brand-600"
                >
                  View Cart ({cartCount}) - {currency.format(totals.total)}
                </button>
              </div>
            ) : null}
          </main>

          {false ? (
          <aside className="space-y-4 xl:sticky xl:top-6 xl:self-start">
            <section className="rounded-lg border border-orange-100 bg-white p-5 shadow-panel">
              <div className="flex items-start justify-between gap-4">
                <SectionHeader
                  title="Cart"
                  subtitle="Review your items before checkout."
                />
                <span className="rounded-lg bg-brand-50 px-3 py-1 text-sm font-semibold text-brand-600">
                  {cartCount} items
                </span>
              </div>

              {cartRestaurantName ? (
                <div className="mt-4 rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Ready to order
                  </p>
                  <p className="mt-1 text-lg font-bold text-ink">{cartRestaurantName}</p>
                  <p className="text-sm text-slate-500">
                    Checkout stays here so the cart works like the real order summary.
                  </p>
                </div>
              ) : null}

              <div className="mt-4 space-y-4">
                {cart.length ? (
                  cart.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-lg border border-orange-100 bg-canvas p-4"
                    >
                      <div className="flex gap-3">
                        <img
                          src={item.image}
                          alt={item.name}
                          className="h-16 w-16 rounded-lg object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="font-medium text-ink">{item.name}</p>
                              <p className="text-sm text-slate-500">{item.restaurantName}</p>
                            </div>
                            <p className="text-sm font-semibold text-ink">
                              {currency.format(item.price * item.quantity)}
                            </p>
                          </div>
                          <div className="mt-3 flex items-center justify-between">
                            <div className="inline-flex items-center rounded-lg border border-orange-100 bg-white">
                              <QuantityButton label="Decrease" onClick={() => updateQuantity(item.id, -1)}>
                                -
                              </QuantityButton>
                              <span className="min-w-10 px-3 py-2 text-center text-sm text-ink">
                                {item.quantity}
                              </span>
                              <QuantityButton label="Increase" onClick={() => updateQuantity(item.id, 1)}>
                                +
                              </QuantityButton>
                            </div>
                            <span className="text-xs text-slate-500">
                              {currency.format(item.price)} each
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="rounded-lg border border-dashed border-orange-100 bg-brand-50/40 p-5 text-sm text-slate-500">
                    Pick a restaurant and add a few menu items to get rolling.
                  </div>
                )}
              </div>

              <div className="mt-4 space-y-3 rounded-lg border border-orange-100 bg-canvas p-4 text-sm">
                <SummaryRow label="Subtotal" value={currency.format(totals.subtotal)} />
                <SummaryRow label="Delivery" value={currency.format(totals.deliveryFee)} />
                <SummaryRow label="Service fee" value={currency.format(totals.serviceFee)} />
                <div className="border-t border-slate-200 pt-3">
                  <SummaryRow label="Total" value={currency.format(totals.total)} emphasis />
                </div>
              </div>

              {checkoutState.error ? (
                <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                  {checkoutState.error}
                </p>
              ) : null}

              {cartNotice ? (
                <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-700">
                  {cartNotice}
                </p>
              ) : null}

              <button
                type="button"
                onClick={handleCheckout}
                disabled={!cart.length || checkoutState.loading}
                className="mt-4 w-full rounded-lg bg-brand-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                {checkoutState.loading
                  ? "Processing order..."
                  : cart.length
                    ? `Checkout ${currency.format(totals.total)}`
                    : "Checkout"}
              </button>

              <p className="mt-3 text-xs text-slate-500">
                {isStripeConfigured
                  ? "Stripe checkout is connected. Successful payments redirect through your configured endpoint."
                  : "Stripe keys are not set yet, so checkout stays in demo mode while the app remains fully interactive."}
              </p>
            </section>

            <section
              ref={helpRef}
              className="rounded-lg border border-orange-100 bg-white p-5 shadow-panel"
            >
              <SectionHeader
                title="Setup notes"
                subtitle="Hook up your live services when you are ready."
              />
              <ul className="mt-4 space-y-3 text-sm text-slate-600">
                <li className="rounded-lg border border-orange-100 bg-canvas p-3">
                  Firebase: add the values from <code>.env.example</code> and enable Google Auth plus a Firestore <code>orders</code> collection.
                </li>
                <li className="rounded-lg border border-orange-100 bg-canvas p-3">
                  Stripe: point <code>VITE_STRIPE_CHECKOUT_URL</code> at a backend route that creates Checkout Sessions securely.
                </li>
                <li className="rounded-lg border border-orange-100 bg-canvas p-3">
                  Demo mode still shows cart updates and simulated order status changes while you wire the services up.
                </li>
              </ul>
            </section>
          </aside>
          ) : null}
        </div>
      </div>
        </>
      ) : (
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6">
          {topBanner ? (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-brand-100 bg-brand-50 px-4 py-3 text-sm text-brand-700">
              <span>{topBanner}</span>
              <button type="button" onClick={() => setTopBanner("")} className="font-semibold">
                Close
              </button>
            </div>
          ) : null}

          <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
            <div className="space-y-4">
              <section className="rounded-lg bg-white p-6 shadow-panel">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Account
                </p>
                <h2 className="mt-3 text-3xl font-bold text-ink">Cart & Checkout</h2>
                <p className="mt-2 text-sm text-slate-500">
                  Review your order and complete checkout only from this cart page.
                </p>
                <div className="mt-5 flex flex-wrap gap-3">
                  {user ? (
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="rounded-lg border border-slate-300 px-5 py-3 text-sm font-semibold text-ink transition hover:bg-slate-50"
                    >
                      {user.displayName || "Signed in"}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleSignIn}
                      className="rounded-lg bg-black px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-900"
                    >
                      Sign in to continue
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActivePage("home")}
                    className="rounded-lg border border-brand-500 px-5 py-3 text-sm font-semibold text-brand-600 transition hover:bg-brand-50"
                  >
                    Back to restaurants
                  </button>
                </div>
              </section>

              <section className="rounded-lg bg-white p-6 shadow-panel">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Delivery address
                </p>
                <h3 className="mt-3 text-2xl font-bold text-ink">{activeLocation.label}</h3>
                <p className="mt-2 text-sm text-slate-500">{activeLocation.detail}</p>
                <button
                  type="button"
                  onClick={handleLocationChange}
                  className="mt-4 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-ink transition hover:bg-slate-50"
                >
                  Change address
                </button>
              </section>

              <section className="rounded-lg bg-white p-6 shadow-panel">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Payment
                </p>
                <h3 className="mt-3 text-2xl font-bold text-ink">Checkout details</h3>
                <p className="mt-2 text-sm text-slate-500">
                  {isStripeConfigured
                    ? "Stripe checkout is connected and ready for payment."
                    : "Stripe is still in demo mode. You can still place and track test orders."}
                </p>
              </section>
            </div>

            <aside className="space-y-4 xl:sticky xl:top-6 xl:self-start">
              <section className="rounded-lg border border-orange-100 bg-white p-5 shadow-panel">
                <div className="flex items-start justify-between gap-4">
                  <SectionHeader
                    title="Your cart"
                    subtitle={cartRestaurantName || "Add food from the home page first."}
                  />
                  <span className="rounded-lg bg-brand-50 px-3 py-1 text-sm font-semibold text-brand-600">
                    {cartCount} items
                  </span>
                </div>

                <div className="mt-4 space-y-4">
                  {cart.length ? (
                    cart.map((item) => (
                      <div key={item.id} className="rounded-lg border border-orange-100 bg-canvas p-4">
                        <div className="flex gap-3">
                          <img
                            src={item.image}
                            alt={item.name}
                            className="h-16 w-16 rounded-lg object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <p className="font-medium text-ink">{item.name}</p>
                                <p className="text-sm text-slate-500">{item.restaurantName}</p>
                              </div>
                              <p className="text-sm font-semibold text-ink">
                                {currency.format(item.price * item.quantity)}
                              </p>
                            </div>
                            <div className="mt-3 flex items-center justify-between">
                              <div className="inline-flex items-center rounded-lg border border-orange-100 bg-white">
                                <QuantityButton label="Decrease" onClick={() => updateQuantity(item.id, -1)}>
                                  -
                                </QuantityButton>
                                <span className="min-w-10 px-3 py-2 text-center text-sm text-ink">
                                  {item.quantity}
                                </span>
                                <QuantityButton label="Increase" onClick={() => updateQuantity(item.id, 1)}>
                                  +
                                </QuantityButton>
                              </div>
                              <span className="text-xs text-slate-500">
                                {currency.format(item.price)} each
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="rounded-lg border border-dashed border-orange-100 bg-brand-50/40 p-5 text-sm text-slate-500">
                      Your cart is empty. Browse restaurants to add food first.
                    </div>
                  )}
                </div>

                <div className="mt-4 space-y-3 rounded-lg border border-orange-100 bg-canvas p-4 text-sm">
                  <SummaryRow label="Subtotal" value={currency.format(totals.subtotal)} />
                  <SummaryRow label="Delivery" value={currency.format(totals.deliveryFee)} />
                  <SummaryRow label="Service fee" value={currency.format(totals.serviceFee)} />
                  <div className="border-t border-slate-200 pt-3">
                    <SummaryRow label="Total" value={currency.format(totals.total)} emphasis />
                  </div>
                </div>

                {checkoutState.error ? (
                  <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                    {checkoutState.error}
                  </p>
                ) : null}

                {cartNotice ? (
                  <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-700">
                    {cartNotice}
                  </p>
                ) : null}

                <button
                  type="button"
                  onClick={handleCheckout}
                  disabled={!cart.length || checkoutState.loading}
                  className="mt-4 w-full rounded-lg bg-brand-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  {checkoutState.loading
                    ? "Processing order..."
                    : cart.length
                      ? `Checkout ${currency.format(totals.total)}`
                      : "Checkout"}
                </button>
              </section>
            </aside>
          </div>
        </div>
      )}

      {previewItem ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 py-6">
          <div className="w-full max-w-2xl overflow-hidden rounded-lg bg-white shadow-panel">
            <div className="relative">
              <img
                src={previewItem.image}
                alt={previewItem.name}
                className="h-80 w-full object-cover"
              />
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="absolute right-4 top-4 rounded-full bg-white px-4 py-2 text-sm font-semibold text-ink shadow"
              >
                Close
              </button>
            </div>
            <div className="space-y-3 p-5">
              <div className="text-xs font-semibold uppercase tracking-wide text-brand-600">
                {previewItem.badge}
              </div>
              <h3 className="text-3xl font-bold text-ink">{previewItem.name}</h3>
              <p className="text-lg font-semibold text-ink">{currency.format(previewItem.price)}</p>
              <p className="text-sm leading-6 text-slate-500">{previewItem.description}</p>
              <button
                type="button"
                onClick={() => {
                  addToCart(previewItem);
                  setPreviewItem(null);
                }}
                className="rounded-lg border border-slate-300 bg-white px-8 py-3 text-base font-bold text-success-600 transition hover:border-success-200 hover:bg-success-50"
              >
                ADD
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Badge({ text, subtle = false }) {
  return (
    <span
      className={`rounded-full px-3 py-1.5 text-sm ${
        subtle
          ? "border border-slate-200 bg-white text-slate-500"
          : "border border-brand-100 bg-secondary-100 text-brand-600"
      }`}
    >
      {text}
    </span>
  );
}

function SectionHeader({ title, subtitle }) {
  return (
    <div className="space-y-1">
      <h2 className="text-3xl font-bold text-ink">{title}</h2>
      <p className="text-sm text-slate-500">{subtitle}</p>
    </div>
  );
}

function QuantityButton({ children, label, onClick }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="px-3 py-2 text-sm font-semibold text-ink transition hover:bg-brand-50"
    >
      {children}
    </button>
  );
}

function SummaryRow({ label, value, emphasis = false }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className={emphasis ? "font-semibold text-ink" : "text-slate-500"}>{label}</span>
      <span className={emphasis ? "font-semibold text-ink" : "text-slate-700"}>{value}</span>
    </div>
  );
}

function TrackedOrder({ order }) {
  const stage = typeof order.stage === "number" ? order.stage : 0;

  return (
    <article className="rounded-lg border border-slate-200 bg-slate-50 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="text-lg font-semibold text-ink">{order.restaurantName}</h3>
          <p className="text-sm text-slate-500">
            {order.items?.length || 0} items | {currency.format(order.total || 0)}
          </p>
        </div>
        <span className="rounded-full border border-brand-100 bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-600">
          {order.paymentMode === "stripe" ? "Stripe payment" : "Demo order"}
        </span>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-5">
        {orderStages.map((label, index) => {
          const active = index <= stage;

          return (
            <div
              key={label}
              className={`rounded-lg border px-3 py-3 text-xs ${
                active
                  ? "border-success-500/20 bg-success-100 text-success-600"
                  : "border-slate-200 bg-white text-slate-400"
              }`}
            >
              <div className="mb-2 inline-flex h-6 w-6 items-center justify-center rounded-full border border-current text-[11px] font-semibold">
                {index + 1}
              </div>
              <p className="font-medium">{label}</p>
            </div>
          );
        })}
      </div>
    </article>
  );
}

export default App;
