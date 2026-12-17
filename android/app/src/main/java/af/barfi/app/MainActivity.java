package af.barfi.app;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // The home-screen widget's bridge (src/lib/widget.ts); must be registered before the bridge starts.
        registerPlugin(BarfiWidgetPlugin.class);
        // Google sign-in in a Custom Tab of a browser that has them (src/lib/authTab.ts).
        registerPlugin(BarfiAuthTabPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
