/*
 * product-drawer — a tab at the edge of the screen opens a drawer of the
 * shop's products: shelves to swipe, add to cart on each card.
 *
 * The drawer is a panel of @plusguard/sidebar, opened and closed by
 * @plusguard/target-functions — its scroll lock, Escape and focus. This
 * package adds the tab, the shelves, the products from an address, add to
 * cart, and the rules for opening by itself:
 *
 *   <button data-pg-product-drawer-tab data-pg-target-functions="open-picks"
 *           aria-controls="picks" aria-label="Suggestions">…</button>
 *
 *   <aside id="picks" data-pg-product-drawer data-pg-product-drawer-src="/api/drawer"
 *          data-pg-target="picks" data-pg-target-active="false"
 *          data-pg-target-scroll-lock="true" data-pg-sidebar data-lenis-prevent
 *          role="dialog" aria-labelledby="picks-title">
 *       <div data-pg-sidebar-up>
 *           <h2 id="picks-title">Suggestions</h2>
 *           <button data-pg-target-functions="close-picks" aria-label="Close">×</button>
 *       </div>
 *       <div data-pg-sidebar-main data-pg-product-drawer-shelves></div>
 *   </aside>
 *   <div data-pg-target="picks" data-pg-target-active="false"
 *        data-pg-target-functions="close-picks"
 *        data-pg-sidebar-backdrop data-pg-product-drawer-backdrop></div>
 *
 * The side: "right" on the tab, the drawer and nothing else —
 * data-pg-product-drawer="right", data-pg-product-drawer-tab="right"; left
 * otherwise. On a phone the drawer comes from the bottom.
 *
 * The products: written in the page as shelves (see the README for the
 * markup), or from data-pg-product-drawer-src — asked for once, the first
 * time the drawer opens; until they come, grey cards of @plusguard/skeleton:
 *
 *   { "shelves": [{ "title": "Best sellers", "count": 20, "url": "/best",
 *       "products": [{ "id": 42, "name": "Pea coat", "url": "/pea-coat",
 *           "image": "/pea-coat.jpg", "price": "€60", "was": "€80", "badge": "-25%" }] }] }
 *
 * Which products, and their prices as they read, are the site's.
 *
 * Add to cart is the site's too: initProductDrawer({ onAdd }) is called with
 * the product. A promise keeps the button busy; done, it shows a tick;
 * rejected, a cross; false — a size to choose first — nothing.
 *
 * By itself: never, unless data-pg-product-drawer-auto is on the drawer.
 * Then once a visit, after -auto-after seconds in view (20) and once
 * -auto-scroll percent of the page has been read (50). One that opened by
 * itself and was closed does not again for -auto-days days (7). Never on a
 * phone, never over another window, never while something is typed, never on
 * a page with data-pg-product-drawer-off anywhere on it — a cart, a checkout.
 *
 * The tab sways once a visit, -nudge seconds in (8; "none": never), unless
 * the drawer has been open.
 */

export const VERSION = "1.0.0";

const ATTR = "data-pg-product-drawer";
const VISIT = "pg-product-drawer-visit";
const CLOSED = "pg-product-drawer-closed";
const TARGET = "data-pg-target";
const ACTIVE = "data-pg-target-active";
const COMMANDS = "data-pg-target-functions";

export type DrawerProduct = {
    id: string | number;
    name: string;
    url?: string;
    image?: string;
    /** The same picture in its sizes, as an <img>'s: "coat-240.jpg 240w, coat.jpg 400w". */
    srcset?: string;
    /** And in lighter formats: the first the browser knows is taken. */
    sources?: { type?: string; media?: string; srcset: string }[];
    /** How wide it is shown. The cards' own width unless --pg-product-drawer-card is changed. */
    sizes?: string;
    /** The picture's words. The name is beside it: none by default. */
    alt?: string;
    /** As the site writes it: "2.299,90 TL". */
    price?: string;
    was?: string;
    /** On the picture: "-46%". */
    badge?: string;
    /** false: no add to cart on this one. */
    add?: boolean;
};

