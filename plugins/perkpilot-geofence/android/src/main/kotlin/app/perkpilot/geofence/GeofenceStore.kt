package app.perkpilot.geofence

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar

/** The places + ready-made notification text, kept in the app's private SharedPreferences (never leaves the phone). */
data class Region(val id: String, val lat: Double, val lng: Double, val radiusM: Float, val title: String, val body: String, val route: String)
data class Quiet(val enabled: Boolean, val startHour: Int, val endHour: Int)
data class Config(val regions: List<Region>, val quiet: Quiet, val dedupeMs: Long)

object GeofenceStore {
    private const val PREFS = "perkpilot.geofence.v1"
    private const val KEY_CONFIG = "config"
    private const val KEY_LAST = "lastFired"
    const val DEFAULT_DEDUPE_MS = 4L * 60 * 60 * 1000

    private fun prefs(c: Context) = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun saveRaw(c: Context, json: String) { prefs(c).edit().putString(KEY_CONFIG, json).apply() }
    fun clear(c: Context) { prefs(c).edit().clear().apply() }

    fun load(c: Context): Config? {
        val raw = prefs(c).getString(KEY_CONFIG, null) ?: return null
        return try { parse(JSONObject(raw)) } catch (e: Exception) { null }
    }

    fun parse(o: JSONObject): Config {
        val arr = o.optJSONArray("regions") ?: JSONArray()
        val regions = (0 until arr.length()).map { i ->
            val r = arr.getJSONObject(i)
            Region(r.getString("id"), r.getDouble("lat"), r.getDouble("lng"), r.optDouble("radiusM", 150.0).toFloat(),
                r.optString("title"), r.optString("body"), r.optString("route", "#/which-card"))
        }
        val q = o.optJSONObject("quiet")
        val quiet = Quiet(q?.optBoolean("enabled", true) ?: true, q?.optInt("startHour", 21) ?: 21, q?.optInt("endHour", 8) ?: 8)
        return Config(regions, quiet, o.optInt("dedupeHours", 4) * 60L * 60 * 1000)
    }

    /** Mirrors isQuietHour() in src/lib/nearby/favourites.ts (unit-tested there). */
    fun isQuiet(hour: Int, q: Quiet): Boolean {
        if (!q.enabled || q.startHour == q.endHour) return false
        return if (q.startHour < q.endHour) hour >= q.startHour && hour < q.endHour else hour >= q.startHour || hour < q.endHour
    }

    /** Mirrors dedupeAllows(): at most one alert per store per 4 hours. */
    fun dedupeAllows(last: Long?, now: Long, windowMs: Long) = last == null || now - last >= windowMs || now < last

    /** Records the alert time when it is allowed. Returns whether to show it. */
    @Synchronized
    fun shouldShowAndRecord(c: Context, id: String, cfg: Config, nowMs: Long = System.currentTimeMillis()): Boolean {
        val hour = Calendar.getInstance().apply { timeInMillis = nowMs }.get(Calendar.HOUR_OF_DAY)
        if (isQuiet(hour, cfg.quiet)) return false
        val last = try { JSONObject(prefs(c).getString(KEY_LAST, "{}")!!) } catch (e: Exception) { JSONObject() }
        val prev = if (last.has(id)) last.getLong(id) else null
        if (!dedupeAllows(prev, nowMs, cfg.dedupeMs)) return false
        last.put(id, nowMs)
        prefs(c).edit().putString(KEY_LAST, last.toString()).apply()
        return true
    }
}
