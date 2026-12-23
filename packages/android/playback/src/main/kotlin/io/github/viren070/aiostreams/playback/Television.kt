package io.github.viren070.aiostreams.playback

import android.app.UiModeManager
import android.content.Context
import android.content.pm.PackageManager
import android.content.res.Configuration

/**
 * Whether this device is used as a TV: from across the room, with a remote. Android TV and Google
 * TV say so with their UI mode; projectors and set-top boxes on a launcher of their own (Nebula,
 * many Android boxes) often don't, but declare TV features, or have no touchscreen at all, which
 * leaves a remote, D-pad or controller to steer the app.
 */
object Television {
    @Volatile
    private var known: Boolean? = null

    fun detect(context: Context): Boolean = known ?: read(context.applicationContext).also { known = it }

    private fun read(context: Context): Boolean {
        val ui = context.getSystemService(UiModeManager::class.java)?.currentModeType
        if (ui == Configuration.UI_MODE_TYPE_TELEVISION) return true
        // A watch, a car or a desk dock is no TV, whatever else it lacks.
        if (ui == Configuration.UI_MODE_TYPE_WATCH || ui == Configuration.UI_MODE_TYPE_CAR ||
            ui == Configuration.UI_MODE_TYPE_DESK
        ) {
            return false
        }
        val pm = context.packageManager
        @Suppress("DEPRECATION")
        val television = PackageManager.FEATURE_TELEVISION
        if (pm.hasSystemFeature(PackageManager.FEATURE_LEANBACK) || pm.hasSystemFeature(television)) return true
        // A computer (a Chromebook) without a touchscreen still has its mouse and keyboard.
        if (pm.hasSystemFeature(PC)) return false
        return !pm.hasSystemFeature(PackageManager.FEATURE_TOUCHSCREEN)
    }

    /** PackageManager.FEATURE_PC, from API 27. */
    private const val PC = "android.hardware.type.pc"
}
