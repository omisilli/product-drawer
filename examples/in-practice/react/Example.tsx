"use client";

import { type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { ReactLenis, useLenis } from "lenis/react";
import { initImage } from "@plusguard/image";
import { initLoadingProgress, startLoading } from "@plusguard/loading-progress";
import { initScrollbar } from "@plusguard/scrollbar";
import { initSidebar } from "@plusguard/sidebar";
import { initTargetFunctions } from "@plusguard/target-functions";
import {
    initProductDrawer,
    openProductDrawer,
    refreshProductDrawer,
    resetProductDrawer,
    type DrawerProduct,
    type DrawerShelf,
    type ProductDrawerOptions,
} from "@plusguard/product-drawer";
import "lenis/dist/lenis.css";
import "@plusguard/target-functions/index.css";
import "@plusguard/sidebar/index.css";
import "@plusguard/skeleton/index.css";
import "@plusguard/product-drawer/index.css";
import "@plusguard/image/index.css";
import "@plusguard/loading-progress/index.css";
import "@plusguard/scrollbar/index.css";
import "../example.css";
// Demo only: the box at the top left. On a site, leave both out.
import { DemoWait, readWait } from "./DemoWait";
import "../demo.css";

/*
 * product-drawer, in practice: the same page as examples/react, the way we would build
 * it on a site — with our other packages doing their part.
 *
 *   target-functions   opens and closes the drawer, by its name
 *   sidebar            where the drawer comes from, and its floors
 *   skeleton           a shine over each picture's box until its file is there; the
 *                      drawer's cards until the products come
 *   image              each picture's box is grey until its file is there, and stays so
 *                      if it fails. The drawer sees to its own
 *   loading-progress   the line along the top: until the pictures are there, and again,
 *                      over the drawer, while it asks for its products
 *   scrollbar, Lenis   Plus Scroll: the page's scroll and its bar, and a bar in the
 *                      drawer — what we recommend; it all works the same without them
 *
 * The shop's words are in its HTML, never grey: that is what a search engine reads. The
 * drawer's products are asked for when it first opens.
 *
 * On the skeleton every site of ours has: .pg-body > .pg-bodyUp + .pg-bodyDown. Mount
 * once, high in the tree — the root layout:
 *
 *   <body>
 *       <LoadingLine />
 *       <PlusGuard onAdd={…} />
 *       <SmoothScroll />
 *       <Bar />
 *       <div className="pg-body">…</div>
 *       <ProductDrawer … />
 *   </body>
 *
 * On Next, loading-progress wants to hear of a route change as well: doneLoading(), in
 * its README.
 *
 * onAdd: the site's own cart — the last one given is called, whatever it closes over.
 */
export function PlusGuard({ onAdd }: ProductDrawerOptions) {
    const latest = useRef(onAdd);
    useEffect(() => {
        latest.current = onAdd;
    }, [onAdd]);
    // A layout effect: it runs before the page is drawn, so nothing comes in before the
    // packages are there to see it.
    useLayoutEffect(() => {
        const stops = [
            initLoadingProgress(),
            initImage(),
            initSidebar(),
            initTargetFunctions(),
            initProductDrawer({ onAdd: (product, button) => latest.current?.(product, button) }),
            initScrollbar(),
        ];
        return () => stops.reverse().forEach((stop) => stop());
    }, []);
    return null;
}

/* Written "loading": it runs from the first paint, and fills once the page has loaded
   and nothing on it is aria-busy any more. It lies over the open drawer too. */
export function LoadingLine() {
    return <div data-pg-loading-progress="" data-pg-loading-progress-state="loading" suppressHydrationWarning />;
}

/* Plus Scroll, recommended: Lenis and our own bar. Either works without the other, and
   there is nothing to hand over: the bar reads the real scroll, which Lenis moves.
   autoToggle stops Lenis while the drawer locks the page; data-lenis-prevent on the
   drawer keeps its own scroll. */
export function SmoothScroll() {
    return (
        <ReactLenis root options={{ autoRaf: true, autoToggle: true }}>
            <LenisHands />
        </ReactLenis>
    );
}

/* Our own bar taken hold of, a glide still running stops there. */
function LenisHands() {
    const lenis = useLenis();
    useEffect(() => {
        if (!lenis) return;
        const onPress = (e: PointerEvent) => {
            if ((e.target as Element).closest('[data-pg-scrollbar=""]')) lenis.scrollTo(lenis.scroll, { immediate: true });
        };
        addEventListener("pointerdown", onPress, true);
        return () => removeEventListener("pointerdown", onPress, true);
    }, [lenis]);
    return null;
}

/* Our own bar: the strip along the edge, the grip you hold, the thumb you see. The
   page's, or — of="#picks-main" — the drawer's. Left out, the browser's own shows. */
export function Bar({ of = "" }: { of?: string }) {
    return (
        <div data-pg-scrollbar={of}>
            <div data-pg-scrollbar-grip="">
                <div data-pg-scrollbar-thumb="" />
            </div>
        </div>
    );
}

/* The drawer asks for its products — first opened, tried again: the line runs, over it,
   until they are there. Closed before that, the line ends. */
function useLine(name: string) {
    useEffect(() => {
        const drawer = document.getElementById(name);
        if (!drawer) return;
        let done: (() => void) | null = null;
        const rest = () => {
            done?.();
            done = null;
        };
        const watch = new MutationObserver(() => {
            const waits = drawer.dataset.pgTargetActive === "true" && drawer.getAttribute("data-pg-product-drawer-state") === "loading";
            if (waits) done ??= startLoading({ delay: 200 });
            else rest();
        });
        watch.observe(drawer, { attributeFilter: ["data-pg-target-active", "data-pg-product-drawer-state"] });
        return () => {
            watch.disconnect();
            rest();
        };
    }, [name]);
}

type DrawerProps = {
    /** One word, no "-": target-functions opens it by this name. */
    name: string;
    title: string;
    close: string;
    side?: "" | "right";
    /** The products' address — or none, and the shelves as children. */
    src?: string;
    /** Our scrollbar in it. */
    bar?: boolean;
    lang?: string;
    children?: ReactNode;
} & Record<`data-pg-product-drawer-${string}`, string | undefined>;

/*
 * The tab, the drawer and its backdrop. JSX writes the closed state and
 * leaves it: from then on target-functions owns data-pg-target-active.
 * With src the package writes the shelves in: React renders nothing there.
 */
export function ProductDrawer({ name, title, close, side = "", src, bar = true, lang, children, ...settings }: DrawerProps) {
    // Another address — another language: asked again. Not on the first time.
    const asked = useRef(src);
    useEffect(() => {
        if (asked.current === src) return;
        asked.current = src;
        refreshProductDrawer(name);
    }, [name, src]);
    useLine(name);
    return (
        <>
            <button
                type="button"
                data-pg-product-drawer-tab={side}
                data-pg-target-functions={`open-${name}`}
                aria-controls={name}
                aria-haspopup="dialog"
                aria-label={title}
            >
                <Icon name="bag" />
            </button>
            <aside
                id={name}
                lang={lang}
                data-pg-product-drawer={side}
                data-pg-product-drawer-src={src}
                data-pg-target={name}
                data-pg-target-active="false"
                data-pg-target-scroll-lock="true"
                data-pg-sidebar=""
                data-lenis-prevent=""
                role="dialog"
                aria-labelledby={`${name}-title`}
                {...settings}
            >
                <div data-pg-sidebar-up="">
                    <h2 id={`${name}-title`}>{title}</h2>
                    <button type="button" data-pg-product-drawer-close="" data-pg-target-functions={`close-${name}`} aria-label={close}>
                        ×
                    </button>
                </div>
                {/* Two keys: the package's shelves and React's never in one element. */}
                {src ? (
                    <div key="asked" id={`${name}-main`} data-pg-sidebar-main="" data-pg-product-drawer-shelves="" />
                ) : (
                    <div key="written" id={`${name}-main`} data-pg-sidebar-main="">
                        {children}
                    </div>
                )}
                {bar && <Bar key={src ? "asked-bar" : "written-bar"} of={`#${name}-main`} />}
            </aside>
            <div
                data-pg-target={name}
                data-pg-target-active="false"
                data-pg-target-functions={`close-${name}`}
                data-pg-sidebar-backdrop=""
                data-pg-product-drawer-backdrop=""
            />
        </>
    );
}

const ICONS = {
    bag: ["M6 8h12l1 12H5L6 8Z", "M9 10V7a3 3 0 0 1 6 0v3"],
    previous: ["m15 6-6 6 6 6"],
    next: ["m9 6 6 6-6 6"],
};
function Icon({ name }: { name: keyof typeof ICONS }) {
    return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
            {ICONS[name].map((d) => (
                <path key={d} d={d} />
            ))}
        </svg>
    );
}

