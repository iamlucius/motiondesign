/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Set to "lemonsqueezy" in the build you sell; leave unset for your own copy (no licensing). */
  readonly VITE_LICENSING?: string;
  /** Licence API base. Default "/api/licenses" (the same-origin proxy in functions/). */
  readonly VITE_LICENSE_ENDPOINT?: string;
  /** Your Lemon Squeezy store id — keys from other stores are rejected. */
  readonly VITE_LS_STORE_ID?: string;
  /** Allowed Lemon Squeezy product id(s), comma-separated. */
  readonly VITE_LS_PRODUCT_ID?: string;
  /** Checkout link shown on the "Buy a licence" button. */
  readonly VITE_BUY_URL?: string;
  readonly VITE_PRODUCT_NAME?: string;
  /** Business details used in the legal pages. */
  readonly VITE_BUSINESS_NAME?: string;
  readonly VITE_CONTACT_EMAIL?: string;
  readonly VITE_LEGAL_UPDATED?: string;
  /** Set to "true" once a professional has reviewed the legal pages (hides the draft banner). */
  readonly VITE_LEGAL_REVIEWED?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
