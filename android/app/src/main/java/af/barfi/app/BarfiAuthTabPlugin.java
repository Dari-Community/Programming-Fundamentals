package af.barfi.app;

import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Color;
import android.net.Uri;
import androidx.browser.customtabs.CustomTabColorSchemeParams;
import androidx.browser.customtabs.CustomTabsClient;
import androidx.browser.customtabs.CustomTabsIntent;
import androidx.browser.customtabs.CustomTabsService;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Arrays;
import java.util.List;

/**
 * Opens Google sign-in in a Custom Tab of a browser that has them (src/lib/authTab.ts). A Custom Tab started without a
 * browser package goes to the phone's default browser, and when that browser has no Custom Tabs (Mi Browser on many
 * Xiaomi phones) the sign-in opens as a full browser, away from the app. So: the default browser when it supports
 * Custom Tabs, otherwise a known one (Chrome first), otherwise any browser that has them. Resolves opened: false when
 * none does; the app then falls back to the Browser plugin.
 */
@CapacitorPlugin(name = "BarfiAuthTab")
public class BarfiAuthTabPlugin extends Plugin {

    private static final List<String> PREFERRED = Arrays.asList(
        "com.android.chrome", "com.chrome.beta", "com.chrome.dev", "com.google.android.apps.chrome",
        "com.microsoft.emmx", "com.brave.browser", "com.sec.android.app.sbrowser", "org.mozilla.firefox"
    );

    @PluginMethod
    public void open(PluginCall call) {
        String url = call.getString("url");
        if (url == null || !url.startsWith("https://")) {
            call.reject("An https url is required");
            return;
        }
        String browser = customTabsBrowser();
        JSObject result = new JSObject();
        if (browser == null || getActivity() == null) {
            result.put("opened", false);
            call.resolve(result);
            return;
        }
        try {
            CustomTabsIntent.Builder builder = new CustomTabsIntent.Builder().setShowTitle(true);
            String color = call.getString("toolbarColor");
            if (color != null) {
                builder.setDefaultColorSchemeParams(new CustomTabColorSchemeParams.Builder().setToolbarColor(Color.parseColor(color)).build());
            }
            CustomTabsIntent tab = builder.build();
            tab.intent.setPackage(browser);
            tab.intent.putExtra(Intent.EXTRA_REFERRER, Uri.parse(Intent.URI_ANDROID_APP_SCHEME + "//" + getContext().getPackageName()));
            tab.launchUrl(getActivity(), Uri.parse(url));
            result.put("opened", true);
            result.put("browser", browser);
        } catch (Exception e) {
            result.put("opened", false);
        }
        call.resolve(result);
    }

    /** The package of a browser that supports Custom Tabs, preferring the phone's default browser; null when none. */
    private String customTabsBrowser() {
        String pkg = CustomTabsClient.getPackageName(getContext(), PREFERRED, false);
        if (pkg != null) return pkg;
        PackageManager pm = getContext().getPackageManager();
        List<ResolveInfo> services = pm.queryIntentServices(new Intent(CustomTabsService.ACTION_CUSTOM_TABS_CONNECTION), 0);
        return services.isEmpty() ? null : services.get(0).serviceInfo.packageName;
    }
}