/* How wide a card is: 42% of the drawer. */
const CARD = "(min-width: 48rem) 10rem, 38vw";

/*
 * A shelf rendered by React — a server component's products, there from the
 * first paint of the drawer. The same markup the package writes.
 */
export function Shelf({ title, products, count = products.length, note, url }: DrawerShelf) {
    return (
        <section data-pg-product-drawer-shelf="">
            <p data-pg-product-drawer-note="">{note ?? `${count} products`}</p>
            <h3 data-pg-product-drawer-title="">{title}</h3>
            <button type="button" data-pg-product-drawer-previous="" aria-label={`Previous products: ${title}`}>
                <Icon name="previous" />
            </button>
            <button type="button" data-pg-product-drawer-next="" aria-label={`More products: ${title}`}>
                <Icon name="next" />
            </button>
            <ul data-pg-product-drawer-row="">
                {products.map((p) => (
                    <li key={p.id} data-pg-product-drawer-card="">
                        <a data-pg-product-drawer-link="" href={p.url}>
                            <span data-pg-product-drawer-image="" className="pg-imageGroup" data-pg-image-frame="" data-pg-skeleton="">
                                <picture>
                                    {p.sources?.map(({ srcset, ...source }) => (
                                        <source key={srcset} {...source} srcSet={srcset} sizes={p.sizes ?? CARD} />
                                    ))}
                                    <img data-pg-image="" src={p.image} srcSet={p.srcset} sizes={p.sizes ?? CARD} alt={p.alt ?? ""} loading="lazy" />
                                </picture>
                            </span>
                            {p.badge && <span data-pg-product-drawer-badge="">{p.badge}</span>}
                            <span data-pg-product-drawer-name="">{p.name}</span>
                            <span data-pg-product-drawer-prices="">
                                {p.was && <s data-pg-product-drawer-was="">{p.was}</s>} <span data-pg-product-drawer-price="">{p.price}</span>
                            </span>
                        </a>
                        <button type="button" data-pg-product-drawer-add="" value={p.id} aria-label={`Add ${p.name} to cart`}>
                            <Icon name="bag" />
                        </button>
                    </li>
                ))}
            </ul>
            {url && (
                <a data-pg-product-drawer-all="" href={url} aria-label={`See all: ${title}`}>
                    See all
                </a>
            )}
        </section>
    );
}

