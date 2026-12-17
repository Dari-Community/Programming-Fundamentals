package af.barfi.app;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Lets the web app redraw the home-screen widget after it saved new values (src/lib/widget.ts). */
@CapacitorPlugin(name = "BarfiWidget")
public class BarfiWidgetPlugin extends Plugin {

    @PluginMethod
    public void refresh(PluginCall call) {
        try {
            StreakWidgetProvider.updateAll(getContext());
            call.resolve();
        } catch (Exception e) {
            call.reject("Widget refresh failed", e);
        }
    }
}