export type DrawerShelf = {
    title: string;
    products: DrawerProduct[];
    /** How many there are in all, if more than are sent. */
    count?: number;
    /** Over the title, in place of the count: "Just arrived". */
    note?: string;
    /** "See all" goes here. */
    url?: string;
};

export type ProductDrawerOptions = {
    /**
     * Add this product to the site's cart. A promise keeps the button busy;
     * rejected, it says so. false: not added, nothing to say — the site
     * opened its size picker, for one.
     */
    onAdd?: (product: DrawerProduct, button: HTMLButtonElement) => unknown;
};

type Text = "count" | "all" | "add" | "added" | "notadded" | "previous" | "next" | "failed" | "retry" | "empty";

const TEXTS: Record<string, Record<Text, string>> = {
    en: {
        count: "{count} products",
        all: "See all",
        add: "Add {product} to cart",
        added: "{product} added to cart",
        notadded: "{product} could not be added",
        previous: "Previous products",
        next: "More products",
        failed: "The products could not be loaded.",
        retry: "Try again",
        empty: "Nothing to show just now.",
    },
    tr: {
        count: "{count} ürün",
        all: "Tümünü gör",
        add: "Sepete ekle: {product}",
        added: "Sepete eklendi: {product}",
        notadded: "Eklenemedi: {product}",
        previous: "Önceki ürünler",
        next: "Sonraki ürünler",
        failed: "Ürünler yüklenemedi.",
        retry: "Tekrar dene",
        empty: "Şu anda gösterilecek ürün yok.",
    },
};

/* ---------- Small helpers ---------- */

const setting = (el: Element, name: string): string | null => el.getAttribute(`${ATTR}-${name}`);

const amount = (el: Element, name: string, fallback: number): number => {
    const v = setting(el, name);
    if (v === "none") return Infinity;
    const n = v === null || v.trim() === "" ? NaN : Number(v);
    return Number.isFinite(n) && n >= 0 ? n : fallback;
};

const langOf = (el: Element): string =>
    el.closest("[lang]")?.getAttribute("lang") || document.documentElement.lang || navigator.language || "en";

function textOf(panel: HTMLElement, name: Text, values: Record<string, string> = {}): string {
    const own = TEXTS[langOf(panel).slice(0, 2).toLowerCase()] ?? TEXTS.en;
    const text = setting(panel, `text-${name}`) ?? own[name];
    return text.replace(/\{([a-z]+)\}/g, (all, key) => values[key] ?? all);
}

type Visit = { opened?: boolean; nudged?: boolean };

const visit = (): Visit => {
    try {
        return JSON.parse(sessionStorage.getItem(VISIT) || "{}") || {};
    } catch {
        return {};
    }
};
const remember = (more: Visit): void => {
    try {
        sessionStorage.setItem(VISIT, JSON.stringify({ ...visit(), ...more }));
    } catch {}
};
const closedAt = (): number => {
    try {
        return Number(localStorage.getItem(CLOSED)) || 0;
    } catch {
        return 0;
    }
};

const part = <K extends keyof HTMLElementTagNameMap>(tag: K, name: string, value = ""): HTMLElementTagNameMap[K] => {
    const el = document.createElement(tag);
    el.setAttribute(`${ATTR}-${name}`, value);
    return el;
};

const SVG = "http://www.w3.org/2000/svg";
const ICONS = {
    bag: ["M6 8h12l1 12H5L6 8Z", "M9 10V7a3 3 0 0 1 6 0v3"],
    previous: ["m15 6-6 6 6 6"],
    next: ["m9 6 6 6-6 6"],
};
function icon(name: keyof typeof ICONS): SVGSVGElement {
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    for (const d of ICONS[name]) {
        const path = document.createElementNS(SVG, "path");
        path.setAttribute("d", d);
        svg.append(path);
    }
    return svg;
}

const FOCUSABLE =
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/* On screen, and to be seen: a closed panel is often there, only hidden or
   moved out of sight. */
function seen(el: Element): boolean {
    const style = getComputedStyle(el);
    if (style.visibility !== "visible" || style.display === "none" || style.opacity === "0") return false;
    const box = el.getBoundingClientRect();
    return box.width > 0 && box.height > 0 && box.bottom > 0 && box.right > 0 && box.top < innerHeight && box.left < innerWidth;
}

