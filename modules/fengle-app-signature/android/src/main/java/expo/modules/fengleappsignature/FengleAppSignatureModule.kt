package expo.modules.fengleappsignature

import android.content.pm.PackageManager
import android.os.Build
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.security.MessageDigest

/**
 * SHA-1 of the certificate this installed app was signed with, as upper-case hex without
 * colons. Google's web APIs (Places) need it in the X-Android-Cert header when the API key is
 * restricted to Android apps, and it differs between a test build, an upload-key build and
 * the build Google Play re-signs, so it has to be read from the running app.
 */
class FengleAppSignatureModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("FengleAppSignature")

    Function("getSigningSha1") {
      val context = appContext.reactContext ?: return@Function null
      val packageManager = context.packageManager
      val certificate: ByteArray? = if (Build.VERSION.SDK_INT >= 28) {
        packageManager
          .getPackageInfo(context.packageName, PackageManager.GET_SIGNING_CERTIFICATES)
          .signingInfo?.apkContentsSigners?.firstOrNull()?.toByteArray()
      } else {
        @Suppress("DEPRECATION")
        packageManager
          .getPackageInfo(context.packageName, PackageManager.GET_SIGNATURES)
          .signatures?.firstOrNull()?.toByteArray()
      }
      certificate?.let { bytes ->
        MessageDigest.getInstance("SHA-1").digest(bytes).joinToString("") { "%02X".format(it) }
      }
    }
  }
}
