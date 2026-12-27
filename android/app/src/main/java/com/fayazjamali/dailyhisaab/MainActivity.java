package com.fayazjamali.dailyhisaab;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(RozKhataStoragePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