/* ---------- The shop: what a site's API sends ---------- */

const REPO = "https://cdn.jsdelivr.net/gh/omisilli/product-drawer@v1.1.0/examples/";
const picture = (id: string) => `${REPO}images/${id}.jpg`;
/* Each picture 240 and 400 wide, as JPEG and as AVIF. */
const srcset = (id: string, ext: string) => `${REPO}images/${id}-240.${ext} 240w, ${REPO}images/${id}.${ext} 400w`;

const SHOP = "(min-width: 64rem) 14.5rem, (min-width: 48rem) 30vw, 46vw";

type Item = { id: string; name: string; price: string; was?: string; badge?: string };
const CLOTHES: Item[] = [
    { id: "pea-coat", name: "Oversized Double-Breasted Pea Coat, Black", price: "2.299,90 TL" },
    { id: "baggy-trousers", name: "Baggy Fit Trousers, Black", price: "1.299,90 TL" },
    { id: "wool-coat", name: "Oversized Italian Wool Coat, Black", price: "2.199,90 TL" },
    { id: "henley-jumper", name: "Soft Henley Jumper, Ecru", price: "1.699,90 TL" },
    { id: "polo-jumper", name: "Oversized Embroidered Polo Jumper, Black", price: "1.499,90 TL" },
    { id: "relaxed-trousers-brown", name: "Elastic-Waist Baggy Trousers, Brown", price: "699,00 TL", was: "1.299,90 TL", badge: "-46%" },
    { id: "padded-jacket-navy", name: "Relaxed Padded Jacket, Navy", price: "1.849,90 TL", was: "2.999,90 TL", badge: "-38%" },
    { id: "relaxed-trousers-beige", name: "Elastic-Waist Baggy Trousers, Beige", price: "699,00 TL", was: "1.299,90 TL", badge: "-46%" },
    { id: "padded-jacket-brown", name: "Relaxed Padded Jacket, Brown", price: "1.849,90 TL", was: "2.999,90 TL", badge: "-38%" },
    { id: "chain-bracelet", name: "Fine Chain Bracelet, Silver", price: "99,90 TL" },
    { id: "square-belt", name: "Slim Square-Buckle Belt, Black", price: "249,90 TL" },
    { id: "link-bracelet", name: "Steel Cord Bracelet, Silver", price: "399,90 TL" },
];
const product = (item: Item): DrawerProduct => ({
    ...item,
    url: `?product=${item.id}`,
    image: picture(item.id),
    srcset: srcset(item.id, "jpg"),
    sources: [{ type: "image/avif", srcset: srcset(item.id, "avif") }],
});
const SALE: DrawerShelf = {
    title: "On sale",
    count: 13,
    url: "?shelf=on-sale",
    products: ["relaxed-trousers-brown", "padded-jacket-navy", "relaxed-trousers-beige", "padded-jacket-brown"].map((id) =>
        product(CLOTHES.find((c) => c.id === id)!),
    ),
};

