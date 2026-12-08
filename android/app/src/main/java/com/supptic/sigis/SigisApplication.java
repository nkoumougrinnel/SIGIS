package com.supptic.sigis;

import android.app.Application;

import com.supptic.sigis.donnees.Reglages;

/** Point d'entrée de l'application : applique le thème choisi (Clair, Sombre, Système). */
public class SigisApplication extends Application {

    @Override
    public void onCreate() {
        super.onCreate();
        Reglages.de(this).appliquerTheme();
    }
}
