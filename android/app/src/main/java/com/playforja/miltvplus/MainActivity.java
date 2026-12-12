package com.playforja.miltvplus;

import android.content.pm.PackageManager;
import android.os.Bundle;
import android.view.WindowManager;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (getBridge() == null || getBridge().getWebView() == null) {
                    dispatchBackToAndroid();
                    return;
                }

                // Let React navigate first. If Escape is not consumed, keep Android's default back behavior.
                getBridge().getWebView().evaluateJavascript(
                    "(function(){var dialog=document.querySelector('[role=\\\"dialog\\\"],[aria-modal=\\\"true\\\"]');var target=dialog||document.activeElement||document.body||document;var event=new KeyboardEvent('keydown',{key:'Escape',code:'Escape',bubbles:true,cancelable:true});return target.dispatchEvent(event);})()",
                    handled -> {
                        if ("true".equals(handled)) {
                            dispatchBackToAndroid();
                        }
                    }
                );
            }

            private void dispatchBackToAndroid() {
                setEnabled(false);
                getOnBackPressedDispatcher().onBackPressed();
                setEnabled(true);
            }
        });

        // Los televisores mantienen la pantalla encendida durante la experiencia TV.
        // En teléfonos y tablets, el reproductor solicita un Screen Wake Lock solo al reproducir.
        if (getPackageManager().hasSystemFeature(PackageManager.FEATURE_LEANBACK)) {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        } else {
            getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        }
    }
}