/* Is another window open — the page locked, or a dialog on it? A cookie
   notice counts when it says it is a dialog. */
function windowOpen(): boolean {
    const locked = (el: Element) => /^(hidden|clip)$/.test(getComputedStyle(el).overflowY);
    if (locked(document.documentElement) || locked(document.body)) return true;
    const windows = document.querySelectorAll('dialog[open], [role="dialog"], [role="alertdialog"], [aria-modal="true"]');
    return Array.from(windows).some((el) => !el.hasAttribute(ATTR) && seen(el));
}

const typing = (): boolean => {
    const el = document.activeElement;
    return !!el && (el.matches("input, textarea, select") || (el as HTMLElement).isContentEditable);
};

/* ---------- The shelves ---------- */

/* What an address may send: { shelves: [...] }, or the list itself. A shelf
   without a product is left out. */
function shelvesOf(data: unknown): DrawerShelf[] {
    const list = Array.isArray(data) ? data : (data as { shelves?: unknown } | null)?.shelves;
    if (!Array.isArray(list)) throw new Error("product-drawer: no shelves in the answer");
    return (list as DrawerShelf[])
        .filter((shelf) => shelf && Array.isArray(shelf.products))
        .map((shelf) => ({ ...shelf, products: shelf.products.filter((p) => p && typeof p.name === "string") }))
        .filter((shelf) => shelf.products.length);
}

/* As wide as a card is, without a setting: 42% of the drawer. */
const SIZES = "(min-width: 48rem) 10rem, 38vw";

/* The box shines until the picture is there, whole; one that can't be had
   leaves it plain. */
function pictureOf(product: DrawerProduct): HTMLElement {
    const box = part("span", "image");
    box.className = "pg-imageGroup";
    if (!product.image) return box;
    const img = document.createElement("img");
    img.loading = "lazy";
    img.decoding = "async";
    img.alt = product.alt ?? "";
    img.draggable = false;
    const sizes = product.sizes ?? SIZES;
    const sources = (product.sources ?? []).map(({ type, media, srcset }) => {
        const source = document.createElement("source");
        if (type) source.type = type;
        if (media) source.media = media;
        source.sizes = sizes;
        source.srcset = srcset;
        return source;
    });
    if (sources.length) {
        const picture = document.createElement("picture");
        picture.append(...sources, img);
        box.append(picture);
    } else box.append(img);

    const now = (state: "waiting" | "failed" | "") => {
        box.setAttribute(`${ATTR}-image`, state);
        box.toggleAttribute("data-pg-skeleton", state === "waiting");
    };
    now("waiting");
    img.addEventListener("load", () => now(""));
    img.addEventListener("error", () => now("failed"));
    if (product.srcset) {
        img.sizes = sizes;
        img.srcset = product.srcset;
    }
    img.src = product.image;
    return box;
}

function cardOf(panel: HTMLElement, product: DrawerProduct, adds: boolean): HTMLElement {
    const card = part("li", "card");
    const link = part(product.url ? "a" : "div", "link");
    if (product.url) (link as HTMLAnchorElement).href = product.url;

    link.append(pictureOf(product));
    if (product.badge) {
        const badge = part("span", "badge");
        badge.textContent = product.badge;
        link.append(badge);
    }
    const name = part("span", "name");
    name.textContent = product.name;
    link.append(name);
    if (product.price) {
        const prices = part("span", "prices");
        if (product.was) {
            const was = part("s", "was");
            was.textContent = product.was;
            prices.append(was, " ");
        }
        const price = part("span", "price");
        price.textContent = product.price;
        prices.append(price);
        link.append(prices);
    }
    card.append(link);

    if (adds && product.add !== false) {
        const add = part("button", "add");
        add.type = "button";
        add.value = String(product.id);
        add.setAttribute("aria-label", textOf(panel, "add", { product: product.name }));
        add.append(icon("bag"));
        products.set(add, product);
        card.append(add);
    }
    return card;
}

/* The product a button was made from; one written in the page is read from
   its card. */
