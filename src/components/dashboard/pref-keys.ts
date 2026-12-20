export const THEME_KEY = "sr-dashboard-theme:v1";
/**
 * Theme inside the Android app (login and dashboard alike). Kept apart from the
 * browser's keys because the app shares Chrome's storage; it defaults to light.
 */
export const APP_THEME_KEY = "sr-app-theme:v1";
/** JS expression: true when this page runs inside the app. Usable before installCaptureScript has run. */
export const IN_APP_JS = `(function(){try{return sessionStorage.getItem("sr-in-app")==="1"||new URLSearchParams(location.search).get("source")==="app"||document.referrer.indexOf("android-app://com.salesrescue.app")===0||matchMedia("(display-mode: standalone)").matches}catch(e){return false}})()`;

/** True once installCaptureScript has marked the page as running in the app. */
export function inApp(): boolean {
  return typeof document !== "undefined" && document.documentElement.hasAttribute("data-in-app");
}
export const LOCALE_KEY = "sr-dashboard-locale:v1";

/** Runs before the dashboard paints so the saved theme is already on <html>. */
export const preferenceBootScript = `(function(){try{var a=${IN_APP_JS};var t=localStorage.getItem(a?"${APP_THEME_KEY}":"${THEME_KEY}");var l=localStorage.getItem("${LOCALE_KEY}");var r=document.documentElement;r.setAttribute("data-sr-theme",a?(t==="dark"?"dark":"light"):(t==="light"?"light":"dark"));r.setAttribute("data-sr-locale",l==="en"?"en":"bn");}catch(e){var r2=document.documentElement;r2.setAttribute("data-sr-theme","dark");r2.setAttribute("data-sr-locale","bn");}})();`;

/** Catches Chrome's install offer before React loads, so the "Install app" button can use it. */
export const installCaptureScript = `(function(){try{var q=new URLSearchParams(location.search).get("source")==="app"||document.referrer.indexOf("android-app://com.salesrescue.app")===0||matchMedia("(display-mode: standalone)").matches;if(q)sessionStorage.setItem("sr-in-app","1");if(sessionStorage.getItem("sr-in-app")==="1"){document.documentElement.setAttribute("data-in-app","");if(location.pathname==="/")location.replace("/dashboard");}}catch(e){}window.__srInstall=null;addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__srInstall=e;dispatchEvent(new Event("sr-install-ready"));});addEventListener("appinstalled",function(){window.__srInstall=null;dispatchEvent(new Event("sr-install-ready"));});if("serviceWorker"in navigator){addEventListener("load",function(){navigator.serviceWorker.register("/sw.js",{scope:"/"}).catch(function(){});});}})();`;
