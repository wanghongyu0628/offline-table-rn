package expo.modules.imageannotator

import android.graphics.*
import android.text.TextPaint
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.io.FileOutputStream

/**
 * 图片标注原生模块 — 在图片上绘制矩形框和文字标签
 */
class ImageAnnotatorModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("ExpoImageAnnotator")

    /**
     * 获取图片尺寸（不加载整个 Bitmap 到内存）
     */
    AsyncFunction("getImageSize") { path: String, promise: Promise ->
      try {
        val cleanPath = path.replace("file://", "")
        val options = BitmapFactory.Options().apply {
          inJustDecodeBounds = true
        }
        BitmapFactory.decodeFile(cleanPath, options)
        promise.resolve(mapOf(
          "width" to options.outWidth,
          "height" to options.outHeight,
        ))
      } catch (e: Exception) {
        promise.reject("SIZE_ERROR", e.message ?: "Cannot get image size", e)
      }
    }

    /**
     * 在图片上绘制标注矩形和标签
     * options.inputPath   — 原始图片路径
     * options.outputPath  — 输出路径
     * options.annotations — 标注数组 [{x, y, width, height, color, label, strokeWidth}]
     * options.fontSize    — 标签文字大小（默认 24）
     */
    AsyncFunction("annotateImage") { options: Map<String, Any>, promise: Promise ->
      try {
        val inputPath = (options["inputPath"] as? String)?.replace("file://", "")
          ?: throw IllegalArgumentException("inputPath is required")
        val outputPath = (options["outputPath"] as? String)?.replace("file://", "")
          ?: throw IllegalArgumentException("outputPath is required")
        val annotationsRaw = options["annotations"] as? List<*>
          ?: throw IllegalArgumentException("annotations is required")
        val fontSize = (options["fontSize"] as? Number)?.toInt() ?: 24

        // 加载原图（大图缩放到合理尺寸）
        val boundsOptions = BitmapFactory.Options().apply {
          inJustDecodeBounds = true
        }
        BitmapFactory.decodeFile(inputPath, boundsOptions)

        // 保存原图尺寸（decode 后 outWidth 会被覆盖）
        val realOriginalWidth = boundsOptions.outWidth
        val realOriginalHeight = boundsOptions.outHeight

        val maxDim = 4096
        var sampleSize = 1
        while (boundsOptions.outWidth / sampleSize > maxDim || boundsOptions.outHeight / sampleSize > maxDim) {
          sampleSize *= 2
        }

        val decodeOptions = BitmapFactory.Options().apply {
          inSampleSize = sampleSize
        }
        val originalBitmap = BitmapFactory.decodeFile(inputPath, decodeOptions)
          ?: throw IllegalArgumentException("Cannot decode image")

        // 原图 → 加载的 bitmap 的缩放比（坐标需要除以这个比来适配）
        val scaleX = realOriginalWidth.toFloat() / originalBitmap.width
        val scaleY = realOriginalHeight.toFloat() / originalBitmap.height

        // 创建可变副本用于绘制
        val annotatedBitmap = originalBitmap.copy(Bitmap.Config.ARGB_8888, true)
        val canvas = Canvas(annotatedBitmap)

        // 绘制每个标注
        for (annRaw in annotationsRaw) {
          val ann = annRaw as Map<*, *>
          val rawX = (ann["x"] as? Number)?.toFloat() ?: 0f
          val rawY = (ann["y"] as? Number)?.toFloat() ?: 0f
          val rawW = (ann["width"] as? Number)?.toFloat() ?: 0f
          val rawH = (ann["height"] as? Number)?.toFloat() ?: 0f
          val colorStr = ann["color"] as? String ?: "#FF0000"
          val label = ann["label"] as? String
          val strokeWidth = (ann["strokeWidth"] as? Number)?.toFloat() ?: 4f

          // 缩放坐标到实际 Bitmap 尺寸
          val x = rawX / scaleX
          val y = rawY / scaleY
          val w = rawW / scaleX
          val h = rawH / scaleY

          // 绘制矩形框
          val paint = Paint().apply {
            color = parseColor(colorStr)
            style = Paint.Style.STROKE
            this.strokeWidth = strokeWidth / scaleX
            isAntiAlias = true
          }
          canvas.drawRect(x, y, x + w, y + h, paint)

          // 绘制标签背景和文字
          if (!label.isNullOrEmpty()) {
            val textPaint = TextPaint().apply {
              this.color = Color.WHITE
              this.textSize = fontSize.toFloat() / scaleX
              isAntiAlias = true
              typeface = Typeface.DEFAULT_BOLD
            }

            val textWidth = textPaint.measureText(label)
            val textHeight = textPaint.textSize
            val padding = 4f / scaleX

            // 标签背景（在矩形上方）
            val bgLeft = x
            val bgTop = y - textHeight - padding * 2
            val bgRight = x + textWidth + padding * 2
            val bgBottom = y

            val bgPaint = Paint().apply {
              color = parseColor(colorStr)
              style = Paint.Style.FILL
              isAntiAlias = true
            }
            canvas.drawRect(bgLeft, bgTop, bgRight, bgBottom, bgPaint)

            // 标签文字
            canvas.drawText(label, x + padding, y - padding, textPaint)
          }
        }

        // 保存标注后的图片
        val outFile = File(outputPath)
        outFile.parentFile?.mkdirs()
        FileOutputStream(outFile).use { fos ->
          annotatedBitmap.compress(Bitmap.CompressFormat.JPEG, 90, fos)
        }

        // 回收 Bitmap
        if (annotatedBitmap !== originalBitmap) {
          annotatedBitmap.recycle()
        }
        originalBitmap.recycle()

        promise.resolve("file://${outFile.absolutePath}")
      } catch (e: Exception) {
        promise.reject("ANNOTATE_ERROR", e.message ?: "Unknown error", e)
      }
    }
  }

  /** 解析颜色字符串 */
  private fun parseColor(colorStr: String): Int {
    return try {
      Color.parseColor(colorStr)
    } catch (e: Exception) {
      Color.RED
    }
  }
}