const products = new WeakMap<Element, DrawerProduct>();

function productOf(button: HTMLButtonElement): DrawerProduct {
    const made = products.get(button);
    if (made) return made;
    const card = button.closest(`[${ATTR}-card]`);
    const text = (name: string) => card?.querySelector(`[${ATTR}-${name}]`)?.textContent?.trim() || undefined;
    return {
        id: button.value,
        name: text("name") ?? "",
        price: text("price"),
        was: text("was"),
        badge: text("badge"),
        url: card?.querySelector<HTMLAnchorElement>(`a[${ATTR}-link]`)?.href,
        image: card?.querySelector("img")?.src,
    };
}

function shelfOf(panel: HTMLElement, shelf: DrawerShelf, adds: boolean): HTMLElement {
    const section = part("section", "shelf");
    const note = part("p", "note");
    const count = new Intl.NumberFormat(langOf(panel)).format(shelf.count ?? shelf.products.length);
    note.textContent = shelf.note ?? textOf(panel, "count", { count });
    const title = part("h3", "title");
    title.textContent = shelf.title;
    const arrow = (way: "previous" | "next") => {
        const button = part("button", way);
        button.type = "button";
        button.setAttribute("aria-label", `${textOf(panel, way)}: ${shelf.title}`);
        button.append(icon(way));
        return button;
    };
    const row = part("ul", "row");
    row.append(...shelf.products.map((p) => cardOf(panel, p, adds)));
    section.append(note, title, arrow("previous"), arrow("next"), row);
    if (shelf.url) {
        const all = part("a", "all");
        all.href = shelf.url;
        all.textContent = textOf(panel, "all");
        all.setAttribute("aria-label", `${textOf(panel, "all")}: ${shelf.title}`);
        section.append(all);
    }
    return section;
}

/* Grey shelves in the real ones' shape, so nothing moves as those come. */
function greyShelves(): HTMLElement[] {
    const grey = (name: string, kind = "") => {
        const el = part("span", name);
        el.setAttribute("data-pg-skeleton", kind);
        return el;
    };
    return [0, 1].map(() => {
        const section = part("section", "shelf", "waiting");
        section.setAttribute("aria-hidden", "true");
        const row = part("ul", "row");
        row.append(
            ...[0, 1, 2].map(() => {
                const card = part("li", "card");
                const link = part("div", "link");
                link.append(grey("image"), grey("name", "text"), grey("prices", "text"));
                card.append(link);
                return card;
            }),
        );
        section.append(grey("note", "text"), grey("title", "text"), row, grey("all", "text"));
        return section;
    });
}

/* ---------- A shelf's row: its arrows, and a mouse that drags it ---------- */

const rowOf = (el: Element): HTMLElement | null =>
    el.closest(`[${ATTR}-shelf]`)?.querySelector<HTMLElement>(`[${ATTR}-row]`) ?? null;

/* The arrows say which way there is more; a row that fits has none. */
function measure(row: HTMLElement): void {
    const shelf = row.closest(`[${ATTR}-shelf]`);
    if (!shelf) return;
    const more = row.scrollWidth - row.clientWidth;
    shelf.toggleAttribute(`${ATTR}-fits`, more <= 1);
    const ends = { previous: row.scrollLeft <= 1, next: row.scrollLeft >= more - 1 };
    for (const way of ["previous", "next"] as const) {
        shelf.querySelector(`[${ATTR}-${way}]`)?.setAttribute("aria-disabled", String(ends[way]));
    }
}

const calm = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;

/* Where each card starts, as the row's scroll. */
function stops(row: HTMLElement): number[] {
    const start = row.getBoundingClientRect().left + parseFloat(getComputedStyle(row).paddingLeft) - row.scrollLeft;
    return Array.from(row.children, (card) => card.getBoundingClientRect().left - start);
}

function turn(row: HTMLElement, way: 1 | -1): void {
    const at = stops(row);
    const step = at.length > 1 ? at[1] - at[0] : row.clientWidth;
    const by = Math.max(1, Math.floor(row.clientWidth / step)) * step;
    row.scrollTo({ left: row.scrollLeft + way * by, behavior: calm() ? "auto" : "smooth" });
}

