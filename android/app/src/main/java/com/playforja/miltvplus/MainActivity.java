package com.playforja.miltvplus;

import android.content.pm.PackageManager;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.WindowManager;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Evitar que Android TV entre en reposo durante la reproducción sin impedir
        // que los teléfonos y tablets apaguen la pantalla cuando están inactivos.
        if (getPackageManager().hasSystemFeature(PackageManager.FEATURE_LEANBACK)) {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        }
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        return super.dispatchKeyEvent(event);
    }
}
