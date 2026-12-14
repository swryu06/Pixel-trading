plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("com.chaquo.python")
}

android {
    namespace = "com.pixeltrading.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.pixeltrading.app"
        minSdk = 24
        targetSdk = 35
        versionCode = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()
        versionName = "1.0." + (System.getenv("GITHUB_RUN_NUMBER") ?: "0")
        ndk {
            // 요즘 폰(64비트 ARM)과 에뮬레이터
            abiFilters += listOf("arm64-v8a", "x86_64")
        }
    }

    signingConfigs {
        // 개인 설치용 고정 서명. 빌드마다 서명이 같아야 앱을 지우지 않고 업데이트할 수 있다.
        create("sideload") {
            storeFile = file("sideload.keystore")
            storePassword = "pixeltrading"
            keyAlias = "pixeltrading"
            keyPassword = "pixeltrading"
        }
    }

    buildTypes {
        getByName("debug") {
            signingConfig = signingConfigs.getByName("sideload")
        }
        getByName("release") {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("sideload")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}

// 저장소의 engine/ 폴더(파이썬 매매 엔진)를 그대로 앱에 넣는다
val syncEngine by tasks.registering(Sync::class) {
    from(rootDir.resolve("../engine")) {
        exclude("__pycache__/**", "*.pyc")
    }
    into(layout.buildDirectory.dir("python-src/engine"))
}
tasks.named("preBuild") { dependsOn(syncEngine) }
// Chaquopy 의 파이썬 소스 작업들이 복사가 끝난 뒤에 돌도록
tasks.matching { it.name.endsWith("PythonSources") || it.name.endsWith("PythonProxies") }
    .configureEach { dependsOn(syncEngine) }

chaquopy {
    defaultConfig {
        version = "3.13"
        pyc {
            src = false  // 오류가 나면 줄 번호가 보이도록 소스 그대로
        }
    }
    sourceSets {
        getByName("main") {
            srcDir("build/python-src")
        }
    }
}

dependencies {
}
