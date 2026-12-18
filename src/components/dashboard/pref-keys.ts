export const THEME_KEY = "sr-dashboard-theme:v1";
export const LOCALE_KEY = "sr-dashboard-locale:v1";

/** Runs before the dashboard paints so the saved theme is already on <html>. */
export const preferenceBootScript = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");var l=localStorage.getItem("${LOCALE_KEY}");var r=document.documentElement;r.setAttribute("data-sr-theme",t==="light"?"light":"dark");r.setAttribute("data-sr-locale",l==="en"?"en":"bn");}catch(e){var r2=document.documentElement;r2.setAttribute("data-sr-theme","dark");r2.setAttribute("data-sr-locale","bn");}})();`;
