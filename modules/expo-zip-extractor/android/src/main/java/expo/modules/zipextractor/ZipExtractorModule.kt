package expo.modules.zipextractor

import android.os.Environment
import android.util.Base64
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.BufferedInputStream
import java.io.BufferedOutputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.util.zip.ZipInputStream
import java.util.zip.ZipOutputStream
import java.util.zip.ZipEntry

/**
 * 流式 ZIP 解压 + 外部存储文件操作
 */
class ZipExtractorModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("ExpoZipExtractor")

    // 获取外部存储目录：/storage/emulated/0/Android/data/<pkg>/files/
    Function("getExternalFilesDir") {
      val dir = appContext.reactContext?.getExternalFilesDir(null)
      dir?.absolutePath ?: ""
    }

    // 获取公共目录（用户在文件管理器中可见）
    // type: "pictures" → /storage/emulated/0/Pictures/
    //       "download" → /storage/emulated/0/Download/
    //       "documents" → /storage/emulated/0/Documents/
    Function("getExternalPublicDir") { type: String ->
      val dirType = when (type) {
        "pictures" -> Environment.DIRECTORY_PICTURES
        "download" -> Environment.DIRECTORY_DOWNLOADS
        "documents" -> Environment.DIRECTORY_DOCUMENTS
        else -> Environment.DIRECTORY_PICTURES
      }
      Environment.getExternalStoragePublicDirectory(dirType)?.absolutePath ?: ""
    }

    // 将 base64 数据写入外部存储文件
    AsyncFunction("saveBase64ToFile") { base64: String, destPath: String, promise: Promise ->
      try {
        val file = File(destPath)
        file.parentFile?.mkdirs()
        val bytes = Base64.decode(base64, Base64.DEFAULT)
        FileOutputStream(file).use { fos ->
          fos.write(bytes)
        }
        promise.resolve("file://${file.absolutePath}")
      } catch (e: Exception) {
        promise.reject("SAVE_ERROR", e.message ?: "Unknown error", e)
      }
    }

    // 复制文件到外部存储
    AsyncFunction("copyFileToExternal") { srcUri: String, destPath: String, promise: Promise ->
      try {
        val src = File(android.net.Uri.parse(srcUri).path ?: srcUri)
        val dest = File(destPath)
        dest.parentFile?.mkdirs()
        src.inputStream().use { input ->
          FileOutputStream(dest).use { output ->
            input.copyTo(output, 8192)
          }
        }
        promise.resolve("file://${dest.absolutePath}")
      } catch (e: Exception) {
        promise.reject("COPY_ERROR", e.message ?: "Unknown error", e)
      }
    }

    // 删除外部存储目录（递归）
    AsyncFunction("deleteDir") { dirPath: String, promise: Promise ->
      try {
        val dir = File(dirPath)
        if (dir.exists()) {
          dir.deleteRecursively()
        }
        promise.resolve(true)
      } catch (e: Exception) {
        promise.reject("DELETE_ERROR", e.message ?: "Unknown error", e)
      }
    }

    AsyncFunction("extractZip") { zipPath: String, destDir: String, promise: Promise ->
      try {
        val dest = File(destDir)
        dest.mkdirs()

        var entryCount = 0
        ZipInputStream(BufferedInputStream(FileInputStream(File(zipPath)), 8192)).use { zis ->
          var entry = zis.nextEntry
          while (entry != null) {
            if (!entry.isDirectory) {
              val outFile = File(dest, entry.name)

              // 安全检查：防止路径遍历攻击
              if (!outFile.canonicalPath.startsWith(dest.canonicalPath + File.separator)) {
                zis.closeEntry()
                entry = zis.nextEntry
                continue
              }

              outFile.parentFile?.mkdirs()
              FileOutputStream(outFile).use { fos ->
                val buffer = ByteArray(8192)
                var len: Int
                while (zis.read(buffer).also { len = it } > 0) {
                  fos.write(buffer, 0, len)
                }
              }
              entryCount++
            }
            zis.closeEntry()
            entry = zis.nextEntry
          }
        }
        promise.resolve(entryCount)
      } catch (e: Exception) {
        promise.reject("ZIP_EXTRACT_ERROR", e.message ?: "Unknown error", e)
      }
    }

    /**
     * 流式创建 ZIP：遍历 sourceDir 下所有文件，逐个从磁盘读取写入 ZIP。
     * 不会将所有文件加载到内存，适合大量/大文件场景。
     *
     * 返回值：打包的文件数量
     */
    AsyncFunction("createZip") { sourceDirPath: String, destZipPath: String, promise: Promise ->
      try {
        val sourceDir = File(sourceDirPath)
        val destZip = File(destZipPath)
        destZip.parentFile?.mkdirs()

        var fileCount = 0
        val buffer = ByteArray(8192)

        ZipOutputStream(BufferedOutputStream(FileOutputStream(destZip))).use { zos ->
          fun walk(dir: File, basePath: String) {
            val children = dir.listFiles() ?: return
            for (child in children) {
              val entryPath = if (basePath.isEmpty()) child.name else "$basePath/${child.name}"
              if (child.isDirectory) {
                walk(child, entryPath)
              } else {
                zos.putNextEntry(ZipEntry(entryPath))
                FileInputStream(child).use { fis ->
                  var len: Int
                  while (fis.read(buffer).also { len = it } > 0) {
                    zos.write(buffer, 0, len)
                  }
                }
                zos.closeEntry()
                fileCount++
              }
            }
          }
          walk(sourceDir, "")
        }
        promise.resolve(fileCount)
      } catch (e: Exception) {
        promise.reject("ZIP_CREATE_ERROR", e.message ?: "Unknown error", e)
      }
    }
  }
}
