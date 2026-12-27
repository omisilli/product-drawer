# product-drawer

A tab at the edge of the screen opens a drawer of the shop's products:
shelves to swipe — best sellers, on sale, new in, complete the look — with
add to cart on each card. From any page, without leaving it.

Which products, and the cart, are the site's own. The drawer is a panel of
[sidebar](https://github.com/omisilli/sidebar), opened by
[target-functions](https://github.com/omisilli/target-functions); it opens
by itself only if you ask for it.

```sh
npm install @plusguard/product-drawer @plusguard/sidebar @plusguard/target-functions @plusguard/skeleton
```

```ts
import { initSidebar } from "@plusguard/sidebar";
import { initTargetFunctions } from "@plusguard/target-functions";
import { initProductDrawer } from "@plusguard/product-drawer";
import "@plusguard/target-functions/index.css";
import "@plusguard/sidebar/index.css";
import "@plusguard/skeleton/index.css";
import "@plusguard/product-drawer/index.css";

initSidebar();
initTargetFunctions();
initProductDrawer({ onAdd: (product) => addToCart(product.id) });
```

`skeleton` is optional: without it the waiting cards and pictures are plain grey boxes.

Without a build step:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@plusguard/target-functions@3.3.2/index.css" />
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@plusguard/sidebar@1.1.0/index.css" />
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@plusguard/skeleton@2.0.3/index.css" />
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@plusguard/product-drawer@1.1.0/index.css" />
<script type="module">
    import { initSidebar } from "https://cdn.jsdelivr.net/npm/@plusguard/sidebar@1.1.0/dist/index.js";
    import { initTargetFunctions } from "https://cdn.jsdelivr.net/npm/@plusguard/target-functions@3.3.2/dist/index.js";
    import { initProductDrawer } from "https://cdn.jsdelivr.net/npm/@plusguard/product-drawer@1.1.0/dist/index.js";
    initSidebar();
    initTargetFunctions();
    initProductDrawer({ onAdd: (product) => addToCart(product.id) });
</script>
```

## What it does

- **A tab** at the edge of the screen, left or right, on every page. Once in
  a visit it sways a little, to be noticed.
- **A drawer.** On a phone from the bottom; from 48rem on it floats at its
  side. The page behind stays where it is — with Lenis too. The ×, Escape
  and a press outside close it.
- **Shelves.** A title, how many there are, a row of cards, "See all". A
  finger swipes a row; a mouse drags it or presses its arrows, which a row
  that fits doesn't have.
- **Cards.** Picture, badge, name, old and new price, and add to cart: the
  button waits while the site adds, then shows a tick — or a cross.
- **Products from an address**, asked for only when the drawer first opens,
  with grey cards in the same places until they come. Or written in the page.
- **Pictures come whole.** Each one's box shines until its file is there; one
  that can't be had leaves the box plain. AVIF and smaller sizes, if the
  address sends them.
- **By itself, if you ask:** after a while *and* once enough of the page has
  been read, once a visit; closed, not again for a week. Never on a phone,
  over another window, while something is typed, or in the checkout.
- **English and Turkish** words built in; any of them can be changed.

## What it was made from

| | What we took from it |
| --- | --- |
| [Abluka](https://www.ablukaonline.com.tr/)'s "Öneriler" panel | The tab at the edge, the floating panel, the four shelves, two cards and the start of a third, the round bag button on the picture |
| `promo`'s `openPicks` | What not to put here: that is a campaign's window. This is a part of the shop, there on every page, so it is a package of its own and doesn't need `promo` |
| [WAI-ARIA: Dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) | Focus goes in, stays in and comes back; Escape closes |

## The markup

The tab, the drawer and its backdrop, near the end of `<body>`. `picks` is
the drawer's name — any one word, without a `-`:

```html
<button type="button" data-pg-product-drawer-tab data-pg-target-functions="open-picks"
        aria-controls="picks" aria-haspopup="dialog" aria-label="Suggestions">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8h12l1 12H5L6 8Z" /><path d="M9 10V7a3 3 0 0 1 6 0v3" /></svg>
</button>

<aside id="picks" data-pg-product-drawer data-pg-product-drawer-src="/api/drawer"
       data-pg-target="picks" data-pg-target-active="false" data-pg-target-scroll-lock="true"
       data-pg-sidebar data-lenis-prevent role="dialog" aria-labelledby="picks-title">
    <div data-pg-sidebar-up>
        <h2 id="picks-title">Suggestions</h2>
        <button type="button" data-pg-product-drawer-close data-pg-target-functions="close-picks" aria-label="Close">×</button>
    </div>
    <div data-pg-sidebar-main data-pg-product-drawer-shelves></div>
</aside>
<div data-pg-target="picks" data-pg-target-active="false" data-pg-target-functions="close-picks"
     data-pg-sidebar-backdrop data-pg-product-drawer-backdrop></div>
```

- **At the right:** `data-pg-product-drawer="right"` on the drawer and
  `data-pg-product-drawer-tab="right"` on the tab.
- **Words on the tab** go beside the icon; then it needs no `aria-label`.
- **Another button** — in the header, on a product's page — opens it with
  the same `data-pg-target-functions="open-picks"`. The tab may be left out.
- **A floor at the bottom** that stays, say "Go to cart": sidebar's
  `data-pg-sidebar-down`.

## The products

### From an address

`data-pg-product-drawer-src`. It is asked once, when the drawer first opens
— a visitor who never opens it costs nothing. It answers with JSON:

```json
{
    "shelves": [
        {
            "title": "On sale",
            "count": 13,
            "url": "/sale",
            "products": [
                {
                    "id": 42,
                    "name": "Relaxed Padded Jacket, Navy",
                    "url": "/relaxed-padded-jacket-navy",
                    "image": "/images/relaxed-padded-jacket-navy.jpg",
                    "srcset": "/images/relaxed-padded-jacket-navy-240.jpg 240w, /images/relaxed-padded-jacket-navy.jpg 400w",
                    "sources": [
                        {
                            "type": "image/avif",
                            "srcset": "/images/relaxed-padded-jacket-navy-240.avif 240w, /images/relaxed-padded-jacket-navy.avif 400w"
                        }
                    ],
                    "price": "1.849,90 TL",
                    "was": "2.999,90 TL",
                    "badge": "-38%"
                }
            ]
        }
    ]
}
```

| Of a shelf | |
| --- | --- |
| `title`, `products` | One without products is left out |
| `count` | How many there are in all — "13 products". Without it, as many as were sent |
| `note` | In place of the count: "Just arrived" |
| `url` | "See all" goes there; without it, no link |

| Of a product | |
| --- | --- |
| `id`, `name` | Given back to `onAdd` |
| `url`, `image`, `alt` | The name is beside the picture, so `alt` is empty unless given |
| `srcset` | Optional: the picture in its sizes, so a phone takes the small one |
| `sources` | Optional: lighter formats, each `type`, `srcset` and, if need be, `media`: a `<picture>`'s `<source>`s |
| `sizes` | How wide it is shown. A card's own width, `(min-width: 48rem) 10rem, 38vw`: give it if you change `--pg-product-drawer-card` or the drawer's width |
| `price`, `was`, `badge` | As they should read: the site knows its currency, its rounding and its tax |
| `add` | `false`: no add to cart on this one |

If it fails, the drawer says so, with a "Try again"; with no shelves, that
there is nothing to show. Everything is written as text, never as HTML.

### Written in the page

Leave `-src` out and write the shelves into the middle floor:

```html
<div data-pg-sidebar-main>
    <section data-pg-product-drawer-shelf>
        <p data-pg-product-drawer-note>13 products</p>
        <h3 data-pg-product-drawer-title>On sale</h3>
        <button type="button" data-pg-product-drawer-previous aria-label="Previous products: On sale">‹ svg</button>
        <button type="button" data-pg-product-drawer-next aria-label="More products: On sale">› svg</button>
        <ul data-pg-product-drawer-row>
            <li data-pg-product-drawer-card>
                <a data-pg-product-drawer-link href="/relaxed-padded-jacket-navy">
                    <span data-pg-product-drawer-image class="pg-imageGroup"><img src="…" alt="" loading="lazy" /></span>
                    <span data-pg-product-drawer-badge>-38%</span>
                    <span data-pg-product-drawer-name>Relaxed Padded Jacket, Navy</span>
                    <span data-pg-product-drawer-prices>
                        <s data-pg-product-drawer-was>2.999,90 TL</s>
                        <span data-pg-product-drawer-price>1.849,90 TL</span>
                    </span>
                </a>
                <button type="button" data-pg-product-drawer-add value="42" aria-label="Add Relaxed Padded Jacket, Navy to cart">bag svg</button>
            </li>
        </ul>
        <a data-pg-product-drawer-all href="/sale" aria-label="See all: On sale">See all</a>
    </section>
</div>
```

The static example has it whole, svgs too. `onAdd` gets the product read from
its card, its `id` from the button's `value`. The pictures are yours here:
`<picture>`, and [`@plusguard/image`](https://github.com/omisilli/image) for
the grey until they come.

## Add to cart

The site's own cart, in `onAdd`:

```ts
initProductDrawer({
    async onAdd(product, button) {
        const response = await fetch("/api/cart", { method: "POST", body: JSON.stringify({ id: product.id }) });
        if (!response.ok) throw new Error();
        // …and the count in the header, the site's own.
    },
});
```

| `onAdd` | The button |
| --- | --- |
| Returns a promise | Waits; a second press does nothing |
| Done | A tick for 2 seconds; "… added to cart" is read out |
| Throws, or rejects | A cross for 2 seconds; "… could not be added" is read out |
| Returns `false` | The bag again, nothing said: the site asks for a size first, say |

Without `onAdd`, cards from an address have no such button.

## By itself

Off. A window nobody asked for costs a shop more than it brings if it comes
too early; search engines, too, mark down pages covered by one on a phone.
So to have it, say so on the drawer:

```html
<aside data-pg-product-drawer data-pg-product-drawer-auto …>
```

It then opens when **all** of these hold:

- 20 seconds have passed on this page, counted only while the tab is seen —
  `-auto-after`;
- half of the page has been read — `-auto-scroll`;
- the drawer has not been open in this visit, by itself or by a press;
- one that opened by itself was not closed in the last 7 days — `-auto-days`;
- it is not a phone: at least 48rem wide and 30rem tall;
- no other window is open: a dialog, a menu that locks the page, a cookie
  notice that says it is a dialog;
- nothing is being typed;
- `data-pg-product-drawer-off` is nowhere on the page. Put it on the cart's
  and the checkout's `<body>`. The tab doesn't sway there either; a press
  still opens the drawer.

Another moment — leaving the page, a product put in the cart — is yours:
`openProductDrawer()` from code. With [promo](https://github.com/omisilli/promo),
whose triggers know when someone is leaving:

```ts
import { whenExitIntent, shouldShowPromo } from "@plusguard/promo";

if (shouldShowPromo("drawer")) whenExitIntent(() => openProductDrawer());
```

## CSS variables

On the drawer, the tab, or above them; media queries welcome.

| Variable | Default | |
| --- | --- | --- |
| `--pg-product-drawer-width` | `25rem` | From 48rem on |
| `--pg-product-drawer-height` | `85dvh` | On a phone |
| `--pg-product-drawer-inset` | `1rem` | Off the edges, from 48rem on. `0px`: against them |
| `--pg-product-drawer-radius` | `1.25rem` | Its corners |
| `--pg-product-drawer-pad` | `1.25rem` | Room at its sides |
| `--pg-product-drawer-card` | `42%` | A card's width: two and the start of a third, so it is seen there is more |
| `--pg-product-drawer-gap` | `0.75rem` | Between cards |
| `--pg-product-drawer-ratio` | `2 / 3` | The pictures': the ratio is the box's, the picture fills it |
| `--pg-product-drawer-ground` | `Canvas` | The drawer's ground |
| `--pg-product-drawer-ink` | `CanvasText` | Its words |
| `--pg-product-drawer-accent` | `#c6030f` | The badge, and what failed |
| `--pg-product-drawer-tab-ground` | `CanvasText` | The tab |
| `--pg-product-drawer-tab-ink` | `Canvas` | What is on it |
| `--pg-product-drawer-tab-top` | `50%` | Where it is on the edge |

`Canvas` and `CanvasText` follow the page's `color-scheme`, so light and dark
work without a setting. The motion, the shade behind and the layer are
sidebar's: `--pg-sidebar-duration`, `--pg-sidebar-shade`, `--pg-sidebar-layer`.

## Attributes

On the drawer:

| Attribute | |
| --- | --- |
| `data-pg-product-drawer` | It is one. `right`: from the right; otherwise from the left |
| `-src` | The products' address |
| `-auto` | It may open by itself |
| `-auto-after` | Seconds first. `20` |
| `-auto-scroll` | How much of the page first, in percent. `50` |
| `-auto-days` | Days without, after one that opened by itself was closed. `7` |
| `-nudge` | Seconds until the tab sways, once a visit, unless the drawer has been open. `8`; `none`: never |
| `-text-…` | Its words: `count` (`{count} products`), `all`, `add` (`Add {product} to cart`), `added`, `notadded`, `previous`, `next`, `failed`, `retry`, `empty` |

The words are in the language of the nearest `lang`: Turkish for `tr`,
otherwise English.

Elsewhere:

| Attribute | On |
| --- | --- |
| `-tab` | The button at the edge. `right`: at the right |
| `-close` | The × |
| `-shelves` | The middle floor: the shelves from the address go in it |
| `-backdrop` | The backdrop, beside sidebar's own |
| `-off` | Anything on a page where it should stay quiet: the cart, the checkout |

Written by the package, for your CSS: `-state` on the drawer (`loading`,
`ready`, `empty`, `failed`) and on an add button (`busy`, `added`,
`notadded`); `-image` on a picture's box from the address (`waiting`, `failed`,
or empty: there); `-fits` on a shelf whose cards all fit; `-dragging` on a row.

## From code

```ts
import { openProductDrawer, closeProductDrawer, refreshProductDrawer, resetProductDrawer } from "@plusguard/product-drawer";

openProductDrawer();         // now, whatever its rules say
closeProductDrawer();
refreshProductDrawer();      // ask the address again: now if open, or the next time it opens
resetProductDrawer();        // forget this visit and the closing — for trying it out
```

With several on a page, the first three take a name: `openProductDrawer("picks")`.
`refreshProductDrawer` is for shelves that change: another language, a "complete
the look" that follows the cart.

The drawer sends `pg-product-drawer:open` and `pg-product-drawer:close`, which
bubble; `event.detail.by` is `"visitor"` or `"itself"` — for the site's
statistics.

What is remembered is in the browser only: `pg-product-drawer-visit` (session
storage) and `pg-product-drawer-closed` (local storage: when one that opened
by itself was closed).

## React (Next)

Mount the inits once, high in the tree; the drawer is markup. JSX writes
`data-pg-target-active="false"` and leaves it: from then on target-functions
owns it.

```tsx
"use client";

useEffect(() => {
    const stops = [initSidebar(), initTargetFunctions(), initProductDrawer({ onAdd })];
    return () => stops.reverse().forEach((stop) => stop());
}, []);
```

With `-src` the package fills the middle floor: render nothing in it. Or leave
`-src` out and render the shelves yourself, on the server too. Both, as
components, are in [`examples/react/Example.tsx`](examples/react/Example.tsx).

## Accessibility

- A dialog with a title: `role="dialog"`, `aria-modal` while it is open.
- Opened by a press, the focus goes to the ×; opened by itself, to the
  drawer. Tab stays inside; closed, the focus goes back to the button that
  opened it.
- The shelves are headings and lists; each arrow and "See all" says which
  shelf it is of, each add button which product.
- What add to cart did is read out.
- Less motion: the tab doesn't sway, the drawer doesn't slide, the rows jump
  instead of gliding.

## Example

[`examples/static/index.html`](examples/static/index.html) and the same page
in React, with a switch for each setting: the side, the language, the
products (an address, a slow one, one that fails, one with none, written in
the page), their pictures (there, can't be had), the cart (works, fails, asks for a size), Lenis, opening by itself,
the tab's sway. The pictures are Abluka's.

## In practice, with our other packages

The same page as we would build it on a site:
[`examples/in-practice/static`](examples/in-practice/static/index.html),
[`examples/in-practice/react`](examples/in-practice/react/Example.tsx), and
the look they share, [`example.css`](examples/in-practice/example.css).

| Package                   | Does there                                                                |
| ------------------------- | ------------------------------------------------------------------------- |
| target-functions, sidebar | Open and close the drawer; where it comes from, and its floors            |
| skeleton                  | A shine over each picture's box; the drawer's cards until they come       |
| image                     | The shop's pictures: grey until the file is there, and so if it fails     |
| loading-progress          | The line at the top: the page opened, the drawer asking for its products  |
| scrollbar, Lenis          | The page's scroll and its bar, and a bar in the drawer; can be left out   |

The shop's words are never grey: they are in the page's HTML, as a search
engine reads them. The line runs over the drawer while its `-state` is
`loading` and it is open; closed before that, it ends. The box at the top left
is the demo's: how long the made-up server takes.

## Licence

MIT