/* ---------- The drawers ---------- */

type Drawer = {
    panel: HTMLElement;
    /** The live region: what add to cart did. */
    said: HTMLElement;
    asked: boolean;
    /** Which asking: an answer to an older one is let go. */
    turn: number;
    open: boolean;
    /** Being opened by the rules, not by the visitor. */
    byItself: boolean;
    opener: string;
    seconds: number;
    read: number;
    stop: () => void;
};

const drawers = new Map<HTMLElement, Drawer>();
let options: ProductDrawerOptions = {};

const nameOf = (panel: HTMLElement): string => (panel.getAttribute(TARGET) ?? "").trim().split(/\s+/)[0] ?? "";

const tabsOf = (panel: HTMLElement): HTMLElement[] =>
    Array.from(document.querySelectorAll<HTMLElement>(`[${ATTR}-tab]`)).filter((tab) =>
        (tab.getAttribute(COMMANDS) ?? "").split(/\s+/).some((c) => c === `open-${nameOf(panel)}` || c === `toggle-${nameOf(panel)}`),
    );

/* target-functions opens on a press: press the tab, so the focus comes
   back to it — or, without one, a button made for it. */
function press(panel: HTMLElement, action: "open" | "close"): void {
    const tab = action === "open" ? tabsOf(panel)[0] : undefined;
    if (tab) return tab.click();
    const button = document.createElement("button");
    button.type = "button";
    button.hidden = true;
    button.setAttribute(COMMANDS, `${action}-${nameOf(panel)}`);
    document.body.append(button);
    button.click();
    button.remove();
}

/* aria-busy only while someone waits: nobody does for a closed drawer. */
function busy(d: Drawer): void {
    const place = d.panel.querySelector(`[${ATTR}-shelves]`);
    if (d.open && setting(d.panel, "state") === "loading") place?.setAttribute("aria-busy", "true");
    else place?.removeAttribute("aria-busy");
}

async function load(d: Drawer): Promise<void> {
    const src = setting(d.panel, "src");
    const place = d.panel.querySelector<HTMLElement>(`[${ATTR}-shelves]`);
    if (!src || !place || d.asked) return;
    d.asked = true;
    const mine = ++d.turn;
    d.panel.setAttribute(`${ATTR}-state`, "loading");
    busy(d);
    place.replaceChildren(...greyShelves());
    let state = "ready";
    let shelves: DrawerShelf[] | null = null;
    try {
        const response = await fetch(src, { headers: { Accept: "application/json" } });
        if (!response.ok) throw new Error(`product-drawer: ${response.status}`);
        shelves = shelvesOf(await response.json());
    } catch {}
    if (mine !== d.turn) return;
    if (shelves?.length) {
        place.replaceChildren(...shelves.map((shelf) => shelfOf(d.panel, shelf, !!options.onAdd)));
    } else if (shelves) {
        state = "empty";
        const words = part("p", "message");
        words.textContent = textOf(d.panel, "empty");
        place.replaceChildren(words);
    } else {
        // Asked again with the button, or the next time the drawer opens.
        state = "failed";
        d.asked = false;
        const words = part("p", "message");
        words.textContent = textOf(d.panel, "failed");
        const again = part("button", "retry");
        again.type = "button";
        again.textContent = textOf(d.panel, "retry");
        place.replaceChildren(words, again);
        d.said.textContent = words.textContent;
    }
    d.panel.setAttribute(`${ATTR}-state`, state);
    busy(d);
    measureAll(d.panel);
}

const measureAll = (panel: HTMLElement): void => panel.querySelectorAll<HTMLElement>(`[${ATTR}-row]`).forEach(measure);