/* ---------- The example page, as the static one ---------- */

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/* Demo only: the shop's pictures wait as long as the made-up server does. On a site, leave
   this out — they come as they come. */
function useHeld(): boolean {
    const [held, setHeld] = useState(true);
    useEffect(() => {
        const timer = setTimeout(setHeld, readWait(), false);
        return () => clearTimeout(timer);
    }, []);
    return held;
}

/* The example's own: the drawer's address takes as long as the box at the top left says;
   missing: another name on every picture's file. */
function useMadeUpAddress(missing: boolean) {
    useEffect(() => {
        const real = window.fetch;
        window.fetch = async (address, ...rest) => {
            await wait(readWait());
            const answer = await real(address, ...rest);
            if (!missing) return answer;
            return new Response((await answer.text()).replaceAll("/images/", "/images/missing-"), answer);
        };
        return () => {
            window.fetch = real;
        };
    }, [missing]);
}

const START = { side: "", lang: "en", products: "address", pictures: "there", cart: "works", lenis: "", bar: "", auto: "", nudge: "" };
type Chosen = typeof START;

function Choice({ label, name, chosen, choose, options }: { label: string; name: keyof Chosen; chosen: Chosen; choose: (name: keyof Chosen, value: string) => void; options: [string, string][] }) {
    return (
        <div className="row" role="group" aria-label={label}>
            <span>{label}</span>
            {options.map(([value, text]) => (
                <button key={value} type="button" aria-pressed={value === chosen[name]} onClick={() => choose(name, value)}>
                    {text}
                </button>
            ))}
        </div>
    );
}

