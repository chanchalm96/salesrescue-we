import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { copy, localizeCourierLabel, translateMessage } from "../src/components/dashboard/copy";
import { navLinks } from "../src/lib/content";
import { generateApiKey } from "../src/lib/api-key";
import { maskApiKey, maskSecret } from "../src/lib/api-key-mask";
import { decidePartialCod } from "../src/lib/cod-decision";
import { parseBdCourierPayload, summaryFromStoreHistory, UNVERIFIED_LABEL } from "../src/lib/courier";
import { formatCountLocale, formatPercentLocale, formatTakaLocale, toBanglaDigits } from "../src/lib/locale-format";
import { buildDailyActivity, dhakaTodayKey, emptyPeakGrid, shiftDateKey, weekdayIndex } from "../src/lib/overview-series";
import { normalizeBdPhone } from "../src/lib/phone";
import { supportContacts } from "../src/lib/support";
import { TEST_LEAD_NAME, TEST_LEAD_PHONE } from "../src/lib/test-lead";

function phone(raw: string) {
  const result = normalizeBdPhone(raw);
  assert.equal(result.ok, true, raw);
  if (!result.ok) throw new Error(raw);
  return result.phone;
}

assert.equal(phone("০১৭১১১২৩৪৫৬"), "01711123456");
assert.equal(phone("+8801711-123456"), "01711123456");
assert.equal(phone("8801711123456"), "01711123456");
assert.equal(phone("1711123456"), "01711123456");
assert.equal(phone("(017) 1112-3456"), "01711123456");
assert.equal(phone("+৮৮০১৮১১-১২৩৪৫৬"), "01811123456");
assert.equal(phone("01311123456"), "01311123456");
assert.equal(phone("01911123456"), "01911123456");
assert.equal(normalizeBdPhone("01211123456").ok, false);
assert.equal(normalizeBdPhone("01111123456").ok, false);
assert.equal(normalizeBdPhone("0171112345").ok, false);
assert.equal(normalizeBdPhone("").ok, false);
assert.equal(normalizeBdPhone("abc").ok, false);

const base = {
  blacklisted: false,
  partialCodEnabled: true,
  riskThreshold: 60,
  isDhaka: true,
  dhakaAdvance: 70,
  outsideDhakaAdvance: 130,
  successRatio: null as number | null,
};

const blocked = decidePartialCod({ ...base, blacklisted: true, successRatio: 95 });
assert.equal(blocked.codDecision, "blocked");
assert.equal(blocked.riskLevel, "blocked");
assert.equal(blocked.riskScore, 0);
assert.equal(blocked.advanceRequired, 0);

const riskyDhaka = decidePartialCod({ ...base, successRatio: 40 });
assert.equal(riskyDhaka.codDecision, "partial_cod");
assert.equal(riskyDhaka.riskLevel, "high");
assert.equal(riskyDhaka.advanceRequired, 70);

const riskyOutside = decidePartialCod({ ...base, successRatio: 40, isDhaka: false });
assert.equal(riskyOutside.advanceRequired, 130);

const trusted = decidePartialCod({ ...base, successRatio: 92 });
assert.equal(trusted.codDecision, "full_cod");
assert.equal(trusted.riskLevel, "low");
assert.equal(trusted.advanceRequired, 0);

const medium = decidePartialCod({ ...base, successRatio: 70 });
assert.equal(medium.codDecision, "full_cod");
assert.equal(medium.riskLevel, "medium");

const belowThreshold = decidePartialCod({ ...base, successRatio: 55 });
assert.equal(belowThreshold.codDecision, "partial_cod");
assert.equal(belowThreshold.advanceRequired, 70);

const strictThreshold = decidePartialCod({ ...base, successRatio: 85, riskThreshold: 90 });
assert.equal(strictThreshold.codDecision, "partial_cod");
assert.equal(strictThreshold.advanceRequired, 70);

const equalThreshold = decidePartialCod({ ...base, successRatio: 60 });
assert.equal(equalThreshold.codDecision, "full_cod");

const disabled = decidePartialCod({ ...base, partialCodEnabled: false, successRatio: 20 });
assert.equal(disabled.codDecision, "full_cod");
assert.equal(disabled.riskLevel, "high");

const unverified = decidePartialCod({ ...base, successRatio: null, duplicateWarning: true });
assert.equal(unverified.codDecision, "full_cod");
assert.equal(unverified.riskLevel, "medium");
assert.equal(unverified.riskScore, 50);
assert.equal(unverified.duplicateWarning, true);
assert.equal(unverified.advanceRequired, 0);

const customAdvance = decidePartialCod({
  ...base,
  successRatio: 10,
  isDhaka: false,
  dhakaAdvance: 100,
  outsideDhakaAdvance: 200,
});
assert.equal(customAdvance.advanceRequired, 200);