function changed(d: Drawer): void {
    const open = d.panel.getAttribute(ACTIVE) === "true";
    if (open === d.open) return;
    d.open = open;
    if (open) {
        d.opener = d.byItself ? "itself" : "visitor";
        // Only while it is open: a closed one is no window, for whoever looks.
        d.panel.setAttribute("aria-modal", "true");
        remember({ opened: true });
        load(d);
        busy(d);
        measureAll(d.panel);
    } else {
        busy(d);
        d.panel.removeAttribute("aria-modal");
        d.said.textContent = "";
        if (d.opener === "itself") {
            try {
                localStorage.setItem(CLOSED, String(Date.now()));
            } catch {}
        }
    }
    d.panel.dispatchEvent(new CustomEvent(`pg-product-drawer:${open ? "open" : "close"}`, { bubbles: true, detail: { by: d.opener } }));
}

function nudge(panel: HTMLElement): void {
    remember({ nudged: true });
    if (calm()) return;
    for (const tab of tabsOf(panel)) {
        tab.setAttribute(`${ATTR}-nudging`, "");
        const done = () => tab.removeAttribute(`${ATTR}-nudging`);
        tab.addEventListener("animationend", done, { once: true });
        setTimeout(done, 3000);
    }
}

/* How much of the page has been read, in percent; one with nothing to
   scroll is read. */
function readSoFar(): number {
    const more = document.documentElement.scrollHeight - innerHeight;
    return more <= 1 ? 100 : (scrollY / more) * 100;
}

/* Once a second, the tab in view. */
function tick(d: Drawer): void {
    if (document.hidden || d.open || !d.panel.isConnected) return;
    d.seconds += 1;
    d.read = Math.max(d.read, readSoFar());
    const so = visit();
    if (so.opened || document.querySelector(`[${ATTR}-off]`)) return;

    if (!so.nudged && d.seconds >= amount(d.panel, "nudge", 8) && !windowOpen()) nudge(d.panel);

    if (!d.panel.hasAttribute(`${ATTR}-auto`)) return;
    if (d.seconds < amount(d.panel, "auto-after", 20) || d.read < amount(d.panel, "auto-scroll", 50)) return;
    if (Date.now() - closedAt() < amount(d.panel, "auto-days", 7) * 86400000) return;
    // Not on a phone, upright or on its side.
    if (!matchMedia("(min-width: 48rem) and (min-height: 30rem)").matches) return;
    if (windowOpen() || typing()) return;
    d.byItself = true;
    press(d.panel, "open");
    changed(d);
    d.byItself = false;
    // The focus on the drawer, not on its close: no one pressed anything, so
    // no ring appears; a screen reader says its title.
    if (d.open) d.panel.focus({ preventScroll: true });
}

function start(panel: HTMLElement): void {
    if (drawers.has(panel)) return;
    const said = part("p", "said");
    said.setAttribute("role", "status");
    panel.append(said);
    if (!panel.hasAttribute("tabindex")) panel.tabIndex = -1;
    const d: Drawer = {
        panel,
        said,
        asked: false,
        turn: 0,
        open: false,
        byItself: false,
        opener: "visitor",
        seconds: 0,
        read: 0,
        stop: () => {},
    };
    const watch = new MutationObserver(() => changed(d));
    watch.observe(panel, { attributes: true, attributeFilter: [ACTIVE] });
    const timer = setInterval(() => tick(d), 1000);
    d.stop = () => {
        d.turn += 1;
        watch.disconnect();
        clearInterval(timer);
        said.remove();
        panel.removeAttribute("aria-modal");
        drawers.delete(panel);
    };
    drawers.set(panel, d);
    measureAll(panel);
    // Open already — by the address (#picks).
    changed(d);
}

/* ---------- Add to cart ---------- */

async function add(button: HTMLButtonElement): Promise<void> {
    const panel = button.closest<HTMLElement>(`[${ATTR}]`);
    const d = panel && drawers.get(panel);
    if (!d || !options.onAdd || button.getAttribute("aria-busy") === "true") return;
    const product = productOf(button);
    const STATE = `${ATTR}-state`;
    d.said.textContent = "";
    button.setAttribute("aria-busy", "true");
    button.setAttribute(STATE, "busy");
    let state: "added" | "notadded" | "" = "added";
    try {
        if ((await options.onAdd(product, button)) === false) state = "";
    } catch {
        state = "notadded";
    }
    button.removeAttribute("aria-busy");
    if (!state) return button.removeAttribute(STATE);
    button.setAttribute(STATE, state);
    d.said.textContent = textOf(d.panel, state, { product: product.name });
    setTimeout(() => {
        if (button.getAttribute(STATE) === state) button.removeAttribute(STATE);
    }, 2000);
}

