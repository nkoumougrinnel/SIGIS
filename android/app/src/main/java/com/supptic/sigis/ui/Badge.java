package com.supptic.sigis.ui;

import android.content.res.ColorStateList;
import android.widget.TextView;

import androidx.annotation.ColorRes;
import androidx.core.content.ContextCompat;
import androidx.core.view.ViewCompat;

import com.supptic.sigis.R;

/** Badge de statut : fond *_bg, texte de la couleur du statut, libellé toujours présent. */
public final class Badge {

    public enum Ton {
        SUCCES(R.color.success_bg, R.color.success),
        ATTENTE(R.color.warning_bg, R.color.warning),
        DANGER(R.color.danger_bg, R.color.danger),
        NEUTRE(R.color.neutral_bg, R.color.text_muted);

        final int fond;
        final int texte;

        Ton(@ColorRes int fond, @ColorRes int texte) {
            this.fond = fond;
            this.texte = texte;
        }
    }

    private Badge() {
    }

    public static void appliquer(TextView vue, CharSequence libelle, Ton ton) {
        vue.setText(libelle);
        ViewCompat.setBackgroundTintList(vue,
                ColorStateList.valueOf(ContextCompat.getColor(vue.getContext(), ton.fond)));
        vue.setTextColor(ContextCompat.getColor(vue.getContext(), ton.texte));
    }
}
