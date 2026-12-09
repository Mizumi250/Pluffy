plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.plugin.compose")
    id("org.jetbrains.kotlin.plugin.serialization")
    id("org.jetbrains.compose")
}

// AGP 9 compiles Kotlin itself (built-in Kotlin), so org.jetbrains.kotlin.android is not applied.
android {
    namespace = "__APPLICATION_ID__"
    compileSdk = __COMPILE_SDK__

    defaultConfig {
        applicationId = "__APPLICATION_ID__"
        minSdk = __MIN_SDK__
        targetSdk = __COMPILE_SDK__
        versionCode = __VERSION_CODE__
        versionName = "__VERSION__"

        // The backend address is a build setting: -ParkzenBackendUrl=https://api.example.com
        val backendUrl = providers.gradleProperty("arkzenBackendUrl").getOrElse("__BACKEND_URL__")
        buildConfigField("String", "ARKZEN_BACKEND_URL", "\"$backendUrl\"")
        manifestPlaceholders["usesCleartext"] = providers.gradleProperty("arkzenCleartext").getOrElse("true")
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation(compose.runtime)
    implementation(compose.foundation)
    implementation(compose.material3)
    implementation(compose.ui)
    implementation("androidx.activity:activity-compose:__ACTIVITY_COMPOSE__")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:__COROUTINES__")
    implementation("org.jetbrains.kotlinx:kotlinx-serialization-json:__SERIALIZATION__")
}