const emptyHistory = summaryFromStoreHistory({ total: 0, delivered: 0, cancelled: 0 });
assert.equal(emptyHistory.source, "unverified");
assert.equal(emptyHistory.successRatio, null);
assert.equal(emptyHistory.label, UNVERIFIED_LABEL);
assert.deepEqual(emptyHistory.providerBreakdown, {});

const history = summaryFromStoreHistory({ total: 4, delivered: 3, cancelled: 1 });
assert.equal(history.source, "store_history");
assert.equal(history.label, UNVERIFIED_LABEL);
assert.equal(history.successRatio, 75);
assert.deepEqual(Object.keys(history.providerBreakdown), ["store"]);

const live = parseBdCourierPayload({
  status: "success",
  courierData: {
    summary: { total_parcel: 10, success_parcel: 8, cancelled_parcel: 2, success_ratio: 80 },
    pathao: { total_parcel: 10, success_parcel: 8, cancelled_parcel: 2, success_ratio: 80 },
  },
});
assert.ok(live);
assert.equal(live?.source, "bdcourier");
assert.equal(live?.successRatio, 80);
assert.deepEqual(Object.keys(live?.providerBreakdown ?? {}), ["pathao"]);
assert.equal(live?.providerBreakdown.steadfast, undefined);
assert.equal(parseBdCourierPayload({ status: "success" }), null);

const today = "2026-12-18";
assert.equal(weekdayIndex(today), 5);
assert.equal(shiftDateKey(today, -6), "2026-12-12");
const series = buildDailyActivity(today, new Map([["2026-12-18", 4], ["2026-12-16", 1]]));
assert.equal(series.length, 7);
assert.deepEqual(series.map((point) => point.count), [0, 0, 0, 0, 1, 0, 4]);
assert.equal(series[6]?.isToday, true);
assert.equal(series[0]?.isToday, false);
assert.equal(series[6]?.label, "শুক্র");
assert.equal(series.every((point) => point.count >= 0), true);
const blank = buildDailyActivity(today, new Map());
assert.deepEqual(blank.map((point) => point.count), [0, 0, 0, 0, 0, 0, 0]);
const grid = emptyPeakGrid();
assert.equal(grid.length, 7);
assert.equal(grid[0]?.length, 6);
assert.equal(grid.flat().every((count) => count === 0), true);
assert.match(dhakaTodayKey(new Date("2026-12-18T18:30:00Z")), /^\d{4}-\d{2}-\d{2}$/);

assert.equal(supportContacts.whatsappDisplay, "+88 01830 848339");
assert.equal(supportContacts.phoneDisplay, "+88 01830 848339");
assert.equal(supportContacts.whatsappHref, "https://wa.me/8801830848339");
assert.equal(supportContacts.phoneHref, "tel:+8801830848339");
assert.equal(supportContacts.email, "support@salesrescue.com");
assert.equal(supportContacts.emailHref, "mailto:support@salesrescue.com");
assert.equal(supportContacts.hoursBn, "সকাল ১০টা – রাত ১০টা");
assert.equal(supportContacts.hoursEn, "10 AM – 10 PM");
assert.equal(navLinks.some((link) => link.href === "#support" && link.label === "সাপোর্ট"), true);

const homepage = readFileSync(new URL("../src/components/support-section.tsx", import.meta.url), "utf8");
const dashboardSupport = readFileSync(new URL("../src/components/dashboard/support-panel.tsx", import.meta.url), "utf8");
assert.match(homepage, /supportContacts/);
assert.match(dashboardSupport, /supportContacts/);
assert.doesNotMatch(`${homepage}\n${dashboardSupport}`, /01899|01772|bdcourier\.com|purple/i);

assert.equal(formatTakaLocale(1200, "en"), "৳1,200");
assert.equal(formatTakaLocale(1200, "bn"), "৳১,২০০");
assert.equal(formatTakaLocale(0, "bn"), "৳০");
assert.equal(formatCountLocale(0, "en"), "0");
assert.equal(formatCountLocale(0, "bn"), "০");
assert.equal(formatPercentLocale(80, "bn"), "৮০%");
assert.equal(toBanglaDigits("00-04"), "০০-০৪");
assert.equal(localizeCourierLabel(UNVERIFIED_LABEL, "en"), "Store History / Unverified");
assert.equal(localizeCourierLabel(UNVERIFIED_LABEL, "bn"), UNVERIFIED_LABEL);
assert.equal(localizeCourierLabel("লাইভ কুরিয়ার রেশিও 80%", "en"), "Live courier ratio 80%");
assert.equal(localizeCourierLabel("লাইভ কুরিয়ার রেশিও 80%", "bn"), "লাইভ কুরিয়ার রেশিও ৮০%");
assert.equal(translateMessage("কুরিয়ার API সাড়া দেয়নি।", "en"), "The courier API did not respond.");
assert.equal(translateMessage("সেটিংস সেভ হয়েছে।", "bn"), "সেটিংস সেভ হয়েছে।");

