export declare const VERSION = "1.1.1";
export type DrawerProduct = {
    id: string | number;
    name: string;
    url?: string;
    image?: string;
    /** The same picture in its sizes, as an <img>'s: "coat-240.jpg 240w, coat.jpg 400w". */
    srcset?: string;
    /** And in lighter formats: the first the browser knows is taken. */
    sources?: {
        type?: string;
        media?: string;
        srcset: string;
    }[];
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
/** Open the drawer now — its rules aside. A name, if there are several. */
export declare function openProductDrawer(name?: string): void;
/** Close it. */
export declare function closeProductDrawer(name?: string): void;
/**
 * Ask its address again — another language, a cart that changed: now if it
 * is open, or the next time it opens. For one with -src.
 */
export declare function refreshProductDrawer(name?: string): void;
/** Forget what is remembered: this visit, and that it was closed. */
export declare function resetProductDrawer(): void;
/**
 * The whole page: the drawers on it now, and those rendered later. After
 * initSidebar() and initTargetFunctions(). Returns a function that stops it.
 */
export declare function initProductDrawer(given?: ProductDrawerOptions): () => void;
