package __APPLICATION_ID__

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import arkzen.ArkzenApp
import arkzen.Platform

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        Platform.init(applicationContext)
        setContent { ArkzenApp() }
    }
}
