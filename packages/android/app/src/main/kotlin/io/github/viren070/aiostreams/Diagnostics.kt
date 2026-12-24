package io.github.viren070.aiostreams

import android.content.Context
import android.media.MediaCodecInfo
import android.media.MediaCodecList
import android.os.Process
import io.github.viren070.aiostreams.logs.AppLog
import io.github.viren070.aiostreams.playback.Engine

/** Versions, the device and the recent log, for a bug report. */
fun diagnostics(context: Context, engine: Engine, web: String?, server: String?): String = buildString {
    Crashes.head(context).forEach(::appendLine)
    appendLine(Crashes.memoryNow(context))
    Crashes.doingOf(context, Process.myPid())?.let { appendLine("Doing: $it") }
    appendLine("web=\"${web.orEmpty()}\" server=\"${server.orEmpty()}\"")
    appendLine(
        "player=\"${engine.description}\" ffmpeg=${engine.property("ffmpeg-version").orEmpty()} " +
            "hwdec=${engine.property("hwdec-current").orEmpty()}",
    )
    appendLine("stats=${runCatching { engine.stats() }.getOrNull()}")
    appendLine(Crashes.webViewLine(context))
    videoDecoders().forEach(::appendLine)
    appendLine()
    appendLine("App log:")
    AppLog.lines(Crashes.LOG_LINES).forEach(::appendLine)
    appendLine()
    appendLine("System log:")
    SystemLog.lines(Process.myPid()).forEach(::appendLine)
}

/** Each hardware video decoder and the largest picture and 10-bit profiles it takes, as a 4K file needs. */
private fun videoDecoders(): List<String> = runCatching {
    val types = mapOf(
        "video/avc" to "h264", "video/hevc" to "hevc", "video/x-vnd.on2.vp9" to "vp9", "video/av01" to "av1",
        "video/wvc1" to "vc1", "video/x-ms-wmv" to "wmv", "video/mpeg2" to "mpeg2", "video/mp4v-es" to "mpeg4",
        "video/x-vnd.on2.vp8" to "vp8", "video/dolby-vision" to "dolby-vision",
    )
    MediaCodecList(MediaCodecList.REGULAR_CODECS).codecInfos
        .filter { !it.isEncoder && !it.name.startsWith("OMX.google.") && !it.name.startsWith("c2.android.") }
        .flatMap { info ->
            info.supportedTypes.mapNotNull { type ->
                if (!type.startsWith("video/")) return@mapNotNull null
                val short = types[type.lowercase()] ?: type.removePrefix("video/")
                val caps = info.getCapabilitiesForType(type)
                val video = caps.videoCapabilities ?: return@mapNotNull null
                val tenBit = caps.profileLevels.any {
                    it.profile == MediaCodecInfo.CodecProfileLevel.HEVCProfileMain10 && short == "hevc" ||
                        it.profile == MediaCodecInfo.CodecProfileLevel.VP9Profile2 && short == "vp9"
                }
                val uhd = runCatching { video.isSizeSupported(3840, 2160) }.getOrDefault(false)
                "decoder $short ${info.name}: up to ${video.supportedWidths.upper}x${video.supportedHeights.upper}" +
                    ", 4K ${if (uhd) "yes" else "no"}${if (short == "hevc" || short == "vp9") ", 10-bit ${if (tenBit) "yes" else "no"}" else ""}"
            }
        }
}.getOrDefault(emptyList())
