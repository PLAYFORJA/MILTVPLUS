package com.playforja.miltvplus;

import android.content.pm.PackageManager;
import android.os.Bundle;
import android.view.WindowManager;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Los televisores mantienen la pantalla encendida durante la experiencia TV.
        // En teléfonos y tablets, el reproductor solicita un Screen Wake Lock solo al reproducir.
        if (getPackageManager().hasSystemFeature(PackageManager.FEATURE_LEANBACK)) {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        } else {
            getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        }
    }
}
