plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.mahmoud1005th.minimalita"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.mahmoud1005th.minimalita"
        minSdk = 23
        targetSdk = 34
        versionCode = 1
        versionName = "1.0"
    }

    signingConfigs {
        // The keystore comes from CI secrets, never from the repo: one key for
        // every build is what lets an update install over the previous app
        // without uninstalling.
        create("release") {
            val storePath = System.getenv("SIGNING_KEY_PATH")
            if (storePath != null && file(storePath).exists()) {
                storeFile = file(storePath)
                storePassword = System.getenv("SIGNING_STORE_PASSWORD")
                keyAlias = System.getenv("SIGNING_KEY_ALIAS")
                keyPassword = System.getenv("SIGNING_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = if (System.getenv("SIGNING_KEY_PATH") != null)
                signingConfigs.getByName("release") else null
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    implementation("androidx.appcompat:appcompat:1.7.0")
    // One jar that serves the game's files and speaks WebSocket: the host
    // phone's relay, so nothing needs an internet server.
    implementation("org.nanohttpd:nanohttpd-websocket:2.3.1")
}
