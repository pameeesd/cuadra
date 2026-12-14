import java.util.Properties

plugins {
    id("com.android.application")
}

// La clave de Gemini se lee de local.properties para no subirla al repositorio.
val localProps = Properties().apply {
    val f = rootProject.file("local.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}
val geminiKey: String = localProps.getProperty("GEMINI_API_KEY", "")
val geminiModel: String = localProps.getProperty("GEMINI_MODEL", "gemini-3.5-flash-lite")
// Supabase: URL del proyecto y clave pública "anon". Sin la clave, la app usa la base local (SQLite).
val supabaseUrl: String = localProps.getProperty("SUPABASE_URL", "https://pfojmrpmmbzhvxvcuuih.supabase.co")
val supabaseAnonKey: String = localProps.getProperty("SUPABASE_ANON_KEY", "")

android {
    namespace = "cl.inacap.gastoia"
    compileSdk = 35

    defaultConfig {
        applicationId = "cl.inacap.gastoia"
        minSdk = 24
        targetSdk = 35
        versionCode = 1
        versionName = "0.1-mvp"
        buildConfigField("String", "GEMINI_API_KEY", "\"$geminiKey\"")
        buildConfigField("String", "GEMINI_MODEL", "\"$geminiModel\"")
        buildConfigField("String", "SUPABASE_URL", "\"$supabaseUrl\"")
        buildConfigField("String", "SUPABASE_ANON_KEY", "\"$supabaseAnonKey\"")
    }

    buildFeatures {
        buildConfig = true
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.recyclerview:recyclerview:1.3.2")
    // OCR en el dispositivo (modelo latino incluido en la app, funciona sin internet)
    implementation("com.google.mlkit:text-recognition:16.0.1")
    implementation("com.google.android.gms:play-services-tasks:18.2.0")
}
