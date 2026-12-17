package af.barfi.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

/**
 * Barfi's home-screen widget: the streak (big, with the flame) and the best combo (smaller).
 * The web app writes the values to Capacitor Preferences (SharedPreferences "CapacitorStorage", keys "barfi.widget.*",
 * see src/lib/widget.ts) and asks for a redraw through {@link BarfiWidgetPlugin}. Android also redraws it every
 * 30 minutes, and the streak is worked out from its date here, so a missed day shows even if Barfi was not opened.
 * Tapping the widget opens the app.
 */
public class StreakWidgetProvider extends AppWidgetProvider {

    static final String PREFS = "CapacitorStorage";
    static final String KEY = "barfi.widget.";

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) manager.updateAppWidget(id, build(context));
    }

    /** Redraw every Barfi widget on the home screen. */
    public static void updateAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, StreakWidgetProvider.class));
        if (ids == null || ids.length == 0) return;
        RemoteViews views = build(context);
        for (int id : ids) manager.updateAppWidget(id, views);
    }

    static RemoteViews build(Context context) {
        SharedPreferences p = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        int count = toInt(p.getString(KEY + "streak", "0"));
        int freezes = toInt(p.getString(KEY + "freezes", "0"));
        int combo = toInt(p.getString(KEY + "combo", "0"));
        String last = p.getString(KEY + "streakLast", "");
        String lang = p.getString(KEY + "lang", "");
        String streakLabel = p.getString(KEY + "streakLabel", "");
        String comboLabel = p.getString(KEY + "comboLabel", "");
        String comboWord = p.getString(KEY + "comboWord", "");

        long days = daysSince(last);
        // Same rule as streakOn in src/lib/streak.ts: alive while missed days are covered by shields.
        int streak = (days < 0 || days > 1 + Math.max(0, freezes)) ? 0 : count;
        boolean litToday = days == 0 && streak > 0;
        boolean persian = "fa".equals(lang) || "ps".equals(lang);

        RemoteViews v = new RemoteViews(context.getPackageName(), R.layout.widget_streak);
        v.setTextViewText(R.id.widget_streak, digits(String.valueOf(streak), persian));
        v.setImageViewResource(R.id.widget_flame, litToday ? R.drawable.ic_widget_flame : R.drawable.ic_widget_flame_off);
        if (!streakLabel.isEmpty()) v.setTextViewText(R.id.widget_streak_label, streakLabel);
        String label = comboLabel.isEmpty() ? context.getString(R.string.widget_combo_label) : comboLabel;
        String comboText = label + " " + digits("×" + combo, persian) + (comboWord.isEmpty() || combo == 0 ? "" : " · " + comboWord);
        v.setTextViewText(R.id.widget_combo, comboText);
        v.setContentDescription(R.id.widget_root, digits(String.valueOf(streak), persian) + " " + (streakLabel.isEmpty() ? context.getString(R.string.widget_streak_label) : streakLabel) + ", " + comboText);

        Intent open = new Intent(context, MainActivity.class).setAction(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED);
        PendingIntent pi = PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        v.setOnClickPendingIntent(R.id.widget_root, pi);
        return v;
    }

    /** Whole days from the saved YYYY-MM-DD date to today (phone's calendar), or -1 without one. */
    static long daysSince(String day) {
        if (day == null || day.isEmpty()) return -1;
        try {
            return ChronoUnit.DAYS.between(LocalDate.parse(day), LocalDate.now());
        } catch (Exception e) {
            return -1;
        }
    }

    static int toInt(String s) {
        try { return Math.max(0, Integer.parseInt(s == null ? "0" : s.trim())); } catch (Exception e) { return 0; }
    }

    /** Persian digits for Dari and Pashto, like the app (lib/text.ts fd). */
    static String digits(String s, boolean persian) {
        if (!persian) return s;
        StringBuilder b = new StringBuilder(s.length());
        for (char c : s.toCharArray()) b.append(c >= '0' && c <= '9' ? (char) ('۰' + (c - '0')) : c);
        return b.toString();
    }
}
