package expo.modules.qrscanner

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.ColorMatrix
import android.graphics.ColorMatrixColorFilter
import android.graphics.Matrix
import android.graphics.Paint
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import com.google.mlkit.vision.barcode.BarcodeScanning
import com.google.mlkit.vision.barcode.BarcodeScannerOptions
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.common.InputImage
import java.io.File

/**
 * QR 扫描原生模块 — 直接调 ML Kit，不压缩原图，最大化识别率
 *
 * 策略：
 * 1. 原图直接送入 ML Kit（不缩放）
 * 2. 如果原图太大（>8192），只做最小必要的 inSampleSize
 * 3. 多变体扫描（原图 + 灰度 + 增强对比度），合并去重
 * 4. boundingBox 坐标映射回原图
 */
class QrScannerModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("ExpoQrScanner")

    /**
     * 扫描图片中的所有二维码
     * options.path — 图片文件路径
     * 返回 [{content, format, boundingBox?}]
     */
    AsyncFunction("scanImage") { options: Map<String, Any>, promise: Promise ->
      try {
        val path = (options["path"] as? String)?.replace("file://", "")
          ?: throw IllegalArgumentException("path is required")

        val imgFile = File(path)
        if (!imgFile.exists()) {
          promise.reject("FILE_NOT_FOUND", "Image not found: $path", null)
          return@AsyncFunction
        }

        // 读取原图尺寸
        val boundsOpts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeFile(path, boundsOpts)
        val origW = boundsOpts.outWidth
        val origH = boundsOpts.outHeight

        // 只在超大图时才做最小采样（>8192），3k/4k 图不做任何压缩
        var sampleSize = 1
        while (origW / sampleSize > 8192 || origH / sampleSize > 8192) {
          sampleSize *= 2
        }

        val decodeOpts = BitmapFactory.Options().apply { inSampleSize = sampleSize }
        val bitmap = BitmapFactory.decodeFile(path, decodeOpts)
          ?: throw IllegalArgumentException("Cannot decode image")

        val scaleX = origW.toFloat() / bitmap.width
        val scaleY = origH.toFloat() / bitmap.height

        // 构建多变体
        val variants = mutableListOf<Pair<String, Bitmap>>()
        variants.add("Original" to bitmap)
        try { variants.add("Grayscale" to toGrayscale(bitmap)) } catch (_: Exception) {}
        try { variants.add("Contrast" to enhanceContrast(bitmap)) } catch (_: Exception) {}

        val scannerOpts = BarcodeScannerOptions.Builder()
          .setBarcodeFormats(Barcode.FORMAT_QR_CODE)
          .build()

        val merged = mutableMapOf<String, Map<String, Any?>>()

        fun scanVariant(index: Int, onComplete: () -> Unit) {
          if (index >= variants.size) {
            onComplete()
            return
          }

          val (desc, bmp) = variants[index]
          val image = InputImage.fromBitmap(bmp, 0)
          val scanner = BarcodeScanning.getClient(scannerOpts)

          scanner.process(image)
            .addOnSuccessListener { barcodes ->
              try {
                for (barcode in barcodes) {
                  val value = barcode.displayValue ?: barcode.rawValue ?: continue
                  if (value.isEmpty() || merged.containsKey(value)) continue

                  val bbox = barcode.boundingBox
                  val bboxMap = if (bbox != null && !desc.startsWith("Rotated")) {
                    mapOf(
                      "left" to (bbox.left * scaleX).toInt(),
                      "top" to (bbox.top * scaleY).toInt(),
                      "right" to (bbox.right * scaleX).toInt(),
                      "bottom" to (bbox.bottom * scaleY).toInt(),
                    )
                  } else null

                  merged[value] = mapOf(
                    "content" to value,
                    "format" to "QR_CODE",
                    "boundingBox" to bboxMap,
                  )
                }
                android.util.Log.d("ExpoQrScanner", "$desc: found ${barcodes.size}, merged total: ${merged.size}")
              } catch (e: Exception) {
                android.util.Log.e("ExpoQrScanner", "Error in $desc", e)
              } finally {
                scanner.close()
              }
              scanVariant(index + 1, onComplete)
            }
            .addOnFailureListener { e ->
              android.util.Log.e("ExpoQrScanner", "Scan failed: $desc", e)
              scanner.close()
              scanVariant(index + 1, onComplete)
            }
        }

        scanVariant(0) {
          // 回收 bitmap
          variants.forEach { (_, bmp) ->
            if (!bmp.isRecycled) bmp.recycle()
          }

          val results = merged.values.map { m ->
            val map = mutableMapOf<String, Any?>(
              "content" to m["content"],
              "format" to m["format"],
            )
            (m["boundingBox"] as? Map<*, *>)?.let { bbox ->
              val bboxMap = mutableMapOf<String, Int>()
              bbox.forEach { (k, v) -> if (k is String && v is Int) bboxMap[k] = v }
              if (bboxMap.isNotEmpty()) map["boundingBox"] = bboxMap
            }
            map
          }

          android.util.Log.d("ExpoQrScanner", "Final result: ${results.size} unique QR codes")
          promise.resolve(results)
        }
      } catch (e: Exception) {
        promise.reject("SCAN_ERROR", e.message ?: "Unknown error", e)
      }
    }
  }

  /** 灰度转换 */
  private fun toGrayscale(bitmap: Bitmap): Bitmap {
    val out = Bitmap.createBitmap(bitmap.width, bitmap.height, bitmap.config ?: Bitmap.Config.ARGB_8888)
    val canvas = Canvas(out)
    val paint = Paint().apply {
      colorFilter = ColorMatrixColorFilter(ColorMatrix().apply { setSaturation(0f) })
    }
    canvas.drawBitmap(bitmap, 0f, 0f, paint)
    return out
  }

  /** 增强对比度 */
  private fun enhanceContrast(bitmap: Bitmap): Bitmap {
    val out = Bitmap.createBitmap(bitmap.width, bitmap.height, bitmap.config ?: Bitmap.Config.ARGB_8888)
    val canvas = Canvas(out)
    val scale = 1.5f
    val translate = (-.5f * scale + .5f) * 255f
    val cm = ColorMatrix(floatArrayOf(
      scale, 0f, 0f, 0f, translate,
      0f, scale, 0f, 0f, translate,
      0f, 0f, scale, 0f, translate,
      0f, 0f, 0f, 1f, 0f,
    ))
    val paint = Paint().apply { colorFilter = ColorMatrixColorFilter(cm) }
    canvas.drawBitmap(bitmap, 0f, 0f, paint)
    return out
  }
}
