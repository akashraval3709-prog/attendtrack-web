plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
}

android {
    namespace = "com.attendtrack.app"
    compileSdk = 37

    defaultConfig {
        applicationId = "com.attendtrack.app"
        minSdk = 26
        targetSdk = 36
        versionCode = 2
        versionName = "1.0.1"
        buildConfigField(
            "String",
            "VERSION_CHECK_URL",
            "\"https://attendtrack-web-cosp.onrender.com/api/app/version\""
        )
    }

    signingConfigs {
        create("release") {
            storeFile = file("../attendtrack-release.jks")
            storePassword = System.getenv("ATTENDTRACK_KEYSTORE_PASS") ?: "attendtrack2026"
            keyAlias = "attendtrack"
            keyPassword = System.getenv("ATTENDTRACK_KEY_PASS") ?: "attendtrack2026"
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("release")
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    buildFeatures {
        buildConfig = true
    }
}

dependencies {
    implementation(libs.androidx.core.ktx)
    testImplementation(libs.junit)
}
