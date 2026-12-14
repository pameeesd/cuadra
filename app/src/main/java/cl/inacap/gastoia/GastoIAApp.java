package cl.inacap.gastoia;

import android.app.Application;

import cl.inacap.gastoia.data.DataModule;

public class GastoIAApp extends Application {
    @Override
    public void onCreate() {
        super.onCreate();
        DataModule.init(this);
    }
}
