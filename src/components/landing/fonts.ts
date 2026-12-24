import { Anek_Bangla, Hind_Siliguri, Tiro_Bangla } from "next/font/google";

// Only the fonts a page's design uses get downloaded by the visitor's browser.
export const anek = Anek_Bangla({ subsets: ["bengali", "latin"], weight: ["500", "600", "700", "800"], display: "swap", variable: "--lp-display" });
export const hind = Hind_Siliguri({ subsets: ["bengali", "latin"], weight: ["400", "500", "600", "700"], display: "swap", variable: "--lp-body" });
export const tiro = Tiro_Bangla({ subsets: ["bengali", "latin"], weight: ["400"], display: "swap", variable: "--lp-serif" });
