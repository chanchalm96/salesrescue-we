import { APP_THEME_KEY, IN_APP_JS, LOCALE_KEY } from "@/components/dashboard/pref-keys";

export const SITE_THEME_KEY = "sr-site-theme:v1";

/** Runs before first paint so a saved dark theme or English never flashes the default. */
export const siteBootScript = `(function(){var r=document.documentElement;try{var t=localStorage.getItem(${IN_APP_JS}?"${APP_THEME_KEY}":"${SITE_THEME_KEY}");var l=localStorage.getItem("${LOCALE_KEY}");r.setAttribute("data-site-theme",t==="dark"?"dark":"light");r.setAttribute("data-sr-locale",l==="en"?"en":"bn");r.lang=l==="en"?"en":"bn";}catch(e){r.setAttribute("data-site-theme","light");}})();`;