export default function Example() {
    // Kept in this tab: "Start the visit again" keeps the choices.
    const [kept, keep] = useKept("pg-example-product-drawer-in-practice", "{}", "session");
    const chosen: Chosen = { ...START, ...JSON.parse(kept) };
    const choose = (name: keyof Chosen, value: string) => keep(JSON.stringify({ ...chosen, [name]: value }));
    const held = useHeld();
    const [inCart, setInCart] = useState(0);
    const [status, setStatus] = useState("Not opened in this visit.");
    useMadeUpAddress(chosen.pictures === "missing");
    // The same address, answered otherwise: asked again. Not on the first time.
    const pictures = useRef(chosen.pictures);
    useEffect(() => {
        if (pictures.current === chosen.pictures) return;
        pictures.current = chosen.pictures;
        refreshProductDrawer();
    }, [chosen.pictures]);

    // The site's own cart: a promise keeps the button busy.
    const onAdd = useCallback(
        async (item: DrawerProduct) => {
            await wait(700);
            if (chosen.cart === "fails") throw new Error("Out of stock");
            if (chosen.cart === "size") {
                // A site opens its size picker here; false: not added.
                alert(`Choose a size for ${item.name}`);
                return false;
            }
            setInCart((n) => n + 1);
        },
        [chosen.cart],
    );

    useEffect(() => {
        const opened = (e: Event) =>
            setStatus((e as CustomEvent).detail.by === "itself" ? "Opened by itself." : "Opened by you: it will not open by itself in this visit.");
        const closed = (e: Event) => setStatus((e as CustomEvent).detail.by === "itself" ? "Closed: it does not open by itself for 7 days." : "Closed.");
        document.addEventListener("pg-product-drawer:open", opened);
        document.addEventListener("pg-product-drawer:close", closed);
        return () => {
            document.removeEventListener("pg-product-drawer:open", opened);
            document.removeEventListener("pg-product-drawer:close", closed);
        };
    }, []);

    // The checkout: quiet there.
    const [off, setOff] = useState(false);
    useEffect(() => setOff(new URLSearchParams(location.search).has("off")), []);
    useEffect(() => {
        document.body.toggleAttribute("data-pg-product-drawer-off", off);
        return () => document.body.removeAttribute("data-pg-product-drawer-off");
    }, [off]);

    const tr = chosen.lang === "tr";
    const file = `${REPO}${tr ? "drawer.tr.json" : "drawer.json"}`;
    const src = {
        address: file,
        failing: `${REPO}nothing.json`,
        empty: 'data:application/json,{"shelves":[]}',
        written: undefined,
    }[chosen.products];

    return (
        <>
            <DemoWait />
            <LoadingLine />
            <PlusGuard onAdd={onAdd} />
            {!chosen.lenis && <SmoothScroll />}
            {!chosen.bar && <Bar />}
            <div className="pg-body">
                <div className="pg-bodyUp">
                    <main className="page">
                        <header className="intro">
                            <h1>product-drawer</h1>
                            <p>
                                A tab at the edge of the screen opens a drawer of the shop&apos;s products: shelves to swipe,
                                add to cart on each card. Press the tab with the bag — or the button below.
                            </p>
                            <SchemeSwitch />
                        </header>

                        {off && (
                            <p className="notice">
                                This is the checkout: <code>data-pg-product-drawer-off</code> is on the page, so the drawer does
                                not open by itself and the tab does not sway. A press still opens it.{" "}
                                <a href="?">Back to the shop</a>
                            </p>
                        )}

                        <section aria-labelledby="drawer-title">
                            <h2 id="drawer-title">The drawer</h2>
                            <p>
                                On a phone it comes from the bottom; from 48rem on it floats at its side. The page behind stays
                                where it is; the ×, Escape and a press outside close it. The products are asked for when it
                                first opens — grey cards until they come, and a shine on each picture until its file is there.
                            </p>
                            <Choice label="Side" name="side" chosen={chosen} choose={choose} options={[["", "Left"], ["right", "Right"]]} />
                            <Choice label="Language" name="lang" chosen={chosen} choose={choose} options={[["en", "English"], ["tr", "Türkçe"]]} />
                            <Choice
                                label="Products"
                                name="products"
                                chosen={chosen}
                                choose={choose}
                                options={[["address", "From an address"], ["written", "Written in the page"], ["failing", "The address fails"], ["empty", "It has none"]]}
                            />
                            <Choice label="Their pictures" name="pictures" chosen={chosen} choose={choose} options={[["there", "There"], ["missing", "Can't be had"]]} />
                            <Choice label="Add to cart" name="cart" chosen={chosen} choose={choose} options={[["works", "Works"], ["fails", "Fails"], ["size", "Asks for a size first"]]} />
                            <Choice label="Smooth scroll" name="lenis" chosen={chosen} choose={choose} options={[["", "With Lenis"], ["off", "Without Lenis"]]} />
                            <Choice label="Scrollbar" name="bar" chosen={chosen} choose={choose} options={[["", "Our scrollbar"], ["off", "The browser's"]]} />
                            <div className="row">
                                <button type="button" className="act" onClick={() => openProductDrawer()}>
                                    Open it now
                                </button>
                                <span>Cart: {inCart}</span>
                            </div>
                        </section>

                        <section aria-labelledby="itself-title">
                            <h2 id="itself-title">By itself</h2>
                            <p>
                                Off unless you ask for it. On, it opens once in a visit, when enough time has passed <em>and</em>{" "}
                                enough of the page has been read; closed, it does not come back by itself for 7 days. Never on a
                                phone, over another window, while you type, or in the checkout. A visitor who opened it already
                                is left alone.
                            </p>
                            <Choice
                                label="Opens"
                                name="auto"
                                chosen={chosen}
                                choose={choose}
                                options={[["", "Only when pressed"], ["quick", "The example's: 5 s and 25% read"], ["site", "A site's: 20 s and 50% read"]]}
                            />
                            <Choice label="The tab sways" name="nudge" chosen={chosen} choose={choose} options={[["", "After 8 s"], ["3", "After 3 s"], ["none", "Never"]]} />
                            <div className="row">
                                <button
                                    type="button"
                                    onClick={() => {
                                        resetProductDrawer();
                                        location.reload();
                                    }}
                                >
                                    Start the visit again
                                </button>
                                <a href="?off">The checkout — it stays quiet</a>
                            </div>
                            <p className="status">{status}</p>
                        </section>

                        <section aria-labelledby="shop-title">
                            <h2 id="shop-title">The shop</h2>
                            <ul className="clothes" aria-busy={held || undefined}>
                                {CLOTHES.map((c) => (
                                    <li key={c.id}>
                                        <a href={`?product=${c.id}`}>
                                            <span className="pg-imageGroup" data-pg-image-frame="" data-pg-skeleton="">
                                                <picture>
                                                    <source type="image/avif" srcSet={held ? undefined : srcset(c.id, "avif")} sizes={SHOP} />
                                                    <img data-pg-image="" src={held ? undefined : picture(c.id)} srcSet={held ? undefined : srcset(c.id, "jpg")} sizes={SHOP} width={400} height={600} alt="" loading="lazy" />
                                                </picture>
                                            </span>
                                            <span>
                                                {c.name}
                                                <br />
                                                <small>{c.price}</small>
                                            </span>
                                        </a>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    </main>
                </div>
                <div className="pg-bodyDown">
                    <footer className="foot">@plusguard/product-drawer</footer>
                </div>
            </div>

            <ProductDrawer
                name="picks"
                title={tr ? "Öneriler" : "Suggestions"}
                close={tr ? "Kapat" : "Close"}
                side={chosen.side as "" | "right"}
                lang={chosen.lang}
                src={src}
                bar={!chosen.bar}
                data-pg-product-drawer-auto={chosen.auto ? "" : undefined}
                data-pg-product-drawer-auto-after={chosen.auto === "quick" ? "5" : undefined}
                data-pg-product-drawer-auto-scroll={chosen.auto === "quick" ? "25" : undefined}
                data-pg-product-drawer-nudge={chosen.nudge || undefined}
            >
                <Shelf {...SALE} />
            </ProductDrawer>
        </>
    );
}

/* ---------- The example's own: choices kept in the browser ---------- */

function useKept(key: string, fallback: string, where: "local" | "session" = "local") {
    const value = useSyncExternalStore(
        listen,
        () => (where === "local" ? localStorage : sessionStorage).getItem(key) || fallback,
        () => fallback,
    );
    const set = (next: string) => {
        (where === "local" ? localStorage : sessionStorage).setItem(key, next);
        dispatchEvent(new Event("pg-example:kept"));
    };
    return [value, set] as const;
}
function listen(changed: () => void) {
    addEventListener("storage", changed);
    addEventListener("pg-example:kept", changed);
    return () => {
        removeEventListener("storage", changed);
        removeEventListener("pg-example:kept", changed);
    };
}

function SchemeSwitch(): ReactNode {
    const [choice, setChoice] = useKept("pg-example-scheme", "system");
    // Before the paint, not after it: no flash of the other one.
    useLayoutEffect(() => {
        const system = matchMedia("(prefers-color-scheme: dark)");
        const apply = () => {
            const dark = choice === "dark" || (choice === "system" && system.matches);
            document.documentElement.dataset.scheme = dark ? "dark" : "light";
        };
        apply();
        system.addEventListener("change", apply);
        return () => system.removeEventListener("change", apply);
    }, [choice]);
    return (
        <div className="scheme" role="group" aria-label="Colour scheme">
            {["system", "light", "dark"].map((c) => (
                <button key={c} type="button" aria-pressed={c === choice} onClick={() => setChoice(c)}>
                    {c[0].toUpperCase() + c.slice(1)}
                </button>
            ))}
        </div>
    );
}