function leafKeys(value: unknown, prefix = ""): string[] {
  if (typeof value === "function" || value === null || typeof value !== "object") return [prefix];
  return Object.entries(value).flatMap(([key, child]) => leafKeys(child, prefix ? `${prefix}.${key}` : key));
}
assert.deepEqual(leafKeys(copy.bn).sort(), leafKeys(copy.en).sort());
assert.equal(copy.en.risk.body.includes("Store History / Unverified"), true);
assert.equal(copy.bn.weekdays[5], "শুক্র");
assert.equal(copy.en.weekdays[5], "Fri");

const sampleKey = "sr_8YnABCDEFGHIJKLMNOPQRSTUVWXYZ12";
assert.equal(maskApiKey(sampleKey), `sr_8Yn_${"•".repeat(12)}`);
assert.equal(maskApiKey(sampleKey).includes("ABCDEF"), false);
const snippet = `<script src="https://salesrescue.com/api/snippet/${sampleKey}" defer></script>`;
const maskedSnippet = maskSecret(snippet, sampleKey);
assert.equal(maskedSnippet.includes(sampleKey), false);
assert.match(maskedSnippet, /sr_8Yn_•{12}/);
const webhookPreview = `{"apiKey":"${sampleKey}","phone":"01XXXXXXXXX"}`;
assert.equal(maskSecret(webhookPreview, sampleKey).includes(sampleKey), false);
const freshKey = generateApiKey();
assert.match(freshKey, /^sr_[A-Za-z0-9_-]{32}$/);
assert.equal(maskApiKey(freshKey).startsWith(`${freshKey.slice(0, 6)}_`), true);
assert.equal(maskApiKey(freshKey).includes(freshKey.slice(6)), false);
assert.equal(normalizeBdPhone(TEST_LEAD_PHONE).ok, true);
assert.equal(phone(TEST_LEAD_PHONE), TEST_LEAD_PHONE);
assert.equal(TEST_LEAD_NAME.bn, "টেস্ট লিড (SalesRescue)");
assert.equal(TEST_LEAD_NAME.en, "Test Lead (SalesRescue)");
assert.equal(copy.bn.connections.show, "দেখুন");
assert.equal(copy.bn.connections.hide, "লুকান");
assert.equal(copy.en.connections.show, "Show");
assert.equal(copy.en.connections.hide, "Hide");
assert.equal(copy.bn.connections.regenerate, "নতুন কী তৈরি");
assert.equal(copy.en.connections.regenerate, "Regenerate Key");
assert.equal(copy.bn.connections.testAction, "টেস্ট লিড পাঠান");
assert.equal(copy.en.connections.testAction, "Send Test Lead");
assert.equal(copy.bn.connections.testBody(TEST_LEAD_PHONE).includes(TEST_LEAD_NAME.bn), true);
assert.equal(copy.en.connections.testBody(TEST_LEAD_PHONE).includes(TEST_LEAD_NAME.en), true);
assert.equal(copy.bn.connections.testBody(TEST_LEAD_PHONE).includes("নিজে থেকে কোনো লিড যোগ হয় না"), true);
assert.equal(copy.en.connections.testBody(TEST_LEAD_PHONE).includes("stays at 0"), true);

const connectionsUi = readFileSync(new URL("../src/components/dashboard/connections-tab.tsx", import.meta.url), "utf8");
assert.match(connectionsUi, /clipboard\.writeText\(value\)/);
assert.doesNotMatch(connectionsUi, /writeText\(display/);
assert.match(connectionsUi, /maskApiKey|maskSecret/);
const signup = readFileSync(new URL("../src/app/api/auth/signup/route.ts", import.meta.url), "utf8");
const register = readFileSync(new URL("../src/lib/auth.ts", import.meta.url), "utf8");
assert.doesNotMatch(`${signup}\n${register}`, /test-lead|টেস্ট লিড|INSERT INTO leads/);
const capture = readFileSync(new URL("../src/lib/capture.ts", import.meta.url), "utf8");
assert.match(capture, /source === "test"/);
const sms = readFileSync(new URL("../src/lib/sms.ts", import.meta.url), "utf8");
assert.match(sms, /source IS DISTINCT FROM 'test'/);
const publicHome = readFileSync(new URL("../src/app/page.tsx", import.meta.url), "utf8");
assert.doesNotMatch(publicHome, /regenerate-key|test-lead|maskApiKey/);

console.log("guard tests passed");
