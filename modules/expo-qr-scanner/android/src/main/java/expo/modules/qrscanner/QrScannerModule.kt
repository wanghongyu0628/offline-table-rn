package expo.modules.qrscanner

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.ColorMatrix
import android.graphics.ColorMatrixColorFilter
import android.graphics.Paint
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import com.google.mlkit.vision.barcode.BarcodeScanning
import com.google.mlkit.vision.barcode.BarcodeScannerOptions
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.common.InputImage
import java.io.File

// 扫描任务：包含位图 + 坐标映射 (origX = localX * toOrigX + offX)
private data class ScanTask(
  val desc: String,
  val bitmap: Bitmap,
  val toOrigX: Float,
  val toOrigY: Float,
  val offX: Float,
  val offY: Float,
)

class QrScannerModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("ExpoQrScanner")

    AsyncFunction("scanImage") { options: Map<String, Any>, promise: Promise ->
      val debugLogs = mutableListOf<String>()

      try {
        val path = (options["path"] as? String)?.replace("file://", "")
          ?: throw IllegalArgumentException("path is required")

        val imgFile = File(path)
        if (!imgFile.exists()) {
          promise.reject("FILE_NOT_FOUND", "Image not found: $path", null)
          return@AsyncFunction
        }

        // 加载原图信息
        val boundsOpts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeFile(path, boundsOpts)
        val origW = boundsOpts.outWidth
        val origH = boundsOpts.outHeight
        debugLogs.add("原图: ${origW}x${origH}")

        var sampleSize = 1
        while (origW / sampleSize > 8192 || origH / sampleSize > 8192) {
          sampleSize *= 2
        }

        val decodeOpts = BitmapFactory.Options().apply { inSampleSize = sampleSize }
        val bitmap = BitmapFactory.decodeFile(path, decodeOpts)
          ?: throw IllegalArgumentException("Cannot decode image")

        val bmpW = bitmap.width
        val bmpH = bitmap.height
        val scaleX = origW.toFloat() / bmpW
        val scaleY = origH.toFloat() / bmpH
        debugLogs.add("bitmap: ${bmpW}x${bmpH} scale: ${scaleX}x${scaleY}")

        val scannerOpts = BarcodeScannerOptions.Builder()
          .setBarcodeFormats(Barcode.FORMAT_QR_CODE)
          .build()

        val tasks = mutableListOf<ScanTask>()

        // ── 1. 全图原图 ──
        tasks.add(ScanTask("Full", bitmap, scaleX, scaleY, 0f, 0f))
        debugLogs.add("任务: Full ${bmpW}x${bmpH}")

        // ── 2. 全图灰度 ──
        try {
          val gray = toGrayscale(bitmap)
          tasks.add(ScanTask("Gray", gray, scaleX, scaleY, 0f, 0f))
          debugLogs.add("任务: Gray")
        } catch (e: Exception) {
          debugLogs.add("灰度失败: ${e.message}")
        }

        // ── 3. 全图增强对比度 ──
        try {
          val contrast = enhanceContrast(bitmap)
          tasks.add(ScanTask("Contrast", contrast, scaleX, scaleY, 0f, 0f))
          debugLogs.add("任务: Contrast")
        } catch (e: Exception) {
          debugLogs.add("对比度失败: ${e.message}")
        }

        // ── 4. 全图 Gamma 提亮（针对暗区） ──
        try {
          val gammaImg = gammaCorrect(bitmap, 0.45f)
          tasks.add(ScanTask("Gamma", gammaImg, scaleX, scaleY, 0f, 0f))
          debugLogs.add("任务: Gamma")
        } catch (e: Exception) {
          debugLogs.add("Gamma失败: ${e.message}")
        }

        // ── 5. 全图二值化 ──
        try {
          val binary = toBinary(bitmap)
          tasks.add(ScanTask("Binary", binary, scaleX, scaleY, 0f, 0f))
          debugLogs.add("任务: Binary")
        } catch (e: Exception) {
          debugLogs.add("二值化失败: ${e.message}")
        }

        // ── 5. 分块放大扫描 ──
        // tileSize = 图片短边 / 4，兼顾覆盖率和单块分辨率
        // 每块放大 2x 给 ML Kit，对所有块做原图 + Gamma + 二值化
        val tileSize = (minOf(bmpW, bmpH) / 4).coerceIn(512, 1024)
        val overlap = tileSize / 4
        val step = tileSize - overlap
        val upscale = 2
        debugLogs.add("分块参数: tileSize=${tileSize}, overlap=${overlap}, step=${step}")

        fun tilePositions(length: Int): List<Int> {
          val positions = mutableListOf<Int>()
          if (length <= tileSize) {
            positions.add(0)
            return positions
          }
          var pos = 0
          while (pos + tileSize <= length) {
            positions.add(pos)
            pos += step
          }
          val last = length - tileSize
          if (positions.isEmpty() || positions.last() < last) {
            positions.add(last)
          }
          return positions.distinct().sorted()
        }

        val xPositions = tilePositions(bmpW)
        val yPositions = tilePositions(bmpH)
        val tileToOrigX = scaleX / upscale
        val tileToOrigY = scaleY / upscale

        for (tileY in yPositions) {
          for (tileX in xPositions) {
            try {
              val crop = Bitmap.createBitmap(bitmap, tileX, tileY, tileSize, tileSize)
              val up = Bitmap.createScaledBitmap(crop, tileSize * upscale, tileSize * upscale, true)
              if (crop !== up) crop.recycle()

              val offX = tileX * scaleX
              val offY = tileY * scaleY

              // 放大原图
              tasks.add(ScanTask("Tile(${tileX},${tileY})", up, tileToOrigX, tileToOrigY, offX, offY))
              // Gamma 提亮
              val brightened = gammaCorrect(up, 0.45f)
              tasks.add(ScanTask("Bright(${tileX},${tileY})", brightened, tileToOrigX, tileToOrigY, offX, offY))
              // 局部 Otsu 二值化
              val binTile = toBinary(up)
              tasks.add(ScanTask("BinTile(${tileX},${tileY})", binTile, tileToOrigX, tileToOrigY, offX, offY))
              // 提亮 + 二值化
              val binBright = toBinary(brightened)
              tasks.add(ScanTask("BinBright(${tileX},${tileY})", binBright, tileToOrigX, tileToOrigY, offX, offY))
            } catch (e: Exception) {
              debugLogs.add("分块失败(${tileX},${tileY}): ${e.message}")
            }
          }
        }

        debugLogs.add("共 ${tasks.size} 个扫描任务")

        // ── 去重 & 扫描 ──
        val allResults = mutableListOf<MutableMap<String, Any?>>()
        val seenPositions = mutableSetOf<String>()

        // 量化到原图坐标的 50px 网格去重（跨任务统一坐标系）
        fun posKey(value: String, origLeft: Int?, origTop: Int?): String {
          if (origLeft == null || origTop == null) return "${value}_no_bbox"
          val lx = (origLeft / 50) * 50
          val ty = (origTop / 50) * 50
          return "${value}_${lx}_${ty}"
        }

        fun processTask(index: Int, onDone: () -> Unit) {
          if (index >= tasks.size) {
            onDone()
            return
          }

          val task = tasks[index]
          val image = InputImage.fromBitmap(task.bitmap, 0)
          val scanner = BarcodeScanning.getClient(scannerOpts)

          scanner.process(image)
            .addOnSuccessListener { barcodes ->
              try {
                var newCount = 0
                for (barcode in barcodes) {
                  val value = barcode.displayValue ?: barcode.rawValue ?: continue
                  if (value.isEmpty()) continue

                  val bbox = barcode.boundingBox
                  // 统一映射到原图坐标
                  val origLeft = bbox?.let { (it.left * task.toOrigX + task.offX).toInt() }
                  val origTop = bbox?.let { (it.top * task.toOrigY + task.offY).toInt() }

                  val key = posKey(value, origLeft, origTop)
                  if (seenPositions.contains(key)) continue
                  seenPositions.add(key)

                  val resultMap = mutableMapOf<String, Any?>(
                    "content" to value,
                    "format" to "QR_CODE",
                  )
                  if (bbox != null) {
                    resultMap["boundingBox"] = mapOf(
                      "left" to origLeft!!,
                      "top" to origTop!!,
                      "right" to (bbox.right * task.toOrigX + task.offX).toInt(),
                      "bottom" to (bbox.bottom * task.toOrigY + task.offY).toInt(),
                    )
                  }
                  allResults.add(resultMap)
                  newCount++
                }
                debugLogs.add("[$index] ${task.desc} => ${barcodes.size} 检测, ${newCount} 新增, 总计: ${allResults.size}")
              } catch (e: Exception) {
                debugLogs.add("[$index] ${task.desc} ERROR: ${e.message}")
              } finally {
                scanner.close()
              }
              // 回收非原始位图
              if (task.bitmap !== bitmap && !task.bitmap.isRecycled) {
                task.bitmap.recycle()
              }
              processTask(index + 1, onDone)
            }
            .addOnFailureListener { e ->
              debugLogs.add("[$index] ${task.desc} FAIL: ${e.message}")
              scanner.close()
              if (task.bitmap !== bitmap && !task.bitmap.isRecycled) {
                task.bitmap.recycle()
              }
              processTask(index + 1, onDone)
            }
        }

        processTask(0) {
          if (!bitmap.isRecycled) bitmap.recycle()

          val results = allResults.toList()

          // 统计
          val contentCounts = mutableMapOf<String, Int>()
          for (r in results) {
            val c = r["content"] as? String ?: continue
            contentCounts[c] = (contentCounts[c] ?: 0) + 1
          }
          val uniqueCount = contentCounts.size
          val duplicates = contentCounts.filter { it.value > 1 }.map { "${it.key} x${it.value}" }
          debugLogs.add("完成: ${results.size} 个检测, ${uniqueCount} 个唯一码")
          if (duplicates.isNotEmpty()) {
            debugLogs.add("重复: ${duplicates.joinToString(", ")}")
          }

          val response = mapOf<String, Any>(
            "results" to results,
            "uniqueCount" to uniqueCount,
            "duplicates" to duplicates,
            "debug" to debugLogs,
            "imageWidth" to origW,
            "imageHeight" to origH,
          )
          promise.resolve(response)
        }
      } catch (e: Exception) {
        debugLogs.add("异常: ${e.message}")
        promise.reject("SCAN_ERROR", debugLogs.joinToString(" | "), e)
      }
    }

    // ── quickScan: 快速单码扫描（仅全图+灰度，找到即返回） ──
    AsyncFunction("quickScan") { options: Map<String, Any>, promise: Promise ->
      val debugLogs = mutableListOf<String>()

      try {
        val path = (options["path"] as? String)?.replace("file://", "")
          ?: throw IllegalArgumentException("path is required")

        val imgFile = File(path)
        if (!imgFile.exists()) {
          promise.reject("FILE_NOT_FOUND", "Image not found: $path", null)
          return@AsyncFunction
        }

        // 加载原图信息
        val boundsOpts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeFile(path, boundsOpts)
        val origW = boundsOpts.outWidth
        val origH = boundsOpts.outHeight
        debugLogs.add("quickScan 原图: ${origW}x${origH}")

        var sampleSize = 1
        while (origW / sampleSize > 8192 || origH / sampleSize > 8192) {
          sampleSize *= 2
        }

        val decodeOpts = BitmapFactory.Options().apply { inSampleSize = sampleSize }
        val bitmap = BitmapFactory.decodeFile(path, decodeOpts)
          ?: throw IllegalArgumentException("Cannot decode image")

        val bmpW = bitmap.width
        val bmpH = bitmap.height
        val scaleX = origW.toFloat() / bmpW
        val scaleY = origH.toFloat() / bmpH
        debugLogs.add("bitmap: ${bmpW}x${bmpH}")

        val scannerOpts = BarcodeScannerOptions.Builder()
          .setBarcodeFormats(Barcode.FORMAT_QR_CODE)
          .build()

        // 最多尝试 2 个任务：原图 → 灰度
        val tasks = mutableListOf<ScanTask>()
        tasks.add(ScanTask("Full", bitmap, scaleX, scaleY, 0f, 0f))

        try {
          val gray = toGrayscale(bitmap)
          tasks.add(ScanTask("Gray", gray, scaleX, scaleY, 0f, 0f))
        } catch (_: Exception) {}

        debugLogs.add("quickScan 共 ${tasks.size} 个任务")

        val allResults = mutableListOf<MutableMap<String, Any?>>()
        var taskIndex = 0

        fun processNext() {
          if (taskIndex >= tasks.size) {
            // 所有任务完成
            if (!bitmap.isRecycled) bitmap.recycle()
            promise.resolve(mapOf<String, Any>(
              "results" to allResults.toList(),
              "uniqueCount" to allResults.size,
              "duplicates" to emptyList<String>(),
              "debug" to debugLogs,
              "imageWidth" to origW,
              "imageHeight" to origH,
            ))
            return
          }

          val task = tasks[taskIndex]
          val image = InputImage.fromBitmap(task.bitmap, 0)
          val scanner = BarcodeScanning.getClient(scannerOpts)

          scanner.process(image)
            .addOnSuccessListener { barcodes ->
              try {
                for (barcode in barcodes) {
                  val value = barcode.displayValue ?: barcode.rawValue ?: continue
                  if (value.isEmpty()) continue
                  val bbox = barcode.boundingBox
                  val resultMap = mutableMapOf<String, Any?>(
                    "content" to value,
                    "format" to "QR_CODE",
                  )
                  if (bbox != null) {
                    resultMap["boundingBox"] = mapOf(
                      "left" to (bbox.left * task.toOrigX + task.offX).toInt(),
                      "top" to (bbox.top * task.toOrigY + task.offY).toInt(),
                      "right" to (bbox.right * task.toOrigX + task.offX).toInt(),
                      "bottom" to (bbox.bottom * task.toOrigY + task.offY).toInt(),
                    )
                  }
                  allResults.add(resultMap)
                }
                debugLogs.add("[${taskIndex}] ${task.desc} => ${barcodes.size} 检测")
              } catch (e: Exception) {
                debugLogs.add("[${taskIndex}] ${task.desc} ERROR: ${e.message}")
              } finally {
                scanner.close()
              }

              // 回收非原始位图
              if (task.bitmap !== bitmap && !task.bitmap.isRecycled) {
                task.bitmap.recycle()
              }

              // 找到结果即提前返回，不再扫描后续任务
              if (allResults.isNotEmpty()) {
                debugLogs.add("quickScan 提前返回: 第 ${taskIndex} 个任务即找到结果")
                if (!bitmap.isRecycled) bitmap.recycle()
                promise.resolve(mapOf<String, Any>(
                  "results" to allResults.toList(),
                  "uniqueCount" to allResults.size,
                  "duplicates" to emptyList<String>(),
                  "debug" to debugLogs,
                  "imageWidth" to origW,
                  "imageHeight" to origH,
                ))
              } else {
                taskIndex++
                processNext()
              }
            }
            .addOnFailureListener { e ->
              debugLogs.add("[${taskIndex}] ${task.desc} FAIL: ${e.message}")
              scanner.close()
              if (task.bitmap !== bitmap && !task.bitmap.isRecycled) {
                task.bitmap.recycle()
              }
              taskIndex++
              processNext()
            }
        }

        processNext()
      } catch (e: Exception) {
        debugLogs.add("异常: ${e.message}")
        promise.reject("SCAN_ERROR", debugLogs.joinToString(" | "), e)
      }
    }

    // ── scanRegion: 扫描指定矩形区域（用户手动框选） ──
    AsyncFunction("scanRegion") { options: Map<String, Any>, promise: Promise ->
      val debugLogs = mutableListOf<String>()

      try {
        val path = (options["path"] as? String)?.replace("file://", "")
          ?: throw IllegalArgumentException("path is required")
        val left = (options["left"] as? Number)?.toInt() ?: 0
        val top = (options["top"] as? Number)?.toInt() ?: 0
        val right = (options["right"] as? Number)?.toInt()
          ?: throw IllegalArgumentException("right is required")
        val bottom = (options["bottom"] as? Number)?.toInt()
          ?: throw IllegalArgumentException("bottom is required")

        debugLogs.add("scanRegion: path=$path region=($left,$top)-($right,$bottom)")

        val imgFile = File(path)
        if (!imgFile.exists()) {
          promise.reject("FILE_NOT_FOUND", "Image not found: $path", null)
          return@AsyncFunction
        }

        // 加载原图
        val boundsOpts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeFile(path, boundsOpts)
        val origW = boundsOpts.outWidth
        val origH = boundsOpts.outHeight

        var sampleSize = 1
        while (origW / sampleSize > 8192 || origH / sampleSize > 8192) {
          sampleSize *= 2
        }

        val decodeOpts = BitmapFactory.Options().apply { inSampleSize = sampleSize }
        val fullBitmap = BitmapFactory.decodeFile(path, decodeOpts)
          ?: throw IllegalArgumentException("Cannot decode image")

        val scaleX = origW.toFloat() / fullBitmap.width
        val scaleY = origH.toFloat() / fullBitmap.height

        // 将原图坐标转为 bitmap 坐标
        val bx1 = (left / scaleX).toInt().coerceIn(0, fullBitmap.width - 1)
        val by1 = (top / scaleY).toInt().coerceIn(0, fullBitmap.height - 1)
        val bx2 = (right / scaleX).toInt().coerceIn(bx1 + 1, fullBitmap.width)
        val by2 = (bottom / scaleY).toInt().coerceIn(by1 + 1, fullBitmap.height)
        val bw = bx2 - bx1
        val bh = by2 - by1

        debugLogs.add("裁剪区域: bitmap=($bx1,$by1)-($bx2,$by2) size=${bw}x${bh}")

        val crop = Bitmap.createBitmap(fullBitmap, bx1, by1, bw, bh)
        fullBitmap.recycle()

        // 放大 4x 给 ML Kit 充足分辨率
        val upscale = 4
        val upW = bw * upscale
        val upH = bh * upscale
        val up = Bitmap.createScaledBitmap(crop, upW, upH, true)
        if (crop !== up) crop.recycle()

        // 坐标映射: local -> original
        val toOrigX = scaleX / upscale
        val toOrigY = scaleY / upscale
        val offX = bx1 * scaleX
        val offY = by1 * scaleY

        debugLogs.add("放大: ${up.width}x${up.height} toOrig=(${toOrigX},${toOrigY}) off=(${offX},${offY})")

        val scannerOpts = BarcodeScannerOptions.Builder()
          .setBarcodeFormats(Barcode.FORMAT_QR_CODE)
          .build()

        val tasks = mutableListOf<ScanTask>()
        tasks.add(ScanTask("Up4x", up, toOrigX, toOrigY, offX, offY))
        try {
          val bin = toBinary(up)
          tasks.add(ScanTask("Binary", bin, toOrigX, toOrigY, offX, offY))
        } catch (e: Exception) {
          debugLogs.add("Binary失败: ${e.message}")
        }
        // Gamma 只算一次，复用于 Gamma 和 GammaBinary
        try {
          val brightened = gammaCorrect(up, 0.35f)
          tasks.add(ScanTask("Gamma", brightened, toOrigX, toOrigY, offX, offY))
          try {
            val binBright = toBinary(brightened)
            tasks.add(ScanTask("GammaBinary", binBright, toOrigX, toOrigY, offX, offY))
          } catch (e: Exception) {
            debugLogs.add("GammaBinary失败: ${e.message}")
          }
        } catch (e: Exception) {
          debugLogs.add("Gamma失败: ${e.message}")
        }

        debugLogs.add("共 ${tasks.size} 个扫描任务")

        val allResults = mutableListOf<MutableMap<String, Any?>>()
        val seenPositions = mutableSetOf<String>()

        fun posKey(value: String, origLeft: Int?, origTop: Int?): String {
          if (origLeft == null || origTop == null) return "${value}_no_bbox"
          val lx = (origLeft / 50) * 50
          val ty = (origTop / 50) * 50
          return "${value}_${lx}_${ty}"
        }

        fun processTask(index: Int, onDone: () -> Unit) {
          if (index >= tasks.size) { onDone(); return }
          val task = tasks[index]
          val image = InputImage.fromBitmap(task.bitmap, 0)
          val scanner = BarcodeScanning.getClient(scannerOpts)

          scanner.process(image)
            .addOnSuccessListener { barcodes ->
              try {
                var newCount = 0
                for (barcode in barcodes) {
                  val value = barcode.displayValue ?: barcode.rawValue ?: continue
                  if (value.isEmpty()) continue
                  val bbox = barcode.boundingBox
                  val origLeft = bbox?.let { (it.left * task.toOrigX + task.offX).toInt() }
                  val origTop = bbox?.let { (it.top * task.toOrigY + task.offY).toInt() }
                  val key = posKey(value, origLeft, origTop)
                  if (seenPositions.contains(key)) continue
                  seenPositions.add(key)

                  val resultMap = mutableMapOf<String, Any?>("content" to value, "format" to "QR_CODE")
                  if (bbox != null) {
                    resultMap["boundingBox"] = mapOf(
                      "left" to origLeft!!,
                      "top" to origTop!!,
                      "right" to (bbox.right * task.toOrigX + task.offX).toInt(),
                      "bottom" to (bbox.bottom * task.toOrigY + task.offY).toInt(),
                    )
                  }
                  allResults.add(resultMap)
                  newCount++
                }
                debugLogs.add("[${index}] ${task.desc} => ${barcodes.size} 检测, ${newCount} 新增")
              } catch (e: Exception) {
                debugLogs.add("[${index}] ${task.desc} ERROR: ${e.message}")
              } finally { scanner.close() }
              if (task.bitmap !== up && !task.bitmap.isRecycled) task.bitmap.recycle()
              processTask(index + 1, onDone)
            }
            .addOnFailureListener { e ->
              debugLogs.add("[${index}] ${task.desc} FAIL: ${e.message}")
              scanner.close()
              processTask(index + 1, onDone)
            }
        }

        processTask(0) {
          if (!up.isRecycled) up.recycle()
          val results = allResults.toList()

          val contentCounts = mutableMapOf<String, Int>()
          for (r in results) {
            val c = r["content"] as? String ?: continue
            contentCounts[c] = (contentCounts[c] ?: 0) + 1
          }
          debugLogs.add("完成: ${results.size} 检测, ${contentCounts.size} 唯一")

          promise.resolve(mapOf<String, Any>(
            "results" to results,
            "uniqueCount" to contentCounts.size,
            "debug" to debugLogs,
            "imageWidth" to origW,
            "imageHeight" to origH,
          ))
        }
      } catch (e: Exception) {
        debugLogs.add("异常: ${e.message}")
        promise.reject("SCAN_ERROR", debugLogs.joinToString(" | "), e)
      }
    }
  }

  /** 灰度转换 */
  private fun toGrayscale(bitmap: Bitmap): Bitmap {
    val out = Bitmap.createBitmap(bitmap.width, bitmap.height, bitmap.config ?: Bitmap.Config.ARGB_8888)
    Canvas(out).drawBitmap(bitmap, 0f, 0f, Paint().apply {
      colorFilter = ColorMatrixColorFilter(ColorMatrix().apply { setSaturation(0f) })
    })
    return out
  }

  /** 增强对比度 */
  private fun enhanceContrast(bitmap: Bitmap): Bitmap {
    val out = Bitmap.createBitmap(bitmap.width, bitmap.height, bitmap.config ?: Bitmap.Config.ARGB_8888)
    val s = 1.5f
    val t = (-.5f * s + .5f) * 255f
    Canvas(out).drawBitmap(bitmap, 0f, 0f, Paint().apply {
      colorFilter = ColorMatrixColorFilter(ColorMatrix(floatArrayOf(
        s, 0f, 0f, 0f, t, 0f, s, 0f, 0f, t, 0f, 0f, s, 0f, t, 0f, 0f, 0f, 1f, 0f,
      )))
    })
    return out
  }

  /** 二值化（Otsu 阈值）— 黑白分明，最利于 QR 识别 */
  private fun toBinary(bitmap: Bitmap): Bitmap {
    val w = bitmap.width
    val h = bitmap.height
    val pixels = IntArray(w * h)
    bitmap.getPixels(pixels, 0, w, 0, 0, w, h)

    // 转灰度
    val gray = IntArray(pixels.size)
    for (i in pixels.indices) {
      val p = pixels[i]
      gray[i] = ((p shr 16 and 0xFF) * 77 + (p shr 8 and 0xFF) * 150 + (p and 0xFF) * 29) shr 8
    }

    // Otsu 阈值
    val hist = IntArray(256)
    for (g in gray) hist[g]++
    val total = gray.size
    var sum = 0.0
    for (i in 0..255) sum += i * hist[i]
    var sumB = 0.0
    var wB = 0
    var maxVar = 0.0
    var threshold = 128
    for (i in 0..255) {
      wB += hist[i]
      if (wB == 0) continue
      val wF = total - wB
      if (wF == 0) break
      sumB += i * hist[i]
      val mB = sumB / wB
      val mF = (sum - sumB) / wF
      val v = wB.toDouble() * wF * (mB - mF) * (mB - mF)
      if (v > maxVar) {
        maxVar = v
        threshold = i
      }
    }

    // 二值化
    val out = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
    val outPixels = IntArray(pixels.size)
    for (i in gray.indices) {
      outPixels[i] = if (gray[i] < threshold) 0xFF000000.toInt() else 0xFFFFFFFF.toInt()
    }
    out.setPixels(outPixels, 0, w, 0, 0, w, h)
    return out
  }

  /** 计算图片平均亮度 */
  private fun avgBrightness(bitmap: Bitmap): Int {
    val w = bitmap.width
    val h = bitmap.height
    // 采样：每隔 step 个像素取一个，避免全量遍历
    val step = maxOf(1, (w * h) / 10000)
    val pixels = IntArray(w * h)
    bitmap.getPixels(pixels, 0, w, 0, 0, w, h)
    var sum = 0L
    var count = 0
    for (i in pixels.indices step step) {
      val p = pixels[i]
      sum += ((p shr 16 and 0xFF) * 77 + (p shr 8 and 0xFF) * 150 + (p and 0xFF) * 29) shr 8
      count++
    }
    return if (count > 0) (sum / count).toInt() else 128
  }

  /** Gamma 校正 — gamma<1 提亮暗区，gamma>1 压暗亮区 */
  private fun gammaCorrect(bitmap: Bitmap, gamma: Float): Bitmap {
    val lut = IntArray(256)
    for (i in 0..255) {
      lut[i] = (255.0 * Math.pow(i / 255.0, gamma.toDouble())).toInt().coerceIn(0, 255)
    }

    val w = bitmap.width
    val h = bitmap.height
    val pixels = IntArray(w * h)
    bitmap.getPixels(pixels, 0, w, 0, 0, w, h)

    val out = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
    val outPixels = IntArray(pixels.size)
    for (i in pixels.indices) {
      val p = pixels[i]
      val r = lut[(p shr 16) and 0xFF]
      val g = lut[(p shr 8) and 0xFF]
      val b = lut[p and 0xFF]
      outPixels[i] = (p and 0xFF000000.toInt()) or (r shl 16) or (g shl 8) or b
    }
    out.setPixels(outPixels, 0, w, 0, 0, w, h)
    return out
  }
}
