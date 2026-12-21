
package com.digilateral.activa;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(BonjourPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
