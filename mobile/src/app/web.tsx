import { useState } from "react";
import { ActivityIndicator, Linking, View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { WebView, type WebViewNavigation } from "react-native-webview";
import { SITE } from "@/lib/api";
import { currentLocale } from "@/lib/prefs";
import { colors } from "@/lib/theme";

/** Opens a page of the web panel inside the app, logged in with the same cookie. */
export default function WebScreen() {
  const params = useLocalSearchParams<{ path?: string; title?: string }>();
  const path = params.path && params.path.startsWith("/") ? params.path : "/dashboard";
  const url = `${SITE}${path}${path.includes("?") ? "&" : "?"}source=app`;
  const [loading, setLoading] = useState(true);

  // Links that leave salesrescue.com (WhatsApp, phone, Facebook) open in their own apps.
  function shouldLoad(request: WebViewNavigation) {
    if (request.url.startsWith(SITE) || request.url.startsWith("https://www.salesrescue.com")) return true;
    if (request.url.startsWith("about:")) return true;
    void Linking.openURL(request.url);
    return false;
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Stack.Screen options={{ title: params.title ?? "SalesRescue" }} />
      <WebView
        source={{ uri: url }}
        // The app is in Bangla, so the web pages it opens are too.
        injectedJavaScriptBeforeContentLoaded={`try{localStorage.setItem("sr-dashboard-locale:v1","${currentLocale()}")}catch(e){}true;`}
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        domStorageEnabled
        javaScriptEnabled
        setSupportMultipleWindows={false}
        onShouldStartLoadWithRequest={shouldLoad}
        onLoadEnd={() => setLoading(false)}
        pullToRefreshEnabled
        style={{ flex: 1 }}
      />
      {loading ? (
        <View style={{ position: "absolute", inset: 0, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg }}>
          <ActivityIndicator size="large" color={colors.brand} />
        </View>
      ) : null}
    </View>
  );
}