/* ---------- From code ---------- */

const pick = (name?: string): HTMLElement | undefined =>
    Array.from(drawers.keys()).find((panel) => !name || nameOf(panel) === name);

/** Open the drawer now — its rules aside. A name, if there are several. */
export function openProductDrawer(name?: string): void {
    const panel = pick(name);
    if (panel && panel.getAttribute(ACTIVE) !== "true") press(panel, "open");
}

/** Close it. */
export function closeProductDrawer(name?: string): void {
    const panel = pick(name);
    if (panel && panel.getAttribute(ACTIVE) === "true") press(panel, "close");
}

/**
 * Ask its address again — another language, a cart that changed: now if it
 * is open, or the next time it opens. For one with -src.
 */
export function refreshProductDrawer(name?: string): void {
    const d = drawers.get(pick(name) as HTMLElement);
    if (!d) return;
    d.asked = false;
    // An answer still on its way is to the older question: let go.
    d.turn += 1;
    d.panel.removeAttribute(`${ATTR}-state`);
    busy(d);
    if (d.open) load(d);
}

/** Forget what is remembered: this visit, and that it was closed. */
export function resetProductDrawer(): void {
    try {
        sessionStorage.removeItem(VISIT);
        localStorage.removeItem(CLOSED);
    } catch {}
}

/* ---------- The page ---------- */

/**
 * The whole page: the drawers on it now, and those rendered later. After
 * initSidebar() and initTargetFunctions(). Returns a function that stops it.
 */
export function initProductDrawer(given: ProductDrawerOptions = {}): () => void {
    options = given;

    const onClick = (event: MouseEvent): void => {
        const at = event.target as Element | null;
        const button = at?.closest<HTMLButtonElement>(
            `[${ATTR}-add], [${ATTR}-previous], [${ATTR}-next], [${ATTR}-retry]`,
        );
        const panel = button?.closest<HTMLElement>(`[${ATTR}]`);
        if (!button || !panel) return;
        if (button.hasAttribute(`${ATTR}-add`)) {
            add(button);
        } else if (button.hasAttribute(`${ATTR}-retry`)) {
            // The button goes: the focus stays in the drawer.
            panel.querySelector<HTMLElement>(FOCUSABLE)?.focus({ preventScroll: true });
            const d = drawers.get(panel);
            if (d) load(d);
        } else {
            const row = rowOf(button);
            if (row) turn(row, button.hasAttribute(`${ATTR}-next`) ? 1 : -1);
        }
    };

    // Tab stays in the open drawer, as in any window over the page.
    const onKeydown = (event: KeyboardEvent): void => {
        if (event.key !== "Tab") return;
        const d = Array.from(drawers.values()).find((x) => x.open);
        const now = document.activeElement;
        if (!d || (now !== document.body && !d.panel.contains(now))) return;
        const none = now === document.body || now === d.panel;
        const all = Array.from(d.panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
            (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility === "visible",
        );
        if (!all.length) return;
        const first = all[0];
        const last = all[all.length - 1];
        const to = event.shiftKey ? (now === first || none ? last : null) : now === last || none ? first : null;
        if (!to) return;
        event.preventDefault();
        to.focus();
    };

    // Capture: a scroll doesn't bubble.
    const onScroll = (event: Event): void => {
        const row = event.target;
        if (row instanceof HTMLElement && row.hasAttribute(`${ATTR}-row`)) measure(row);
    };
    const onResize = (): void => drawers.forEach((d) => measureAll(d.panel));

    // A mouse drags a row; a finger and a trackpad swipe it already.
    let drag: { row: HTMLElement; id: number; x: number; from: number; moved: boolean; last: number; at: number; speed: number } | null = null;
    let dropped = false;
    const onDown = (event: PointerEvent): void => {
        dropped = false;
        if (event.pointerType !== "mouse" || event.button !== 0) return;
        const at = event.target as Element | null;
        const row = at?.closest<HTMLElement>(`[${ATTR}-row]`);
        if (!row || at?.closest(`[${ATTR}-add]`) || row.scrollWidth - row.clientWidth <= 1) return;
        drag = { row, id: event.pointerId, x: event.clientX, from: row.scrollLeft, moved: false, last: event.clientX, at: event.timeStamp, speed: 0 };
    };
    const onMove = (event: PointerEvent): void => {
        if (!drag || event.pointerId !== drag.id) return;
        const by = event.clientX - drag.x;
        if (!drag.moved) {
            if (Math.abs(by) < 6) return;
            drag.moved = true;
            drag.row.setAttribute(`${ATTR}-dragging`, "");
            drag.row.setPointerCapture(drag.id);
        }
        const ms = event.timeStamp - drag.at;
        if (ms > 0) drag.speed = (event.clientX - drag.last) / ms;
        drag.last = event.clientX;
        drag.at = event.timeStamp;
        drag.row.scrollLeft = drag.from - by;
    };
    const onUp = (event: PointerEvent): void => {
        if (!drag || event.pointerId !== drag.id) return;
        const { row, moved, speed, at } = drag;
        drag = null;
        if (!moved) return;
        dropped = true;
        // On to the card it was going to; then the snapping is CSS's again.
        const going = event.timeStamp - at > 80 ? 0 : speed;
        const goal = row.scrollLeft - going * 200;
        const near = stops(row).reduce((a, b) => (Math.abs(b - goal) < Math.abs(a - goal) ? b : a), 0);
        row.scrollTo({ left: near, behavior: calm() ? "auto" : "smooth" });
        const free = () => {
            clearTimeout(late);
            row.removeEventListener("scrollend", free);
            if (drag?.row !== row) row.removeAttribute(`${ATTR}-dragging`);
        };
        const late = setTimeout(free, 700);
        row.addEventListener("scrollend", free);
    };
    // The press that ends a drag is no press on a card.
    const onPress = (event: MouseEvent): void => {
        if (!dropped) return;
        dropped = false;
        // The keyboard's press, or code's: not the drag's.
        if (event.detail === 0) return;
        event.preventDefault();
        event.stopPropagation();
    };
    // The browser's own dragging of links and pictures.
    const onDragStart = (event: DragEvent): void => {
        if ((event.target as Element | null)?.closest?.(`[${ATTR}-row]`)) event.preventDefault();
    };

    document.addEventListener("click", onPress, true);
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKeydown);
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerup", onUp);
    document.addEventListener("pointercancel", onUp);
    document.addEventListener("dragstart", onDragStart);
    addEventListener("resize", onResize);

    document.querySelectorAll<HTMLElement>(`[${ATTR}]`).forEach(start);
    const watch = new MutationObserver((records) => {
        for (const record of records) {
            for (const node of Array.from(record.addedNodes)) {
                if (!(node instanceof HTMLElement)) continue;
                if (node.hasAttribute(ATTR)) start(node);
                node.querySelectorAll<HTMLElement>(`[${ATTR}]`).forEach(start);
                // Shelves the site wrote later, in a drawer already here.
                const panel = node.closest<HTMLElement>(`[${ATTR}]`);
                if (panel && node.querySelector(`[${ATTR}-row]`)) measureAll(panel);
            }
        }
        for (const d of Array.from(drawers.values())) if (!d.panel.isConnected) d.stop();
    });
    watch.observe(document.documentElement, { childList: true, subtree: true });

    return () => {
        watch.disconnect();
        document.removeEventListener("click", onPress, true);
        document.removeEventListener("click", onClick);
        document.removeEventListener("keydown", onKeydown);
        document.removeEventListener("scroll", onScroll, true);
        document.removeEventListener("pointerdown", onDown);
        document.removeEventListener("pointermove", onMove);
        document.removeEventListener("pointerup", onUp);
        document.removeEventListener("pointercancel", onUp);
        document.removeEventListener("dragstart", onDragStart);
        removeEventListener("resize", onResize);
        for (const d of Array.from(drawers.values())) d.stop();
    };
}
